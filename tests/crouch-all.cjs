const fs=require("node:fs/promises"),assert=require("node:assert/strict"),{createHash}=require("node:crypto");
const {launch,state,visual,wait,here,quiet,matches,url}=require("./browser.cjs");
const moves=Object.freeze([
 ["c_lp","j","f","mid"],["c_lk","k","g","low"],["c_hp","u","v","mid"],["c_hk","i","b","low"]
]);
async function confirm(p,base,id,side){
 return p.waitForFunction(({base,id,side})=>{
   const s=lanternState(),h=s.recent.find(e=>e.p===side&&e.at>=base&&e.move===id&&["hit","counter","whiff","block"].includes(e.type));
   if(!h)return;
   const fr=lanternVisual().frames[side];
   if(h.type!=="whiff"&&(s.fighters[side].move!==id||fr.key!==id))return;
   return {h,body:s.fighters[side],target:s.fighters[1-side],image:fr,trace:s.traces[side]};
 },{base,id,side},{timeout:4000,polling:"raf"}).then(x=>x.jsonValue());
}
async function select(p,side,id){
 await p.locator("[data-slot="+side+"]").click();
 await p.locator("[data-fighter="+id+"]").click();
}
async function run(){
 const file=process.argv[2]||"dist/start.html", final=file.startsWith("dist/");
 const b=await launch(),p=await b.newPage({viewport:{width:1280,height:720},offline:true,locale:"zh-CN"});
 const errs=[],req=[],proof=[];
 p.on("pageerror",e=>errs.push(e.message));p.on("request",e=>req.push(e.url()));
 try{
  await p.goto(url(file));await wait(p,()=>lanternState().ready);
  const available=(await state(p)).available;
  if(final)assert.equal(available.length,8);
  const frames=await visual(p);
  assert.equal(Object.keys(frames.art).length,available.length);
  for(const id of available){
   await select(p,"left",id);await select(p,"right",id==="claude"?"qwen":"claude");
   await matches(p,"practice");
   await p.keyboard.press("F3");
   const row={id,actions:[]};
   for(let i=0;i<moves.length;i++){
    const [move,key,,level]=moves[i];
    if(i){
     for(let j=0;j<3;j++)await p.keyboard.press("F3");
    }
    await here(p,()=>lanternState().fighters[1].hp===1000&&Math.abs(lanternState().fighters[0].x-lanternState().fighters[1].x)===94);
    const t=(await state(p)).tick;
    await p.keyboard.down("s");await p.keyboard.press(key);
    const q=await confirm(p,t,move,0);
    await p.keyboard.up("s");
    assert.equal(q.h.type,"hit",JSON.stringify({id,move,q}));
    assert.equal(q.h.level,level);assert.equal(q.image.key,move);
    assert.equal(q.trace.source,"art",JSON.stringify({id,move,q}));assert.ok(q.target.hp<1000);
    row.actions.push({move,level,cel:q.image.source,damage:q.h.damage});
    if(id==="claude"&&(i===2||i===3))await p.screenshot({path:"qa/claude-"+move+"-actual.png"});
   }
   proof.push(row);await p.keyboard.press("Escape");await p.locator("#back").click();
  }
  // Verify same-keyboard 2P, left-facing, selecting its own crouch attack.
  await select(p,"left","claude");await select(p,"right","qwen");await matches(p,"local");
  await p.keyboard.down("d");
  await p.waitForFunction(()=>Math.abs(lanternState().fighters[1].x-lanternState().fighters[0].x)<=100,{}, {timeout:5000,polling:"raf"});
  await p.keyboard.up("d");
  const t=(await state(p)).tick;
  await p.keyboard.down("ArrowDown");await p.keyboard.press("g");
  const second=await confirm(p,t,"c_lk",1);await p.keyboard.up("ArrowDown");
  assert.ok(second.h.damage>0&&second.body.face===-1&&second.image.key==="c_lk");
  assert.deepEqual(errs,[]);assert.deepEqual(req.filter(u=>/^https?:/.test(u)),[]);
  const result={build:createHash("sha256").update(await fs.readFile(file)).digest("hex"),proof,
    secondPlayer:{face:second.body.face,move:second.h.move,damage:second.h.damage},external:0};
  await fs.writeFile("qa/crouch-browser-"+(final?"release":"preview")+".json",JSON.stringify(result,null,2));
  console.log(JSON.stringify(result,null,2));
 }catch(e){
  console.error(JSON.stringify({errs,state:await state(p).catch(()=>null),visual:await visual(p).catch(()=>null)}));
  await p.screenshot({path:"qa/crouch-browser-failure.png"}).catch(()=>{});throw e;
 }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
