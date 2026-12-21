const fs=require('node:fs/promises'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {launch,state,visual,wait,here,matches,quiet,url}=require('./browser.cjs');
const R=require('../src/rules');
const file=process.argv[2]||'dist/start.html',only=process.argv[3]||'all';
function raf(p,fn,a){return p.waitForFunction(fn,a,{polling:'raf',timeout:14500});}
async function event(p,t,pn,type,move){
 await raf(p,({t,pn,type,move})=>lanternState().recent.some(e=>e.at>=t&&e.p===pn&&(Array.isArray(type)?type.includes(e.type):e.type===type)&&(!move||move===e.move)),{t,pn,type,move});
 return (await state(p)).recent.find(e=>e.at>=t&&e.p===pn&&(Array.isArray(type)?type.includes(e.type):e.type===type)&&(!move||move===e.move));
}
async function play(p,mode,a,b){
 await p.goto(url(file));await wait(p,()=>lanternState().ready);
 if(a)await p.locator('.roster [data-fighter="'+a+'"]').click();
 if(b){await p.locator('[data-slot="right"]').click();await p.locator('.roster [data-fighter="'+b+'"]').click();}
 await matches(p,mode);
}
async function neutralP2Near(p){
 await quiet(p,1);
 const s=await state(p),[a,b]=s.fighters;
 if(Math.abs(a.x-b.x)<101)return;
 const key=a.x<b.x?'ArrowLeft':'ArrowRight';
 await p.keyboard.down(key);
 try{await raf(p,()=>Math.abs(lanternState().fighters[0].x-lanternState().fighters[1].x)<=97);}
 finally{await p.keyboard.up(key);}
}
async function jabs(p,key,pn){
 const start=(await state(p)).fighters[pn].stats.hits, proof=[];
 for(const move of ["lp","jab2","jab3"]){
  const t=(await state(p)).tick;await p.keyboard.press(key);
  const h=await event(p,t,pn,["hit","counter"],move);
  const ss=await state(p),v=(await visual(p)).frames[pn];
  proof.push({move,count:h.combo,damage:h.damage,face:ss.fighters[pn].face,cel:v.source,pose:v.key});
 }
 assert.deepEqual(proof.map(x=>x.count),[1,2,3]);assert.equal(new Set(proof.map(x=>x.pose)).size,3);
 assert.equal((await state(p)).fighters[pn].stats.hits,start+3);
 return proof;
}
async function standOrHop(p,late){
 await play(p,'local','qwen','claude');
 const start=(await state(p)).tick;
 await p.keyboard.press('o');const e=await event(p,start,1,'projectile','special');
 if(late){
  await raf(p,({at})=>lanternState().tick>=at+27,{at:e.at});await p.keyboard.down('w');
 }
 const hit=await event(p,start,1,'hit','special');
 if(late)await p.keyboard.up('w');
 assert.equal(hit.damage,100);return {hit:hit.damage,whileJumpRequested:late};
}
(async()=>{
 const b=await launch(),p=await b.newPage({viewport:{width:1280,height:720},offline:true,locale:'zh-CN'});
 const errs=[],reqs=[];p.on('pageerror',e=>errs.push(e.message));p.on('request',r=>reqs.push(r.url()));
 const result={sha:createHash("sha256").update(await fs.readFile(file)).digest("hex"),all8:[],shots:[],errors:errs};
 try{
  if(only==='all'||only==='p1'){
   await play(p,'practice','claude','qwen');const t=(await state(p)).tick;
   await p.keyboard.press('q');const no=await event(p,t,0,'noMeter');
   assert.equal(no.meter,0);assert.equal((await state(p)).superFlash,null);assert.equal((await visual(p)).superCutin,null);
   await p.keyboard.press('t');await raf(p,()=>lanternState().fighters[0].meter===200);
   assert.equal(await p.locator('.player0 .super-status').innerText(),'超必 Q 就绪');
   result.noMeterNoCutIn=true;
   for(const id of ['deepseek','claude','grok','kimi','chatgpt','gemini','qwen','glm']){
    if(id!=='deepseek'){
     await p.keyboard.press('Escape');await p.locator('#back').click();
     await p.locator('[data-slot="left"]').click();await p.locator('.roster [data-fighter="'+id+'"]').click();
     await matches(p,'practice');
    }else await play(p,'practice',id,'claude');
    await p.keyboard.press('F3');await raf(p,()=>lanternState().fighters[0].meter===200);
    const chain=await jabs(p,'j',0);
    await quiet(p);await p.keyboard.press('F3');
    await raf(p,()=>lanternState().fighters[0].meter===200&&lanternState().fighters[1].hp===1000);
    const at=(await state(p)).tick;await p.keyboard.press('q');
    const s=await event(p,at,0,'super');
    await raf(p,id=>lanternVisual().superCutin?.id===id,id);
    const v=(await visual(p)).superCutin;
    assert.equal(s.freeze,R.SUPER_FREEZE);assert.equal(s.before,200);assert.equal(s.meter,100);assert.equal(v.name,s.name);
    if(id==='deepseek'||id==='claude')await p.screenshot({path:'qa/v21-cut-'+id+'.png'});
    const strike=await event(p,s.at,0,'swing','super');
    // At the reset middle position every selected ultimate is in reach.
    const superHit=await event(p,strike.at,0,["hit","counter"],'super');
    assert.ok(superHit.damage>=200);
    result.all8.push({id,chain,super:{name:s.name,damage:superHit.damage,freeze:s.freeze,art:v.id}});
   }
  }
  if(only==='all'||only==='p2'){
    await play(p,'local','claude','qwen');
    const p2=[];
    for(let i=0;i<4;i++){await neutralP2Near(p);p2.push(await jabs(p,'f',1));}
    await quiet(p,1);await neutralP2Near(p);
    let t=(await state(p)).tick;const filled=(await state(p)).fighters[1].meter;assert.ok(filled>=100,filled);
    await p.keyboard.press('p');const su=await event(p,t,1,'super');assert.equal(su.meter,filled-100);
    assert.equal(p2[0][0].face,-1);result.p2={chain:p2[0],earned:filled,used:su.cost,pName:su.name};
  }
  if(only==='all'||only==='shots'){
    await play(p,'local','qwen','claude');
    const initial=(await state(p)).fighters[0].x,t=(await state(p)).tick;
    await p.keyboard.press('o');const fire=await event(p,t,1,'projectile','special');
    await raf(p,({at})=>lanternState().tick>=at+6,{at:fire.at});
    await p.keyboard.down('d');await p.keyboard.down('w');
    const jump=await event(p,t,0,'fullJump');
    const cross=await raf(p,()=>{
      const s=lanternState(),a=s.fighters[0],p=s.shots[0];
      if(p&&p.x<=a.x&&a.y>0&&s.shots.length)return {feet:a.y,orbTop:p.t,x:a.x,t:s.tick};
    }).then(h=>h.jsonValue());
    assert.ok(cross.feet>cross.orbTop&&cross.x-initial>=80,JSON.stringify(cross));
    await p.screenshot({path:'qa/v21-actual-jump-wave.png'});
    const landReceipt=await event(p,jump.at,0,'land');await p.keyboard.up('d');await p.keyboard.up('w');
    const landed=await state(p);assert.equal(landed.fighters[0].hp,1000);assert.ok(landed.fighters[0].x-initial>130);
    result.shots.push({cross,landAdvance:landReceipt.x-initial,hurt:1000-landed.fighters[0].hp});
    result.shots.push(await standOrHop(p,false),await standOrHop(p,true));
  }
  assert.deepEqual(errs,[]);assert.deepEqual(reqs.filter(x=>/^https?:/.test(x)),[]);result.external=0;
  await fs.writeFile('qa/v21-actual-'+only+'.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }catch(e){console.error(JSON.stringify({errs,state:await state(p).catch(()=>null),visual:await visual(p).catch(()=>null)}));await p.screenshot({path:'qa/v21-fail-'+only+'.png'}).catch(()=>{});throw e;}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
