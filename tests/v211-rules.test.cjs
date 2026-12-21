const test=require('node:test'),assert=require('node:assert/strict'),R=require('../src/rules'),F=require('../src/frames');
const A=Object.fromEntries(Object.keys(R.ROSTER).map(id=>[id,require('../assets/characters/'+id+'/atlas.json')]));
const N=R.NONE, tick=(w,x=N,y=N)=>R.tick(w,[x,y]);
function stage(id='claude',flip=false,corner=true){
 const w=R.create({mode:'practice',atlas:A,p1:id,p2:id==='claude'?'qwen':'claude'});w.phase='fight';const [a,b]=w.fighters;
 a.x=corner?(flip?182:1098):(flip?687:593);b.x=corner?(flip?94:1186):(flip?593:687);
 a.face=flip?-1:1;b.face=-a.face;
 return w;
}
function get(w,t,move,types=['hit','counter']){
 for(let i=0;i<75;i++){
   const h=w.recent.find(x=>x.at>=t&&x.p===0&&x.move===move&&types.includes(x.type));if(h)return h;
   tick(w);
 }return null;
}
function first(w){
 return ['lp','jab2','jab3'].map((move)=>{const t=w.tick;tick(w,{...N,cmd:'lp'});const h=get(w,t,move);assert.ok(h,move);return h;});
}
function remaining(a){return a.strike.m.s+a.strike.m.a+a.strike.m.r-a.strike.t;}
test('both sides for all 8: real first triple, foot-plant then neutral, buffered first punch restarts independent triple',()=>{
 for(const id of Object.keys(R.ROSTER))for(const flip of [false,true]){
  const w=stage(id,flip),[a]=w.fighters;
  const one=first(w);assert.deepEqual(one.map(h=>h.combo),[1,2,3]);assert.equal(one.at(-1).comboDamage,130);
  while(R.diagnostics(w)[0].stage!=='recovery')tick(w);
  const plant=F.visual(a,A[id]);
  assert.ok(['land','walk','walkForward','idle'].includes(plant.key));
  assert.equal(a.guard,'none');
  while(remaining(a)>R.JAB_RESTART_BUFFER){
    assert.ok(!F.visual(a,A[id]).key.toLowerCase().includes('guard'));assert.equal(a.guard,'none');tick(w);
  }
  const at=w.tick;tick(w,{...N,cmd:'lp'});assert.equal(a.strike.m.id,'jab3');
  const a1=get(w,at,'lp');assert.equal(a1.combo,1);assert.equal(a1.freshSet,true);assert.equal(a1.damage,40);
  const two=[a1];
  for(const m of ['jab2','jab3']){const t=w.tick;tick(w,{...N,cmd:'lp'});two.push(get(w,t,m));}
  assert.deepEqual(two.map(h=>h.combo),[1,2,3]);assert.equal(two.at(-1).comboDamage,130);
  assert.equal(a.stats.maxCombo,3);assert.equal(a.stats.targetRestarts,1);
 }
});
test('early pre-press does not restart, clean stance vs intentional back guard matches rules',()=>{
 const w=stage(),[a]=w.fighters;first(w);
 assert.ok(remaining(a)>R.JAB_RESTART_BUFFER);
 tick(w,{...N,cmd:"lp"});
 for(let i=0;i<55;i++)tick(w);
 assert.equal(a.stats.hits,3);assert.equal(a.stats.targetRestarts,0);
 assert.equal(a.mode,'idle');assert.equal(a.guard,'none');
 const t=w.tick;tick(w,{...N,cmd:"lp"});
 const h=get(w,t,'lp');assert.equal(h.combo,1);assert.ok(h.freshSet);
 while(a.strike)tick(w);
 tick(w,{...N,horizontal:-a.face});assert.equal(a.guard,'stand');
});
test('finisher does not drag a distant opponent back into range or count a missed restart',()=>{
 const w=stage('glm',false,false),[a,b]=w.fighters;
 first(w);while(a.strike)tick(w);
 // The mid-stage finisher's push sends the defender away; no scripted snap-to on the next command.
 const d=Math.abs(a.x-b.x),before=b.hp,t=w.tick;
 tick(w,{...N,cmd:"lp"});
 const out=get(w,t,'lp',['hit','guard','whiff']); assert.ok(d>125);assert.equal(out.type,'whiff');
 assert.equal(b.hp,before);assert.equal(a.combo,0);
 // An ordinary walk can re-establish range and begin a new 1-hit count.
 while(a.strike)tick(w);
 for(let i=0;i<25&&Math.abs(a.x-b.x)>94;i++)tick(w,{...N,horizontal:a.face});
 const near=w.tick;tick(w,{...N,cmd:"lp"});assert.equal(get(w,near,'lp')?.combo,1);
});
