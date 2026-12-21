const path=require("node:path"),{pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const herePackage=path.join(__dirname,"../package.json");
const hostedPackage=path.join(__dirname,"../../qa/browser/package.json");
const lib=require("node:module").createRequire(fs.existsSync(path.join(__dirname,"../node_modules/playwright-core"))?herePackage:hostedPackage);
const {chromium:api}=lib("playwright-core");

const url=(f)=>pathToFileURL(path.resolve(f)).href;
const state=p=>p.evaluate(()=>lanternState());
const visual=p=>p.evaluate(()=>lanternVisual());
const wait=(p,fn,arg)=>p.waitForFunction(fn,arg,{timeout:14500,polling:50});
const here=(p,test,args)=>p.waitForFunction(test,args,{timeout:14500,polling:50});
async function close(p,limit=91){
  limit=Math.max(91,limit);
  const s=await state(p),[a,b]=s.fighters;
  if(Math.abs(a.x-b.x)<=limit)return;
  const k=a.x<b.x?"d":"a";
  await p.keyboard.down(k);
  try{await here(p,n=>Math.abs(lanternState().fighters[0].x-lanternState().fighters[1].x)<=n,limit);}
  finally{await p.keyboard.up(k);}
}
async function matches(p,mode){
  await p.locator("[data-mode="+mode+"]").click();
  await p.locator("#start").click();
  await wait(p,()=>lanternState().screen==="fight");
}
async function quiet(p,j=0){await here(p,i=>!lanternState().fighters[i].move, j)}
function latest(p,type,after,move){
 return here(p,({type,after,move})=>lanternState().recent.some(e=>e.at>=after&&e.type===type&&(!move||e.move===move)),{type,after,move});
}
async function launch(){
  const manually=process.env.LANTERN_CHROMIUM_PATH;
  if(manually)return api.launch({executablePath:manually,args:["--disable-dev-shm-usage"],headless:true});
  if (process.platform!=="linux") return api.launch({channel:"chrome",headless:true});
  const runtime=lib("@sparticuz/chromium"),bin=runtime.default||runtime;
  return api.launch({executablePath:await bin.executablePath(),args:[...bin.args,"--disable-dev-shm-usage"],headless:true});
}
async function run(){
 const file=process.argv[2]||"qa/art-preview.html";
 const prod=file.endsWith("dist/start.html");
 const brow=await launch(), p=await brow.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1,offline:true,locale:"zh-CN"});
 const errs=[],requests=[];
 p.on("pageerror",e=>errs.push(e.message));p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
 p.on("request",q=>requests.push(q.url()));
 try{
  await p.goto(url(file));
  await wait(p,()=>lanternState().ready&&lanternVisual().draws>3);
  const v=await visual(p);
  assert.deepEqual(v.stage,{width:1672,height:941});
  if(!v.diagnostic){assert.ok(v.art.claude.poses>=6&&v.art.qwen.poses>=6);if(prod)assert.ok(v.art.claude.poses>=13&&v.art.qwen.poses>=13);}
  await p.screenshot({path:prod?"qa/menu.png":"qa/menu-preflight.png"});
  await p.keyboard.press("m");assert.ok(await p.locator("#help").isVisible());
  await p.keyboard.press("Escape");
  await matches(p,"local");
  await close(p,68);
  const base=(await state(p)).tick;
  await p.keyboard.down("ArrowRight");await p.keyboard.press("j");
  await latest(p,"block",base,"lp");await p.keyboard.up("ArrowRight");await quiet(p);
  await close(p,68);
  const a=(await state(p)).tick;
  await p.keyboard.press("k");
  await latest(p,"hit",a,"lk");await quiet(p);
  await close(p,72);
  const l=(await state(p)).tick;
  await p.keyboard.down("s");await p.keyboard.press("k");await p.keyboard.up("s");
  // Direction must remain held until the sampler has read the down+kick packet.
  if(!(await state(p)).recent.some(x=>x.at>=l&&x.move==="c_lk")){
   await quiet(p);await close(p,72);await p.keyboard.down("s");await p.keyboard.press("k");await latest(p,"startup",l,"c_lk");await p.keyboard.up("s");
  }
  await latest(p,"hit",l,"c_lk");await quiet(p);
  const d=(await state(p)).tick;
  await p.keyboard.press("w");await latest(p,"hop",d);await wait(p,()=>lanternState().fighters[0].y===0);
  const up=(await state(p)).tick;
  await p.keyboard.down("w");await latest(p,"fullJump",up);await p.keyboard.up("w");await wait(p,()=>lanternState().fighters[0].y===0);
  const roll=(await state(p)).tick,x=(await state(p)).fighters[0].x;
  await p.keyboard.press("e");await latest(p,"roll",roll);await here(p,n=>Math.abs(lanternState().fighters[0].x-n)>45,x);
  await p.screenshot({path:prod?"qa/action.png":"qa/action-preflight.png"});
  await p.keyboard.press("Escape");assert.ok(await p.locator("#pause-dialog").isVisible());
  await p.locator("#back").click();await p.locator("#swap").click();
  assert.equal((await state(p)).fighters[0].id,"qwen");
  await matches(p,"practice");
  await close(p,71);const tick=(await state(p)).tick;
  await p.keyboard.press("u");await latest(p,"hit",tick,"hp");await p.keyboard.press("l");
  await latest(p,"cancel",tick);await latest(p,"hit",tick,"special");
  assert.ok((await state(p)).fighters[0].combo>=2);
  if(prod)await p.screenshot({path:"qa/cancel.png"});
  await p.keyboard.press("Escape");await p.locator("#back").click();
  await p.locator("[data-mode=cpu]").click();await p.locator("#start").click();
  await wait(p,()=>lanternState().fighters[0].hp<1000);
  assert.deepEqual(errs,[]);assert.equal(requests.filter(x=>/^https?:/.test(x)).length,0);
  if(prod){
    // Browser path is separate because touch control sizes require a mobile viewport.
    const ph=await brow.newPage({viewport:{width:390,height:844},locale:"zh-CN",isMobile:true,hasTouch:true,deviceScaleFactor:1,offline:true});
    const em=[];ph.on("pageerror",e=>em.push(e.message));
    await ph.goto(url(file));await wait(ph,()=>lanternState().ready);
    await ph.locator("[data-mode=practice]").tap();await ph.locator("#start").tap();
    await wait(ph,()=>lanternState().screen==="fight");
    assert.ok(await ph.locator("#touch").isVisible());await ph.locator('[data-key="held:KeyW"]').tap();
    await wait(ph,()=>lanternState().fighters[0].stats.shortHops>0);
    assert.ok(await ph.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await ph.screenshot({path:"qa/responsive.png"});
    assert.deepEqual(em,[]);
  }
  console.log(JSON.stringify({file,visual:v,checks:["offline assets","1P/2P single keyboard","standing guard","squat low","jump hold / hop","roll","cancel two-hit","default CPU actually hits",...(prod?["mobile touch and fit"]:[])],errors:errs,requests:requests.filter(x=>/^https?:/.test(x))},null,2));
 }catch(e){
   console.error(JSON.stringify({errs,state:await state(p).catch(()=>null),visual:await visual(p).catch(()=>null)}));
   await p.screenshot({path:"qa/browser-failure.png"}).catch(()=>{});
   throw e;
 }finally{await brow.close();}
}
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1});
module.exports={launch,state,visual,wait,here,close,matches,quiet,latest,url};
