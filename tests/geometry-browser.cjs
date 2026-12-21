const fs=require("node:fs/promises"),assert=require("node:assert/strict");
const {launch,state,visual,wait,here,matches,quiet,latest,url}=require("./browser.cjs");
const event=(s,type,from,move)=>s.recent.find(x=>x.at>=from&&x.type===type&&(!move||x.move===move));
async function walk(p,side,d){
 const key=side===0?"d":"ArrowLeft";await p.keyboard.down(key);
 try{await p.waitForFunction(n=>Math.abs(lanternState().fighters[0].x-lanternState().fighters[1].x)<=n,d,{timeout:10000,polling:"raf"});}
 finally{await p.keyboard.up(key);}
}
async function accept(p,from,id){
 await here(p,({from,id})=>lanternState().recent.some(e=>e.at>=from&&["hit","counter"].includes(e.type)&&e.move===id),{from,id});
 const z=await state(p);return event(z,"hit",from,id)||event(z,"counter",from,id);
}
async function run(){
 const file=process.argv[2]||"qa/art-preview.html", production=file.includes("dist/");
 const b=await launch(),p=await b.newPage({viewport:{width:1280,height:720},offline:true,locale:"zh-CN"});
 const e=[],r=[];
 p.on("pageerror",w=>e.push(w.message));p.on("request",w=>r.push(w.url()));
 try{
  const pairs=[];
  for(const n of [0,1]){
   await p.goto(url(file));await wait(p,()=>lanternState().ready);
   if(production)assert.equal((await state(p)).available.length,8);
   if(n===1)await p.locator("#swap").click();
   await matches(p,"local");const early=(await state(p)).tick;
   const key=n===0?"j":"f";await p.keyboard.press(key);await latest(p,"whiff",early,"lp");
   const pre=await state(p),firstMiss=event(pre,"whiff",early,"lp");
   assert.equal(firstMiss.why,"distance");assert.equal(pre.fighters[1-n].hp,1000);
   await quiet(p,n);await walk(p,n,141);
   const old=await state(p),gap=Math.abs(old.fighters[0].x-old.fighters[1].x);
   assert.ok(gap>111&&gap<143,gap);
   await p.keyboard.press(key);
   const h=await accept(p,old.tick,"lp");const after=await state(p);
   assert.equal(h.p,n);assert.equal(after.traces[n].source,"art");
   pairs.push({face:old.fighters[n].face,gap,damage:h.damage,hp:after.fighters[1-n].hp,artContact:after.traces[n].source});
   await p.screenshot({path:"qa/v2-old-gap-face-"+(n===0?"right":"left")+".png"});
  }
  await p.goto(url(file));await wait(p,()=>lanternState().ready);
  await matches(p,"practice");await p.keyboard.press("F2");
  await wait(p,()=>lanternState().rangeUI);
  await p.keyboard.press("F3");await wait(p,()=>lanternState().fighters[0].meter===200);
  const start=(await state(p)).tick;
  await p.keyboard.down("s");
  await p.keyboard.press("k");const low=await accept(p,start,"c_lk");
  assert.equal(low.level,"low");assert.equal((await visual(p)).frames[0].key,"c_lk");
  await p.keyboard.press("j");const punch=await accept(p,low.at,"c_lp");
  assert.equal(punch.combo,2);assert.equal(punch.level,"mid");assert.equal((await visual(p)).frames[0].key,"c_lp");
  await p.keyboard.press("l");await p.keyboard.up("s");
  const last=await accept(p,punch.at,"special");assert.equal(last.combo,3);
  assert.ok(last.comboDamage>low.damage+punch.damage);
  const mid=await state(p);assert.equal(mid.fighters[0].stats.cancels,2);
  assert.ok(mid.fighters[0].meter>200);assert.deepEqual(e,[]);
  await p.screenshot({path:"qa/v2-crouch-chain-complete.png"});
  assert.equal(r.filter(x=>/^https?:/.test(x)).length,0);
  const report={file,oldIssuedGap:138.45,pairs,combo:{moves:[low.move,punch.move,last.move],hits:last.combo,damage:last.comboDamage,
    meter:mid.fighters[0].meter,cancels:mid.fighters[0].stats.cancels},diagnosticsVisible:mid.rangeUI,pages:e};
  console.log(JSON.stringify(report,null,2));await fs.writeFile("qa/e2e-geometry-"+(production?"release":"preview")+".json",JSON.stringify(report,null,2));
 }catch(err){
   console.error(JSON.stringify({e,state:await state(p).catch(()=>null),visual:await visual(p).catch(()=>null)}));
   await p.screenshot({path:"qa/e2e-geometry-failure.png"}).catch(()=>{});
   throw err;
 }finally{await b.close();}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
