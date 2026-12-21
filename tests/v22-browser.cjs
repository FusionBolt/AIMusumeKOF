const fs=require('node:fs/promises'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const {launch,state,visual,wait,matches,url}=require('./browser.cjs');
const build=process.argv[2]||'dist/start.html',branch=process.argv[3]||'all';
const ids=['deepseek','claude','grok','kimi','chatgpt','gemini','qwen','glm'];
const raf=(p,fn,x)=>p.waitForFunction(fn,x,{polling:'raf',timeout:18000});
async function keyHit(p,key,pn,move,{tap=true}={}){
 const at=(await state(p)).tick;
 if(tap)await p.keyboard.press(key);
 await raf(p,({pn,move,at})=>lanternState().recent.some(e=>e.p===pn&&e.move===move&&e.at>=at&&['hit','counter'].includes(e.type)),{pn,move,at});
 const h=(await state(p)).recent.find(e=>e.p===pn&&e.move===move&&e.at>=at&&['hit','counter'].includes(e.type));
 assert.ok(h.damage>0);return h;
}
async function listen(p){
 await p.evaluate(()=>{if(window.listenJabs)return;window.listenJabs=[];
  document.addEventListener('keydown',e=>{
   if(!e.repeat&&['KeyJ','KeyF'].includes(e.code)){
    const i=e.code==='KeyJ'?0:1,s=lanternState(),a=s.fighters[i];
    window.listenJabs.push({code:e.code,t:s.tick,move:a.move,remaining:a.remaining});
   }
  },true);
 });
}
async function edge(p,pn){
 const which=pn===0?'d':'ArrowLeft',other=1-pn;
 await p.keyboard.down(which);
 try{await raf(p,i=>{const s=lanternState(),[a,b]=s.fighters;return Math.abs(a.x-b.x)<=98&&(i===1?b.x>=1183:a.x<=97);},other);}
 finally{await p.keyboard.up(which);}
}
async function twice(p,pn){
 await listen(p);
 const key=pn===0?'j':'f', from=(await state(p)).tick;
 const one=[];
 for(const x of ['lp','jab2','jab3'])one.push(await keyHit(p,key,pn,x));
 await p.evaluate(pn=>{
  window.linkTrace22=[];const sample=()=>{
    const s=lanternState(),a=s.fighters[pn],t=lanternVisual().frames[pn];
    window.linkTrace22.push({tick:s.tick,key:t?.key,guard:a.guard,move:a.move,remaining:a.remaining,linked:a.linked});
    if(!a.linked&&window.linkTrace22.length<185)requestAnimationFrame(sample);
  };requestAnimationFrame(sample);
 },pn);
 const first=await keyHit(p,key,pn,'lp');
 const actualTap=await p.evaluate(()=>listenJabs.at(-1));
 assert.deepEqual([actualTap.move,first.combo,first.freshSet],['jab3',1,true],JSON.stringify({actualTap,first}));
 assert.ok(actualTap.remaining>0,actualTap.remaining);
 const trace=await p.evaluate(()=>window.linkTrace22),restages=trace.filter(x=>x.move==='jab3'&&x.remaining<=24).map(x=>x.key);
 const gap=(await state(p)).recent.find(e=>e.type==='targetLink'&&e.p===pn&&e.at>=from);
 assert.ok(gap&&gap.remaining>0,JSON.stringify(gap));
 assert.ok(trace.every(x=>x.move==='jab3'||x.linked),JSON.stringify(trace));
 assert.ok(!trace.some(x=>x.guard!=="none"||x.key==="guard"||x.key==="guardLow"));
 const rec={keys:[...new Set(restages)],guard:'none',linkBeforeNeutral:gap.remaining};
 const two=[first];
 for(const x of ['jab2','jab3'])two.push(await keyHit(p,key,pn,x));
 assert.deepEqual(one.map(e=>e.combo),[1,2,3]);assert.deepEqual(two.map(e=>e.combo),[1,2,3]);
 const s=await state(p),hist=s.recent.filter(x=>x.at>=from&&x.p===pn&&["hit","counter"].includes(x.type));
 assert.deepEqual(hist.map(x=>x.combo),[1,2,3,1,2,3]);assert.equal(s.fighters[pn].stats.maxCombo,3);
 assert.ok(s.fighters[pn].stats.targetRestarts===1);
 return {id:s.fighters[pn].id,pn,damage:[one.at(-1).comboDamage,two.at(-1).comboDamage],history:hist.map(e=>e.combo),recovery:rec,buffer:actualTap.remaining,face:s.fighters[pn].face};
}
(async()=>{
 const browser=await launch(),p=await browser.newPage({viewport:{width:1280,height:720},offline:true,locale:'zh-CN'});
 const errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push(r.url()));
 const result={sha:createHash('sha256').update(await fs.readFile(build)).digest("hex"),pairs:[],error:errors};
 try{
  await p.goto(url(build));await wait(p,()=>lanternState().ready);
  if(branch==='all'||branch==='p1'){
   for(let i=0;i<ids.length;i++){
    await p.locator('[data-slot="left"]').click();await p.locator('[data-fighter="'+ids[i]+'"]').click();
    await p.locator('[data-slot="right"]').click();await p.locator('[data-fighter="'+(ids[i]==='claude'?'qwen':'claude')+'"]').click();
    await matches(p,'practice');await edge(p,0);
    result.pairs.push(await twice(p,0));
    await p.keyboard.press('Escape');await p.locator('#back').click();
   }
  }
  if(branch==='all'||branch==='p2'){
   await p.locator('[data-slot="left"]').click();await p.locator('[data-fighter="claude"]').click();
   await p.locator('[data-slot="right"]').click();await p.locator('[data-fighter="qwen"]').click();
   await matches(p,'local');await edge(p,1);result.pairs.push(await twice(p,1));
   assert.equal(result.pairs.at(-1).face,-1);
  }
  if(branch==='all'||branch==='edges'){
    if((await state(p)).page!=='select'){await p.keyboard.press('Escape');await p.locator('#back').click();}
    await p.locator('[data-slot="left"]').click();await p.locator('[data-fighter="claude"]').click();
    await p.locator('[data-slot="right"]').click();await p.locator('[data-fighter="qwen"]').click();
    await matches(p,'practice');await edge(p,0);
    const first=(await state(p)).tick;
    await p.keyboard.down('j');await p.keyboard.down('j');await p.keyboard.down('j');
    await raf(p,t=>lanternState().tick>=t+42,first);await p.keyboard.up('j');
    const s=await state(p);assert.equal(s.fighters[0].stats.hits,1);
    await p.keyboard.press('F3');await raf(p,()=>lanternState().fighters[1].hp===1000);
    // With no fourth press after a full set, it must not add another hit or restart.
    await keyHit(p,'j',0,'lp');await keyHit(p,'j',0,'jab2');const third=await keyHit(p,'j',0,'jab3');
    await raf(p,t=>lanternState().tick>=t+70,third.at);
    assert.equal((await state(p)).fighters[0].stats.hits,4);
    assert.equal((await state(p)).fighters[0].stats.targetRestarts,0);
    // Retreat first, then tap J. A new set starts, but spacing still matters.
    await p.keyboard.down('a');await raf(p,()=>Math.abs(lanternState().fighters[0].x-lanternState().fighters[1].x)>280);await p.keyboard.up('a');
    const t=(await state(p)).tick;await p.keyboard.press('j');
    await raf(p,t=>lanternState().recent.some(e=>e.at>=t&&e.move==='lp'&&e.type==='whiff'),t);
    assert.equal((await state(p)).fighters[0].stats.hits,4);
    result.edges={heldJOneHit:true,noExtraTapDoesNotAutoChain:true,outOfReachWhiffs:true};
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests.filter(u=>/^https?:/.test(u)),[]);result.external=0;
  await fs.writeFile('qa/v22-browser-'+branch+'.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }catch(e){console.error(JSON.stringify({errors,s:await state(p).catch(()=>null),v:await visual(p).catch(()=>null)}));await p.screenshot({path:'qa/v22-fail-'+branch+'.png'}).catch(()=>{});throw e;}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
