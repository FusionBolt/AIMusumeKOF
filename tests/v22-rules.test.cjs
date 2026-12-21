const test=require('node:test'),assert=require('node:assert/strict'),R=require('../src/rules'),F=require('../src/frames');
const A=Object.fromEntries(Object.keys(R.ROSTER).map(id=>[id,require('../assets/characters/'+id+'/atlas.json')]));
const N=R.NONE, go=(w,l=N,r=N)=>R.tick(w,[l,r]);
function make(id,flip=false,corner=true){
 const w=R.create({mode:'local',atlas:A,p1:id,p2:id==='claude'?'qwen':'claude'});w.phase='fight';const [a,b]=w.fighters;
 a.x=corner?(flip?182:1098):(flip?687:593);b.x=corner?(flip?94:1186):(flip?593:687);
 a.face=flip?-1:1;b.face=-a.face;return w;
}
function attack(w,move,key='lp',def=N){
 const t=w.tick;go(w,{...N,cmd:key},def);
 for(let i=0;i<88;i++){
  const h=w.recent.find(e=>e.at>=t&&e.p===0&&e.move===move&&['hit','counter','whiff','block'].includes(e.type));
  if(h)return h;go(w,N,def);
 }return null;
}
function triple(w){const hit=['lp','jab2','jab3'].map(m=>attack(w,m));assert.deepEqual(hit.map(e=>e?.combo),[1,2,3]);return hit;}
test("8 identities and both facings: no guard, idle, or empty strike tick between the planted link and the first punch",()=>{
 for(const id of Object.keys(R.ROSTER))for(const flip of [false,true]){
  const w=make(id,flip),[a,b]=w.fighters;const first=triple(w);
  assert.equal(first.at(-1).comboDamage,130);
  go(w,{...N,cmd:'lp'});
  let firstIdle=false,canDefend=false,prep=false,late=0,lastX=a.x;
  for(let i=0;i<90;i++){
   const k=F.visual(a,A[id]).key;
   if((k==='idle'||!a.strike)&&(!a.strike||a.strike.t<a.strike.m.s))firstIdle=true;
   assert.ok(!k.toLowerCase().includes('guard'));
   assert.ok(Math.abs(a.x-lastX)<5,"actual planted step, never teleport");lastX=a.x;
   if(!b.stun&&!b.blockstun)canDefend=true;
   if(a.strike?.linked){assert.ok(canDefend);assert.equal(a.strike.m.id,'lp');prep=true;}
   const h=w.recent.find(e=>e.p===0&&e.freshSet);
   if(h){late=h.at-first.at(-1).at;assert.equal(h.combo,1);assert.equal(h.damage,40);break;}
   go(w);
  }
  assert.ok(prep&&!firstIdle,id+" "+firstIdle);assert.ok(late>20&&late<39);
  const link=w.recent.find(e=>e.type==='targetLink');
  assert.ok(link.remaining>0&&link.remaining<=10,JSON.stringify(link));
  assert.equal(attack(w,'jab2').combo,2);assert.equal(attack(w,'jab3').combo,3);
  assert.equal(a.stats.maxCombo,3);
 }
});
test("a defender pressing back in the gap can block the fresh opening punch",()=>{
 const w=make('claude'),[a,b]=w.fighters;triple(w);const before=b.hp;
 go(w,{...N,cmd:'lp'},{...N,horizontal:-b.face});
 for(let i=0;i<84;i++)go(w,N,{...N,horizontal:-b.face});
 const blocks=w.recent.filter(e=>e.type==='block'&&e.move==='lp');
 assert.equal(blocks.length,1);assert.equal(b.hp,before);
 assert.ok(w.recent.some(e=>e.type==='targetLink'));assert.ok(!w.recent.some(e=>e.freshSet));
});
test("too far really whiffs, and without a new tap the finisher ends normally",()=>{
 const w=make('glm',false,false),[a,b]=w.fighters;triple(w);const before=b.hp;
 go(w,{...N,cmd:'lp'});for(let i=0;i<85;i++)go(w);
 assert.equal(a.stats.hits,3);assert.equal(b.hp,before);
 assert.ok(w.recent.some(e=>e.type==='targetLink'));
 assert.ok(w.recent.some(e=>e.type==='whiff'&&e.move==='lp'));
 const idle=make('claude');
 triple(idle);for(let i=0;i<65;i++)go(idle);
 assert.equal(idle.fighters[0].mode,'idle');assert.equal(idle.fighters[0].guard,'none');
 assert.equal(idle.fighters[0].stats.hits,3);
});
test("8 supers use real charge, release and impact; far melee resolves to whiff without damage",()=>{
 for(const id of Object.keys(R.ROSTER)){
  const w=make(id,false,false), f=w.fighters[0];f.meter=200;
  const hit=attack(w,"super","super");
  assert.ok(hit?.damage>=200,id+JSON.stringify(hit));
  assert.equal(f.meter,100);assert.equal(w.superFlash.name,f.kit.super);
  assert.ok(w.superFlash.releaseAt>=w.superFlash.at+R.SUPER_FREEZE);
  assert.ok(w.superFlash.impactAt>=w.superFlash.releaseAt);
  assert.equal(w.hitstop,14);
 }
 const w=make('grok',false,false);w.fighters[0].x=200;w.fighters[1].x=1010;w.fighters[0].meter=100;
 const miss=attack(w,"super","super");
 assert.equal(miss.type,"whiff");assert.equal(w.superFlash.impactAt,null);assert.notEqual(w.superFlash.missAt,null);
 assert.equal(w.fighters[1].hp,1000);
});
