const fs=require("node:fs/promises"),assert=require("node:assert/strict"),{spawnSync}=require("node:child_process"),{createHash}=require("node:crypto");
const {launch,state,visual,wait,here,close,matches,quiet,latest,url}=require("./browser.cjs");
const dest="dist/LanternBout-gameplay.mp4", original="qa/current-full-capture.webm";
async function main(){
  const browser=await launch(), p=await browser.newPage({viewport:{width:1152,height:648},deviceScaleFactor:1,locale:"zh-CN",offline:true}),errs=[];
  let comboSec=0, meta=null;
  p.on("pageerror",e=>errs.push(e.message));
  try{
    const payload=await fs.readFile("dist/start.html");
    const hash=createHash("sha256").update(payload).digest("hex");
    await p.goto(url("dist/start.html"));await wait(p,()=>lanternState().ready&&lanternVisual().draws>3);
    assert.ok((await visual(p)).art.claude.poses>=13&&(await visual(p)).art.qwen.poses>=13);
    // Capture the live game canvas directly so delivery cadence does not depend on
    // on-demand screenshot frequency. Only lightweight HUD readouts are redrawn,
    // from the real round and player values, on the separate record-only canvas.
    await p.evaluate(()=>{
      const game=document.querySelector("#screen"), rec=document.createElement("canvas");
      rec.width=1024;rec.height=576;
      const c=rec.getContext("2d",{alpha:false});
      const live=rec.captureStream(30), chunks=[],type=MediaRecorder.isTypeSupported("video/webm;codecs=vp9")?"video/webm;codecs=vp9":"video/webm";
      const writer=new MediaRecorder(live,{mimeType:type,videoBitsPerSecond:1850000});
      const start=performance.now();let last=0,run=true,frames=0;
      const names={claude:"Claude",qwen:"千问 Qwen"};
      writer.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      const text=(t,x,y,style,color,align="left")=>{
        c.fillStyle=color;c.font=style;c.textAlign=align;c.fillText(t,x,y);
      };
      function draw(now){
        if(!run)return;
        requestAnimationFrame(draw);
        if(now-last<27)return;last=now;frames++;
        c.drawImage(game,0,0,1024,576);
        const w=lanternState();
        const g=c.createLinearGradient(0,0,0,97);g.addColorStop(0,"rgba(10,15,32,.83)");g.addColorStop(1,"rgba(10,15,32,0)");
        c.fillStyle=g;c.fillRect(0,0,1024,97);
        text("夜灯对决",24,28,"700 20px system-ui","#f6d2a6");
        if(w.page!=="match")return;
        const [a,b]=w.fighters, t=w.screen==="complete"?"WIN":w.screen==="roundEnd"?"K.O.":w.screen==="ready"?"READY":String(Math.ceil(w.clock/60));
        text(names[a.id],47,54,"700 20px system-ui","#ffe7cb");
        text(names[b.id],977,54,"700 20px system-ui","#d9e5ff","right");
        text("ROUND "+w.round,512,35,"750 12px system-ui","#c6cfe4","center");
        text(t,512,68,"900 32px system-ui","#ffe3a9","center");
        const aw=a.hp/1000*361,bw=b.hp/1000*361;
        c.fillStyle="#273348";c.fillRect(47,62,361,10);c.fillRect(616,62,361,10);
        c.fillStyle="#ffc58e";c.fillRect(47,62,aw,10);
        c.fillStyle="#a7bffc";c.fillRect(977-bw,62,bw,10);
        text(a.wins+" 胜  ·  气力 "+Math.floor(a.meter/100),47,92,"650 11px system-ui","#ead2bc");
        text("气力 "+Math.floor(b.meter/100)+"  ·  "+b.wins+" 胜",977,92,"650 11px system-ui","#d6dcf1","right");
        if(a.combo>=2)text(a.combo+" 连击",48,137,"750 23px system-ui","#ffe0a3");
        if(w.screen==="roundEnd"||w.screen==="complete"){
          text(w.screen==="complete"?names[w.fighters[w.result.winner].id]+"  "+a.wins+":"+b.wins:"K.O.",512,305,"900 54px system-ui","#ffe8b9","center");
        }
      }
      writer.start(500);requestAnimationFrame(draw);
      window.liveTape={time:()=>((performance.now()-start)/1000),freeze:()=>new Promise(resolve=>{
        run=false;
        writer.onstop=()=>{
          const rd=new FileReader();
          rd.onload=()=>resolve({data:String(rd.result).split(",")[1],frames,seconds:(performance.now()-start)/1000});
          rd.readAsDataURL(new Blob(chunks,{type:"video/webm"}));
        };
        writer.stop();
      })};
    });
    await p.locator("#swap").click();await matches(p,"local");await close(p,91);
    const a=(await state(p)).tick;
    await p.keyboard.down("a");await p.keyboard.press("v");await latest(p,"block",a,"hp");await p.keyboard.up("a");await quiet(p,1);
    await close(p,91);const b=(await state(p)).tick;
    await p.keyboard.press("f");await latest(p,"hit",b,"lp");await quiet(p,1);
    await close(p,91);const at=(await state(p)).tick;
    await p.keyboard.press("u");await latest(p,"hit",at,"hp");await p.keyboard.press("l");
    await latest(p,"cancel",at);await latest(p,"hit",at,"special");await quiet(p);
    comboSec=await p.evaluate(()=>liveTape.time());
    for(let round=1;round<=2;round++){
      await wait(p,()=>lanternState().screen==="fight");
      for(let i=0;i<19&&((await state(p)).screen==="fight");i++){
        await close(p,96);
        const v=await state(p);
        await p.keyboard.press(v.fighters[0].meter>=100?"q":"i");
        await here(p,n=>lanternState().fighters[0].stats.hits>n||lanternState().screen!=="fight",v.fighters[0].stats.hits);
        await wait(p,()=>lanternState().screen!=="fight"||!lanternState().fighters[0].move);
      }
      await wait(p,()=>lanternState().screen==="roundEnd"||lanternState().screen==="complete");
      const v=await state(p);assert.equal(v.fighters[0].wins,round);assert.equal(v.fighters[1].hp,0);
      if(round===1)await wait(p,()=>lanternState().round===2);
    }
    await wait(p,()=>lanternState().screen==="complete");await p.locator("#pause-dialog").waitFor({state:"visible"});
    const done=await state(p);assert.equal(done.result.winner,0);assert.ok(done.fighters[0].stats.supers>0&&done.fighters[0].stats.cancels>0&&done.fighters[0].stats.blocks>0);
    assert.ok(done.fighters[1].stats.hits>0);assert.deepEqual(errs,[]);
    await p.screenshot({path:"qa/victory.png"});await p.waitForTimeout(620);
    meta=await p.evaluate(()=>liveTape.freeze());
    assert.ok(meta.frames>100&&meta.seconds>=11, "recording could not capture enough live frames, "+JSON.stringify({frames:meta.frames,seconds:meta.seconds}));
    await fs.writeFile(original,Buffer.from(meta.data,"base64"));
    const end=meta.seconds;
    const h=Math.max(0,comboSec-6.5), m=Math.min(end-6.0,comboSec+2), last=Math.max(m,end-6.1);
    const filter=end>17&&m-h>4?
      "[0:v]trim=start="+h.toFixed(2)+":end="+m.toFixed(2)+",setpts=PTS-STARTPTS[a];[0:v]trim=start="+last.toFixed(2)+",setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0, fps=24[out]":
      "[0:v]setpts=PTS-STARTPTS,fps=24[out]";
    const encode=spawnSync("ffmpeg",["-v","error","-y","-i",original,"-filter_complex",filter,"-map","[out]","-c:v","libx264","-preset","veryfast","-crf","22","-pix_fmt","yuv420p","-movflags","+faststart",dest],{encoding:"utf8"});
    assert.equal(encode.status,0,encode.stderr);
    const health=spawnSync("ffmpeg",["-v","error","-i",dest,"-f","null","-"],{encoding:"utf8"});
    assert.equal(health.status,0,health.stderr);
    const probe=spawnSync("ffprobe",["-v","error","-select_streams","v:0","-show_entries","format=duration,size:stream=width,height,codec_name,nb_frames","-of","json",dest],{encoding:"utf8"});
    const stats=JSON.parse(probe.stdout);assert.ok(Number(stats.format.duration)>10);
    const note={buildSHA256:hash,actualRounds:done.fighters.map(f=>f.wins),actualHits:done.fighters.map(f=>f.stats.hits),
      cancels:done.fighters[0].stats.cancels,supers:done.fighters[0].stats.supers,framesSampled:meta.frames,video:stats,
      result:done.result,errors:errs};
    await fs.writeFile("qa/record-proof.json",JSON.stringify(note,null,2));
    console.log(JSON.stringify(note,null,2));
  }catch(e){
    console.error("capture state",JSON.stringify(await state(p).catch(()=>null)),errs);
    throw e;
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
