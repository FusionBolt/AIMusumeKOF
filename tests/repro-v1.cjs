const fs=require("node:fs/promises"),{createHash}=require("node:crypto"),assert=require("node:assert/strict");
const {launch,state,wait,here,matches,latest,url}=require("./browser.cjs");
async function run(){
 const browser=await launch(),p=await browser.newPage({viewport:{width:1280,height:720},offline:true,deviceScaleFactor:1,locale:"zh-CN"});
 const rows=[];const payload=await fs.readFile("../dist/start.html");
 const issued=createHash("sha256").update(payload).digest("hex");
 assert.equal(issued,"6db6b12e13e043f3cf85e6d730597d202956ee11ceb43e30a50df3ce23f7f1c8");
 try{
   for(const n of [0,1]){
     await p.goto(url("../dist/start.html"));await wait(p,()=>lanternState().ready);
     if(n===1)await p.locator("#swap").click();
     await matches(p,"local");
     const t0=(await state(p)).tick;
     const punch=n===0?"j":"f",step=n===0?"d":"ArrowLeft";
     await p.keyboard.press(punch);await latest(p,"whiff",t0,"lp");
     assert.equal((await state(p)).fighters[1-n].hp,1000);
     await p.keyboard.down(step);
     try{await p.waitForFunction(()=>Math.abs(lanternState().fighters[0].x-lanternState().fighters[1].x)<=141,null,{timeout:7000,polling:"raf"});}
     finally{await p.keyboard.up(step);}
     const t1=(await state(p)).tick;
     const proof=p.evaluate(({n,t1})=>new Promise((done,fail)=>{
       const start=performance.now();
       function read(){
         const s=lanternState(),v=lanternVisual();
         const e=s.recent.find(l=>l.type==="swing"&&l.move==="lp"&&l.p===n&&l.at>=t1);
         if(e&&s.tick-e.at<=3&&v.frames[n].key==="lp"){
           done({shot:document.querySelector("#screen").toDataURL("image/png").split(",")[1],s,v});return;
         }
         if(performance.now()-start>4000){fail(Error("failed to sample issued active render frame"));return;}
         requestAnimationFrame(read);
       }
       requestAnimationFrame(read);
     }),{n,t1});
     await p.keyboard.press(punch);
     const out=await proof;
     await fs.writeFile("qa/v1-jab-face-"+(n===0?"right":"left")+".png",Buffer.from(out.shot,"base64"));
     await latest(p,"whiff",t1,"lp");
     const after=await state(p);
     const {fighters}=out.s;
     rows.push({side:n,id:fighters[n].id,face:fighters[n].face,gap:Math.abs(fighters[0].x-fighters[1].x),stageWas:"active LP",hp:after.fighters[1-n].hp,
       x:fighters.map(f=>f.x),frame:out.v.frames,result:after.recent.filter(e=>e.at>=t1)});
   }
   const log={issued,rows};
   await fs.writeFile("qa/v1-miss-report.json",JSON.stringify(log,null,2));
   console.log(JSON.stringify(log,null,2));
 }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
