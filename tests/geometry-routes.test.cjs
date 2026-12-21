const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const R=require("../src/rules.js"),G=require("../src/frames.js");
const atlas={};
for(const name of Object.keys(R.ROSTER)){
 const path="assets/characters/"+name+"/atlas.json";
 if(fs.existsSync(path))atlas[name]=JSON.parse(fs.readFileSync(path));
}
function sim(p1,p2="claude",gap=93,reverse=false,withArt=true){
 const w=R.create({p1,p2,atlas:withArt?atlas:{},mode:"local",seed:121});w.phase="fight";
 const [a,b]=w.fighters;
 a.x=640+(reverse?.5:-.5)*gap;b.x=640+(reverse?-.5:.5)*gap;a.face=reverse?-1:1;b.face=-a.face;
 return w;
}
const cast=s=>({...R.NONE,cmd:s.startsWith("c_")?s.slice(2):s,down:s.startsWith("c_"),jump:s.startsWith("air_")});
const inputs=(w,side,x,def=R.NONE)=>R.tick(w,side===0?[x,def]:[def,x]);
const hitLike=(w,side,t,slot)=>w.recent.find(z=>z.at>=t&&z.p===side&&z.move===slot&&(z.type==="hit"||z.type==="counter"));
function step(w,n){for(let i=0;i<n;i++)R.tick(w,[R.NONE,R.NONE]);}
function execute(w,side,slot,signaledAfter=0,guard=R.NONE){
 for(let j=0;j<signaledAfter;j++)inputs(w,side,R.NONE,guard);
 const time=w.tick;
 inputs(w,side,cast(slot),guard);
 for(let i=0;i<85;i++){
  const e=hitLike(w,side,time,slot);
  if(e)return e;
  if(w.recent.some(z=>z.at>=time&&z.p===side&&z.move===slot&&(z.type==="whiff"||z.type==="block")))return null;
  inputs(w,side,R.NONE,guard);
 }
 return null;
}
test("the issued gap false-negative now hits actual Claude frame in both facing directions",()=>{
 assert.ok(atlas.claude&&atlas.qwen,"copy released-phase audited art before this test");
 for(const left of [false,true]){
  const w=sim("claude","qwen",138.45,left);
  const e=execute(w,0,"lp");
  assert.ok(e,JSON.stringify(w.recent));
  assert.equal(w.trace[0].source,"art");
  assert.equal(w.fighters[1].hp,1000-e.damage);
  assert.equal(w.fighters[0].face,left?-1:1);
 }
});
test("actual fuzzy torso overlap does not mean infinite punch reach, high pose can miss genuine squat, and crouch guard blocks lows",()=>{
 for(const left of [false,true]){
  const far=sim("claude","qwen",235,left);
  assert.equal(execute(far,0,"lp"),null);assert.equal(far.trace[0].why,"distance");
  const low=sim("claude","qwen",95,left);
  assert.equal(execute(low,0,"lp",0,{...R.NONE,down:true}),null);
  assert.equal(low.trace[0].why,"height");
  const block=sim("claude","qwen",95,left);
  const player=block.fighters[1];
  assert.equal(execute(block,0,"c_lk",0,{...R.NONE,down:true,horizontal:-player.face}),null);
  assert.equal(block.trace[0].why,"guard");assert.equal(block.fighters[0].combo,0);assert.equal(block.fighters[1].hp,1000);
 }
});
test("a guarded or whiffed normal does not inflate real successive-hit counter",()=>{
 const w=sim("claude","qwen",98);
 assert.equal(execute(w,0,"c_lk",0,{...R.NONE,down:true,horizontal:1}),null);
 const meter=w.fighters[0].meter;
 assert.equal(w.fighters[0].combo,0);
 step(w,33);
 assert.ok(execute(w,0,"hp"),JSON.stringify(w.recent));assert.ok(w.fighters[0].meter>meter);
 assert.equal(w.fighters[0].combo,1);
 const late=sim("qwen","claude",94);
 assert.ok(execute(late,0,"c_lk"));step(late,75);
 late.fighters[0].x=593;late.fighters[1].x=687;
 assert.equal(execute(late,0,"c_lp")?.combo,1);
});
test("each candidate recipe truly damages in sequence, without counting input alone",()=>{
 const coverage={};
 for(const id of Object.keys(R.ROSTER)){
  const paths=R.recipes(id);
  assert.equal(paths.length,3);
  // Run pure model for all identities, independent of browser animation, then
  // a second pass with each formally supplied atlas as it arrives.
  coverage[id]=[];
  for(const authored of [false,true]){
   if(authored&&(!atlas[id]||!atlas.claude))continue;
   for(const route of paths){
    const w=sim(id,"claude",93,false,authored);
    if(route.actions.includes("super"))w.fighters[0].meter=100;
    const initial=w.fighters[0].meter,h=route.actions.map(slot=>execute(w,0,slot));
    assert.ok(h.every(Boolean),id+" "+authored+" "+route.actions+" "+JSON.stringify(w.recent.slice(-12)));
    assert.deepEqual(h.map(x=>x.combo),h.map((_,i)=>i+1),id+" "+authored+" "+route.actions);
    assert.ok(h.at(-1).comboDamage>=h.reduce((t,x)=>t+x.damage,0));
    assert.ok(w.fighters[0].stats.cancels>=route.actions.length-1);
    assert.ok(route.actions.includes("super")?w.fighters[0].meter<initial:w.fighters[0].meter>initial);
    coverage[id].push({art:authored,combo:route.actions,count:h.at(-1).combo,damage:h.at(-1).comboDamage,endMeter:w.fighters[0].meter});
   }
  }
 }
 fs.writeFileSync("qa/recipe-proofs.json",JSON.stringify(coverage,null,2));
});
test("early queue survives hitstop, late buffered request is not a damage combo",()=>{
 const w=sim("qwen","claude",92);
 const first=execute(w,0,"c_lk");assert.ok(first);assert.ok(w.hitstop>0);
 const before=w.logic;const second=execute(w,0,"c_lp",2);
 assert.ok(second);assert.equal(second.combo,2);assert.ok(w.logic>before);
});
test("active contact geometry mirrors without changing world length",()=>{
 const a=sim("claude","qwen",130),b=sim("claude","qwen",130,true);
 const results=[];
 for(const w of [a,b]){
  const f=w.fighters[0],m=R.spec(f,"lp");
  f.strike={m,t:m.s,face:f.face};f.mode="attack";
  const raw=G.attackHit(f,atlas.claude,m);results.push({reach:Math.abs(raw.tip.x-f.x),height:raw.tip.y,side:raw.side});
 }
 assert.equal(results[0].reach,results[1].reach);
 assert.equal(results[0].height,results[1].height);assert.equal(results[1].side,-results[0].side);
});
