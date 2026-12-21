const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs");
const R=require("../src/rules"),F=require("../src/frames");
const A=Object.fromEntries(Object.keys(R.ROSTER).map(id=>[id,require("../assets/characters/"+id+"/atlas.json")]));
const N=R.NONE, report={jump:{},shots:[],target:{},supers:{}};
function world(id="claude",other="qwen",dist=94,flip=false){
 const w=R.create({p1:id,p2:other,mode:"local",atlas:A});w.phase="fight";const [a,b]=w.fighters;
 a.x=640+(flip?.5:-.5)*dist;b.x=640+(flip?-.5:.5)*dist;a.face=flip?-1:1;b.face=-a.face;return w;
}
function tick(w,left=N,right=N){R.tick(w,[left,right]);}
function attack(w,cmd,move=cmd,def=N){
 const t=w.tick;tick(w,{...N,cmd},def);
 for(let j=0;j<85;j++){const h=w.recent.find(x=>x.at>=t&&x.p===0&&x.move===move&&["hit","counter","block","whiff"].includes(x.type));if(h)return h;tick(w,N,def);}return null;
}
function landing(hold){
 const w=world();let h=0;tick(w,{...N,jumpTap:true,jump:hold});
 for(let i=0;i<60;i++){tick(w,{...N,jump:hold});h=Math.max(h,w.fighters[0].y);}
 return h;
}
function flight({role="claude",gap=404,delay=8,how="advance",flip=false,kind="special"}={}){
 const w=world("qwen",role,gap,flip),[a,b]=w.fighters,initial=a.x;
 if(kind==="super")b.meter=100;
 const dir=a.face;let crossed=null,jumped=false,passed=0,shot=null;
 tick(w,N,{...N,cmd:kind});
 for(let i=0;i<153;i++){
  shot=w.recent.find(e=>e.type==="projectile");const when=!!shot&&w.tick>=shot.at+delay;
  const tap=when&&!jumped&&["advance","full","short"].includes(how);
  tick(w,{...N,jumpTap:tap,jump:when&&["advance","full"].includes(how),
    horizontal:when?(how==="guard"?-dir:how==="advance"&&(tap||a.y>0)?dir:0):0,
    cmd:when&&!jumped&&how==="roll"?"roll":null});
  if(when)jumped=true;
  const p=w.projectiles[0];if(!crossed&&p&&(a.x-p.x)*dir>=0){
   const hit=F.projectileHit(p.m,p.x,p.y,p.face);
   const low=Math.min(...F.playerHurt(a,A[a.id]).map(z=>z.b));
   crossed={tick:w.tick,feet:a.y,low,top:hit.t,invulnerable:a.invul,shift:(a.x-initial)*dir};
  }
  if(how==="advance"&&a.landing&&passed===0)passed=(a.x-initial)*dir;
 }
 return {damage:1000-a.hp,passed,crossed,blocked:w.recent.some(e=>e.type==="block"&&e.projectile),
  rolled:w.recent.some(e=>e.type==="dodge"&&e.projectile),hit:w.recent.some(e=>["hit","counter"].includes(e.type)&&e.projectile)};
}
test("full jump gains only ~16% while short hop is unchanged",()=>{
 assert.ok(Math.abs(landing(false)-25.40)<.01);
 assert.ok(Math.abs(landing(true)-134.35)<.01);
 report.jump={priorFull:116.23,full:landing(true),priorShort:25.4,short:landing(false)};
});
test("both ordinary waves are genuine crossable geometry facing either way, advancing at mid/far range",()=>{
 for(const role of ["claude","deepseek"])for(const flip of [false,true])for(const gap of [280,404]){
  const result=flight({role,flip,gap,delay:gap===280?0:8});
  assert.equal(result.damage,0,JSON.stringify({role,flip,gap,result}));assert.ok(result.crossed?.feet>0);
  assert.ok(result.crossed.low>result.crossed.top&&!result.crossed.invulnerable);
  assert.ok(result.passed>130);
  report.shots.push({role,flip,gap,how:"advance",...result});
 }
});
test("standing, short hopped, and late full jumped fighters still take a projectile; block and roll are real choices",()=>{
 for(const [how,delay] of [["none",0],["short",18],["full",27]]){
  const z=flight({how,delay});assert.equal(z.damage,100);assert.ok(z.hit);
  report.shots.push({how,delay,...z});
 }
 const block=flight({gap:165,how:"guard",delay:0});assert.ok(block.blocked&&!block.hit&&block.damage===8);
 const roll=flight({gap:165,how:"roll",delay:0});assert.ok(roll.rolled&&!roll.hit&&roll.damage===0,JSON.stringify(roll));
 report.shots.push({how:"guard",...block},{how:"roll",...roll});
});
test("projectile silhouette and actual ellipse agree; corners and fading tail cannot hit",()=>{
 const w=world(),m=R.spec(w.fighters[0],"special"),h=F.projectileHit(m,500,0,1);
 assert.deepEqual([h.cx,h.cy,h.rx,h.ry,h.t],[500,105,24,17,122]);
 assert.ok(F.overlap(h,{l:499,r:501,b:121,t:123}));
 assert.ok(!F.overlap(h,{l:522,r:524,b:121,t:122}));
 assert.ok(!F.overlap(h,{l:441,r:475,b:95,t:115}));
 assert.ok(!F.overlap(h,{l:493,r:506,b:123,t:157}));
});
test("all eight can target combo on both facings with art; combos only reflect three real successive impacts",()=>{
 for(const id of Object.keys(R.ROSTER))for(const flip of [false,true]){
  const w=world(id,"claude",94,flip),a=w.fighters[0];
  const uses=[];
  for(const m of ["lp","jab2","jab3"]){
   for(let n=0;n<3;n++)tick(w);
   const e=attack(w,"lp",m);assert.ok(e?.damage>0,id+":"+m+" "+JSON.stringify(e));
   assert.equal(w.trace[0].source,"art");uses.push({hit:e.combo,damage:e.damage,art:F.visual(a,A[id]).cell.name});
  }
  assert.deepEqual(uses.map(x=>x.hit),[1,2,3]);
  assert.equal(uses.reduce((n,e)=>n+e.damage,0),130);assert.equal(new Set(uses.map(x=>x.art)).size,3);
  if(!report.target[id])report.target[id]=[];report.target[id].push({flip,uses});
 }
});
test("whiff, guard or a fully recovered opponent cannot trigger the same-key chain; finisher cannot loop",()=>{
 const far=world("claude","qwen",300);assert.equal(attack(far,"lp").type,"whiff");attack(far,"lp");
 assert.ok(!far.recent.some(x=>x.type==="chain"));assert.equal(far.fighters[1].hp,1000);
 const block=world("claude","qwen",94),guard={...N,horizontal:1};
 assert.equal(attack(block,"lp","lp",guard).type,"block");attack(block,"lp","lp",guard);
 assert.ok(!block.recent.some(e=>e.type==="chain"));assert.equal(block.fighters[0].combo,0);
 const late=world();assert.equal(attack(late,"lp").combo,1);for(let i=0;i<40;i++)tick(late);
 late.fighters[0].x=593;late.fighters[1].x=687;
 assert.equal(attack(late,"lp").combo,1);assert.ok(!late.recent.some(e=>e.type==="chain"));
 const full=world();for(const m of ["lp","jab2","jab3"])assert.ok(attack(full,"lp",m).damage);
 assert.equal(full.fighters[0].strike.m.cancel,undefined);
 const t=full.tick;tick(full,{...N,cmd:"lp"});for(let i=0;i<44;i++)tick(full);
 assert.ok(!full.recent.some(e=>e.at>=t&&(e.move==="jab2"||e.move==="jab3")&&e.type==="startup"));
});
test("each real super charges exactly one bar, freezes startup ticks without running the clock, and releases even on whiff",()=>{
 for(const id of Object.keys(R.ROSTER)){
  const w=world(id,"qwen",500);
  tick(w,{...N,cmd:"super"});assert.equal(w.superFlash,null);assert.ok(w.recent.some(e=>e.type==="noMeter"));
  w.fighters[0].meter=100;tick(w,{...N,cmd:"super"});
  const start=w.tick,c=w.clock,s=w.fighters[0].strike;
  assert.equal(w.fighters[0].meter,0);assert.equal(w.hitstop,R.SUPER_FREEZE);assert.equal(w.superFlash.freeze,R.SUPER_FREEZE);
  assert.equal(w.superFlash.name,R.ROSTER[id].super);assert.equal(s.t,0);
  for(let n=0;n<R.SUPER_FREEZE;n++){tick(w);assert.equal(w.clock,c);assert.equal(s.t,0);}
  for(let i=0;i<42;i++)tick(w);
  assert.ok(w.recent.some(e=>e.at>=start&&e.move==="super"&&e.type==="swing"));
  assert.ok(w.recent.some(e=>e.at>=start&&(e.move==="super"&&["whiff","projectile"].includes(e.type))));
  report.supers[id]={meter:0,freeze:R.SUPER_FREEZE,name:w.superFlash.name};
 }
});
test("pressing charged super during a late jump defers rather than drops; no physical auto-repeat required",()=>{
 const w=world();w.fighters[0].meter=100;tick(w,{...N,jump:true,jumpTap:true});
 for(let i=0;i<26;i++)tick(w,{...N,jump:true});
 tick(w,{...N,cmd:"super"});
 assert.equal(w.superFlash,null);
 for(let i=0;i<27&&!w.superFlash;i++)tick(w);
 assert.ok(w.superFlash);assert.equal(w.fighters[0].meter,0);
});
test("evidence saved",()=>{fs.mkdirSync("qa",{recursive:true});fs.writeFileSync("qa/v21-system-proof.json",JSON.stringify(report,null,2));});
