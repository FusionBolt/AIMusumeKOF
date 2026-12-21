const assert=require("node:assert/strict"),fs=require("node:fs/promises"),{createHash}=require("node:crypto");
const {launch,state,visual,wait,matches,here,latest,url}=require("./browser.cjs");
const R=require("../src/rules");
const pairs=[["deepseek","claude"],["grok","kimi"],["chatgpt","gemini"],["qwen","glm"]];
const ready=p=>wait(p,()=>lanternState().ready&&lanternVisual().draws>4);
async function selectRole(p,slot,id){
 await p.locator("[data-slot="+slot+"]").click();await p.locator("[data-fighter="+id+"]").click();
 await here(p,({slot,id})=>lanternState().fighters[slot==="left"?0:1].id===id,{slot,id});
}
async function contact(p,t,move){
 await here(p,({t,move})=>lanternState().recent.some(x=>x.at>=t&&(x.type==="hit"||x.type==="counter")&&x.move===move),{t,move});
 return (await state(p)).recent.find(x=>x.at>=t&&(x.type==="hit"||x.type==="counter")&&x.move===move);
}
async function run(){
 const b=await launch(),p=await b.newPage({viewport:{width:1280,height:720},offline:true,deviceScaleFactor:1,locale:"zh-CN"});
 const errs=[],requests=[],proof=[];
 p.on("pageerror",e=>errs.push(e.message));p.on("request",e=>requests.push(e.url()));p.on("console",m=>{if(m.type()==="error")errs.push(m.text());});
 try{
  await p.goto(url("dist/start.html"));await ready(p);
  assert.equal((await state(p)).available.length,8);
  assert.equal(await p.locator("#roster [data-fighter]").count(),8);
  const stats=await visual(p);
  assert.equal(Object.keys(stats.art).length,8);assert.equal(stats.diagnostic,false);
  for(let i=0;i<pairs.length;i++){
   const [l,r]=pairs[i];await selectRole(p,"left",l);await selectRole(p,"right",r);
   await here(p,({l,r})=>lanternState().fighters[0].id===l&&lanternState().fighters[1].id===r&&lanternVisual().frames[1].key==="idle",{l,r});
   await p.screenshot({path:"qa/roster-pair-"+i+".png"});
  }
  for(const id of Object.keys(R.ROSTER)){
   await selectRole(p,"left",id);const other=id==="claude"?"qwen":"claude";await selectRole(p,"right",other);
   await p.keyboard.press("m");assert.ok(await p.locator("#recipes").innerText().then(x=>x.includes(R.ROSTER[id].special)));
   await p.keyboard.press("Escape");
   await matches(p,"practice");await p.keyboard.press("F2");
   await p.keyboard.press("F3");await wait(p,()=>lanternState().fighters[0].meter===200);
   const t=(await state(p)).tick;
   await p.keyboard.down("s");await p.keyboard.press("k");
   const lo=await contact(p,t,"c_lk");
   const a=(await visual(p)).frames[0].key;
   await p.keyboard.press("j");
   const pu=await contact(p,lo.at,"c_lp");
   const c=(await visual(p)).frames[0].key;
   await p.keyboard.press("l");await p.keyboard.up("s");
   const sp=await contact(p,pu.at,"special");
   assert.equal(lo.level,"low");assert.equal(pu.level,"mid");assert.equal(sp.combo,3,id);
   assert.equal(a,"c_lk");assert.equal(c,"c_lp");
   const after=await state(p);assert.ok(after.fighters[0].stats.cancels===2&&after.fighters[0].meter>200);
   proof.push({id,crouchFrames:[a,c],hitMoves:[lo.move,pu.move,sp.move],count:sp.combo,damage:sp.comboDamage,meter:after.fighters[0].meter});
   await p.keyboard.press("Escape");await p.locator("#back").click();
  }
  assert.deepEqual(errs,[]);
  const ext=requests.filter(x=>/^https?:/.test(x));assert.deepEqual(ext,[]);
  const build=createHash("sha256").update(await fs.readFile("dist/start.html")).digest("hex");
  const result={build,proof,pairs,offline:true,errors:errs};
  await fs.writeFile("qa/final-roster-proof.json",JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
 }catch(e){
  console.error(JSON.stringify({errs,s:await state(p).catch(()=>null),visual:await visual(p).catch(()=>null)}));
  await p.screenshot({path:"qa/roster-fail.png"}).catch(()=>{});
  throw e;
 }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
