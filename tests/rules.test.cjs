const assert=require("node:assert/strict"),test=require("node:test");
const R=require("../src/rules.js"),none=R.NONE;
const I=(opts={})=>({...none,...opts});
function game(opts={}){
 const w=R.create({...opts,seed:8});w.phase="fight";
 w.fighters[0].x=519;w.fighters[1].x=614;return w;
}
function step(w,n,a=none,b=none){for(let i=0;i<n;i++)R.tick(w,[a,b]);}
const drive=(w,a=none,b=none)=>R.tick(w,[a,b]);
const history=(w,name)=>w.recent.filter(e=>e.type===name);
test("each four-button normal has a different timing, hit and explicit animation",()=>{
 for(const cmd of ["lp","lk","hp","hk"]){
  const w=game();drive(w,I({cmd}));step(w,20);
  assert.equal(history(w,"startup")[0].move,cmd);
  assert.ok(history(w,"hit").length);
  assert.equal(R.spec(w.fighters[0],cmd).pose,cmd);
 }
});
test("holding back guards standing mids; down-back guards a low but standing guard cannot",()=>{
 const block=game();
 drive(block,I({cmd:"hp"}),I({horizontal:1}));step(block,20,none,I({horizontal:1}));
 assert.ok(history(block,"block").length);assert.equal(block.fighters[1].hp,R.HP);
 for(const down of [false,true]){
  const w=game();drive(w,I({cmd:"lk",down:true}),I({horizontal:1,down}));step(w,14,none,I({horizontal:1,down}));
  assert.equal(w.fighters[1].hp===R.HP,down);
 }
});
test("short hop is lower and shorter than a held jump; input is grounded",()=>{
 let peaks=[];
 for(const held of [false,true]){
  const w=game();drive(w,I({jumpTap:true,jump:held}));
  let apex=0,flight=0;
  for(let n=0;n<48;n++){
    drive(w,I({jump:held&&n<17}));
    const f=w.fighters[0];apex=Math.max(apex,f.y);if(f.y>0)flight++;
  }
  peaks.push({apex,flight});
  assert.ok(history(w,held?"fullJump":"hop").length);
  assert.equal(w.fighters[0].y,0);
 }
 assert.ok(peaks[1].apex>peaks[0].apex*2,JSON.stringify(peaks));
 assert.ok(peaks[1].flight>peaks[0].flight);
});
test("jumping normals are overhead and beat crouch-guard",()=>{
 const w=game();
 drive(w,I({jumpTap:true,jump:true}));step(w,5,I({jump:true}));
 drive(w,I({cmd:"hp",jump:true}),I({down:true,horizontal:1}));
 step(w,12,none,I({down:true,horizontal:1}));
 assert.equal(history(w,"hit")[0]?.level,"overhead");
});
test("double tap toward runs rather than just repeated walking",()=>{
 const w=game();w.fighters[1].x=1000;
 drive(w,I({horizontal:1,dirTap:1}));step(w,5);
 drive(w,I({horizontal:1,dirTap:1}));assert.ok(history(w,"dash").length);
 const a=w.fighters[0].x;step(w,7,I({horizontal:1}));assert.ok(w.fighters[0].x-a>60);
});
test("roll passes through the target, avoids an active normal, then auto-faces",()=>{
 const w=game();w.fighters[1].x=632;
 drive(w,I({cmd:"hp"}),I({cmd:"roll"}));step(w,36);
 assert.ok(history(w,"dodge").length);assert.equal(w.fighters[1].hp,R.HP);
 assert.ok(w.fighters[1].x<w.fighters[0].x);
 assert.equal(w.fighters[0].face,-1);
});
test("hit stop freezes movement and input buffer permits normal to special cancel",()=>{
 const w=game({p1:"qwen"});drive(w,I({cmd:"hp"}));
 for(let i=0;i<13&&!w.hitstop;i++)drive(w);
 assert.ok(w.hitstop>0);const old=w.fighters[0].strike.t;
 drive(w,I({cmd:"special"}));assert.equal(w.fighters[0].strike.t,old);
 step(w,32);assert.ok(history(w,"cancel").length);assert.ok(history(w,"hit").some(e=>e.combo===2));
});
test("quarter-circle punch routes to a character signature, launches actual book projectile",()=>{
 const w=game();w.fighters[1].x=929;
 drive(w,I({down:true}));drive(w,I({down:true,horizontal:1}));drive(w,I({horizontal:1,cmd:"lp"}));step(w,71);
 assert.ok(history(w,"projectile").length);assert.ok(history(w,"hit").some(e=>e.move==="special"));
});
test("super rejects zero charge and spends exactly one stock when available",()=>{
 const w=game();drive(w,I({cmd:"super"}));assert.ok(history(w,"noMeter").length);
 w.fighters[0].meter=130;drive(w,I({cmd:"super"}));
 assert.equal(w.fighters[0].meter,30);assert.ok(history(w,"super").length);step(w,52);
 assert.ok(history(w,"hit").some(e=>e.move==="super"));
});
test("a two-win match resets positions, awards K.O., and ends after second win",()=>{
 const w=game();
 for(let n=1;n<=2;n++){
  w.fighters[0].x=522;w.fighters[1].x=618;w.fighters[1].hp=19;
  drive(w,I({cmd:"hp"}));step(w,20);
  assert.equal(w.phase,"roundEnd");assert.equal(w.fighters[0].wins,n);
  if(n===1){step(w,224);assert.equal(w.phase,"fight");assert.equal(w.fighters[1].hp,R.HP);}
 }
 step(w,120);assert.equal(w.phase,"complete");assert.equal(w.result.winner,0);
});
test("normal AI approaches and lands attacks; practice never counts time",()=>{
 const w=game({mode:"cpu"});w.fighters[1].x=930;
 for(let n=0;n<510;n++)drive(w,none,R.ai(w));
 assert.ok(w.fighters[0].hp<R.HP);
 const p=game({mode:"practice"});step(p,180);assert.equal(p.clock,p.maxClock);
});

test("characters keep the readable pushbox distance at both physical arena edges",()=>{
 for(const side of [-1,1]){
  const w=game();const e=side>0?R.RIGHT:R.LEFT;
  w.fighters[0].x=e;w.fighters[1].x=e-side*19;step(w,20,I({horizontal:side}),I({horizontal:side}));
  assert.ok(Math.abs(w.fighters[0].x-w.fighters[1].x)>=R.GROUND_PUSH-.01);
  for(const f of w.fighters)assert.ok(f.x>=R.LEFT&&f.x<=R.RIGHT);
 }
});
