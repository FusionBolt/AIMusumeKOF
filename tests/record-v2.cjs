const fs=require("node:fs/promises"),assert=require("node:assert/strict"),{spawnSync}=require("node:child_process"),{createHash}=require("node:crypto");
const {launch,state,visual,wait,here,matches,latest,url}=require("./browser.cjs");
const file=process.argv[2]||"dist/start.html", final=file.startsWith("dist/");
const out=final?"dist/LanternBout-2D-V2-Gameplay.mp4":"qa/clip-internal-check.mp4";
async function event(p,s,move,t){
 await here(p,({s,move,t})=>lanternState().recent.some(e=>e.at>=t&&(e.type===s||(s==="hit"&&e.type==="counter"))&&e.move===move),{s,move,t});
 return (await state(p)).recent.find(e=>e.at>=t&&(e.type===s||(s==="hit"&&e.type==="counter"))&&e.move===move);
}
async function run(){
 const b=await launch(), p=await b.newPage({viewport:{width:1152,height:648},offline:true,deviceScaleFactor:1,locale:"zh-CN"});
 const errors=[];p.on("pageerror",e=>errors.push(e.message));
 try{
  await p.goto(url(file));await wait(p,()=>lanternState().ready);
  const before=await state(p);assert.ok(final?before.available.length===8:before.available.length>=2);assert.equal(before.fighters[0].id,"claude");
  await matches(p,"practice");await p.waitForTimeout(450);
  await p.evaluate(()=>{
    const live=document.querySelector("#screen"),out=document.createElement("canvas");
    out.width=1024;out.height=576;
    const c=out.getContext("2d",{alpha:false}),stream=out.captureStream(30),bits=[],rec=new MediaRecorder(stream,{mimeType:"video/webm",videoBitsPerSecond:1600000});
    let alive=true,prior=0,frames=0;const a=performance.now();
    rec.ondataavailable=r=>{if(r.data.size)bits.push(r.data);};
    function title(t,x,y,font,fill,right=false){c.fillStyle=fill;c.font=font;c.textAlign=right?"right":"left";c.fillText(t,x,y);}
    function paint(t){
       if(!alive)return;
       requestAnimationFrame(paint);if(t-prior<28)return;prior=t;frames++;
       c.drawImage(live,0,0,1024,576);
       const s=lanternState(),[p,q]=s.fighters;
       c.fillStyle="#0d1428b8";c.fillRect(40,20,944,62);
       title("夜灯对决  ·  练习",57,43,"700 17px system-ui","#f5d3aa");
       title("CLAUDE",57,69,"750 15px system-ui","#ffd7a8");title("千问",968,69,"750 15px system-ui","#ccddff",true);
       c.fillStyle="#242e4c";c.fillRect(152,55,280,9);c.fillRect(578,55,280,9);
       c.fillStyle="#ffc488";c.fillRect(152,55,280*p.hp/1000,9);
       c.fillStyle="#a9c5f8";c.fillRect(858-280*q.hp/1000,55,280*q.hp/1000,9);
       const h=[...s.recent].reverse().find(e=>s.tick-e.at<75&&e.p===0&&["hit","counter","whiff"].includes(e.type));
       if(h){
         const label=h.type==="whiff"?(h.why==="distance"?"距离外 · 挥空":"没有产生命中"):
          h.combo>1?h.combo+" 连击 · "+h.comboDamage+" 伤害":h.name+" · 命中";
         title(label,53,134,"800 23px system-ui","#ffeece");
       }
       if(s.rangeUI)title("F2：橙框命中区 / 蓝框受击区",57,548,"700 15px system-ui","#ccd9ef");
    }
    rec.start(400);requestAnimationFrame(paint);
    window.v2Tape={stop:()=>new Promise(done=>{
      alive=false;rec.onstop=()=>{
        const r=new FileReader();r.onload=()=>done({base64:String(r.result).split(",")[1],seconds:(performance.now()-a)/1000,frames});
        r.readAsDataURL(new Blob(bits,{type:"video/webm"}));
      };
      rec.stop();
    })};
  });
  await p.keyboard.press("F2");await p.keyboard.press("F3");await p.waitForTimeout(400);
  await p.keyboard.down("s");await p.waitForTimeout(220);
  const t=(await state(p)).tick;
  await p.keyboard.press("k");const k=await event(p,"hit","c_lk",t);
  await p.keyboard.press("j");const j=await event(p,"hit","c_lp",k.at);
  await p.keyboard.press("l");await p.keyboard.up("s");
  const l=await event(p,"hit","special",j.at);assert.equal(l.combo,3);
  await p.waitForTimeout(1150);
  await p.keyboard.press("F3");await p.keyboard.press("F3");await p.waitForTimeout(250);
  const f=(await state(p)).tick;await p.keyboard.press("j");const miss=await event(p,"whiff","lp",f);assert.equal(miss.why,"distance");
  await p.waitForTimeout(950);
  await p.keyboard.down("d");await here(p,()=>Math.abs(lanternState().fighters[0].x-lanternState().fighters[1].x)<=145);await p.keyboard.up("d");
  const h=(await state(p)).tick;await p.keyboard.press("j");const contact=await event(p,"hit","lp",h);
  await p.waitForTimeout(1050);
  await p.keyboard.press("F2");await p.keyboard.press("F3");await p.waitForTimeout(255);
  const s=(await state(p)).tick;
  await p.keyboard.down("s");await p.keyboard.press("i");await event(p,"hit","c_hk",s);await p.keyboard.up("s");
  await p.waitForTimeout(1000);
  await p.keyboard.down("a");await p.waitForTimeout(430);await p.keyboard.up("a");
  await p.waitForTimeout(1150);
  assert.deepEqual(errors,[]);
  const raw=await p.evaluate(()=>v2Tape.stop());console.log(JSON.stringify({recordedFrames:raw.frames,duration:raw.seconds}));assert.ok(raw.frames>90&&raw.seconds>=5.4,"Live capture below target: "+raw.frames+" frames / "+raw.seconds.toFixed(2)+"s");
  const path="qa/v2-play-canvas.webm";await fs.writeFile(path,Buffer.from(raw.base64,"base64"));
  const enc=spawnSync("ffmpeg",["-v","error","-y","-i",path,"-vf","fps=24","-c:v","libx264","-preset","veryfast","-crf","22","-pix_fmt","yuv420p","-movflags","+faststart",out],{encoding:"utf8"});
  assert.equal(enc.status,0,enc.stderr);
  const dec=spawnSync("ffmpeg",["-v","error","-i",out,"-f","null","-"],{encoding:"utf8"});assert.equal(dec.status,0,dec.stderr);
  const pro=spawnSync("ffprobe",["-v","error","-show_entries","format=duration,size","-of","json",out],{encoding:"utf8"});
  const info=JSON.parse(pro.stdout).format;
  assert.ok(Number(info.duration)>=5.4&&Number(info.size)>150000,"Clip too short");
  const release=await fs.readFile(file);
  const summary={buildSHA256:createHash("sha256").update(release).digest("hex"),actualFrames:raw.frames,combo:l.combo,damage:l.comboDamage,
    missedBy:miss.gap,thenHit:contact.damage,video:info,errors};
  console.log(JSON.stringify(summary,null,2));await fs.writeFile(final?"qa/v2-video-proof.json":"qa/v2-video-preview-proof.json",JSON.stringify(summary,null,2));
 }finally{await b.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
