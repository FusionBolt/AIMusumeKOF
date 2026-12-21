const assert=require("node:assert/strict");
const {launch,state,visual,wait,here,matches,url}=require("./browser.cjs");
async function run(){
 const file=process.argv[2]||"qa/art-preview.html";
 const two=file.endsWith("dist/start.html");
 const browser=await launch(),p=await browser.newPage({viewport:{width:1152,height:648},offline:true});
 const counts={};const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 try{
  await p.goto(url(file));await wait(p,()=>lanternState().ready);
  for(const who of two?["qwen","claude"]:["qwen"]){
   if((await state(p)).fighters[0].id!==who)await p.locator("#swap").click();
   await matches(p,"practice");
   const grounded=await visual(p);assert.equal(grounded.frames[0].base,580);
   // Actual live frames, not an atlas manifest count. Track at least 2 different
   // painted rects while the user-like keyboard hold drives walking.
   const distinct=new Set();
   await p.keyboard.down("d");
   try{
    for(let step=0;step<16;step++){
     const f=(await visual(p)).frames[0];
     if(f.key==="walk"||f.key==="walkForward")distinct.add(f.source.join(","));
     await p.waitForTimeout(33);
    }
   }finally{await p.keyboard.up("d");}
   assert.ok(distinct.size>=2,who+" only displayed one walking frame");
   await p.keyboard.down("w");
   await here(p,()=>lanternState().fighters[0].y>25&&(lanternVisual().frames[0].key==="jump"||lanternVisual().frames[0].key==="hop"));
   assert.ok((await visual(p)).frames[0].base<555);
   await p.keyboard.up("w");
   await wait(p,()=>lanternState().fighters[0].y===0&&lanternState().fighters[0].mode!=="land");
   await p.keyboard.press("e");
   await here(p,()=>lanternState().fighters[0].mode==="roll"&&lanternVisual().frames[0].key==="roll");
   await p.screenshot({path:two?"qa/motion-"+who+".png":"qa/preflight-motion-"+who+".png"});
   counts[who]=distinct.size;
   await p.keyboard.press("Escape");await p.locator("#back").click();
  }
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({file,actualWalkingFrames:counts,checks:"visible jump frame on actual vertical motion; distinct rolling pose; foot ground y580; canvas only",errors},null,2));
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
