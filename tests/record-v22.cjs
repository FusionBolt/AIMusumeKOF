const fs=require('node:fs/promises'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {launch,state,wait,matches,url}=require('./browser.cjs');
const file=process.argv[2]||'qa/pkg-entry/start.html', raf=(p,f,x)=>p.waitForFunction(f,x,{polling:'raf',timeout:18000});
async function show(p,id,near=true){
 await p.goto(url(file));await wait(p,()=>lanternState().ready);
 const right=id==="qwen"?"claude":"qwen";
 await p.locator('[data-slot="left"]').click();await p.locator('[data-fighter="'+id+'"]').click();
 await p.locator('[data-slot="right"]').click();await p.locator('[data-fighter="'+right+'"]').click();
 await matches(p,'practice');await p.keyboard.press(near?'F3':'t');await raf(p,()=>lanternState().fighters[0].meter===200);
}
async function event(p,t,type,move){
 await raf(p,({t,type,move})=>lanternState().recent.some(e=>e.at>=t&&e.p===0&&type.includes(e.type)&&(!move||move===e.move)),{t,type,move});
 return (await state(p)).recent.find(e=>e.at>=t&&e.p===0&&type.includes(e.type)&&(!move||move===e.move));
}
async function start(p,caption){
 await p.evaluate(caption=>{
  const c=document.createElement('canvas');c.width=1024;c.height=576;
  const g=c.getContext('2d',{alpha:false}),view=document.querySelector("#screen"),bits=[],a=lanternReplayAudio();
  const stream=new MediaStream([...c.captureStream(30).getTracks(),...(a?a.getAudioTracks():[])]);
  const r=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8,opus',videoBitsPerSecond:2800000,audioBitsPerSecond:96000});
  let run=true,last=0,frames=0;const stills={},phases=new Set();
  function paint(t){
   if(!run)return;
   requestAnimationFrame(paint);if(t-last<16)return;last=t;frames++;
   const s=lanternState(),[a,b]=s.fighters,v=lanternVisual(),cin=v.cinematic;
   g.drawImage(view,0,0,1024,576);
   g.fillStyle='#0d172dd9';g.fillRect(30,18,964,42);
   g.fillStyle='#fff0d5';g.font='750 16px system-ui';g.fillText(caption,43,44);
   g.fillStyle='#e9b87b';g.fillRect(650,36,142*a.hp/1000,7);
   g.fillStyle='#c1d7ff';g.fillRect(978-142*b.hp/1000,36,142*b.hp/1000,7);
   const j=s.recent.filter(e=>e.p===0&&['hit','counter'].includes(e.type)&&['lp','jab2','jab3'].includes(e.move));
   if(j.length){
     const seq=[j.slice(0,3),j.slice(3,6)].filter(x=>x.length).map(x=>x.map(e=>e.combo).join(' → ')).join('　／　');
     g.fillStyle='#101b34da';g.fillRect(36,527,357,30);g.fillStyle='#ffe6bc';g.fillText('平 A   '+seq,45,549);
   }
   if(cin){
     phases.add(cin.phase);
     if(!stills[cin.phase]&&(
      cin.phase==='anticipation'&&v.superCutin?.t>=5||
      cin.phase==='release'&&cin.progress>.13||
      cin.phase==='impact'&&cin.progress>.1||
      cin.phase==='whiff'&&cin.progress>.13)){
       stills[cin.phase]=c.toDataURL('image/jpeg',.91);
     }
   }
  }
  r.ondataavailable=e=>{if(e.data.size)bits.push(e.data);};r.start(200);requestAnimationFrame(paint);
  window.stop22=()=>new Promise(done=>{run=false;r.onstop=()=>{
   const f=new FileReader();f.onload=()=>done({base64:String(f.result).split(',')[1],frames,audio:!!a,stills,phases:[...phases]});
   f.readAsDataURL(new Blob(bits,{type:'video/webm'}));
  };r.stop();});
 },caption);
}
function ff(args){return spawnSync('ffmpeg',['-v','error',...args],{encoding:'utf8'});}
async function end(p,slug){
 const cap=await p.evaluate(()=>stop22());assert.ok(cap.frames>=18,slug+': '+cap.frames);assert.ok(cap.audio);
 const raw='qa/v22-demo-'+slug+'.webm',mp4='qa/v22-demo-'+slug+'.mp4';
 await fs.writeFile(raw,Buffer.from(cap.base64,'base64'));
 for(const [label,b64] of Object.entries(cap.stills))await fs.writeFile('qa/v22-shot-'+slug+'-'+label+'.jpg',Buffer.from(b64.split(',')[1],'base64'));
 const enc=ff(['-y','-i',raw,'-vf','fps=24','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-c:a','aac','-b:a','112k','-movflags','+faststart',mp4]);assert.equal(enc.status,0,enc.stderr);
 return {fn:mp4.split('/').at(-1),frames:cap.frames,phases:cap.phases};
}
(async()=>{
 const b=await launch(),p=await b.newPage({viewport:{width:1060,height:620},offline:true,locale:'zh-CN'});
 const errors=[],outs=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  const takes=[
   {id:'claude',title:'01  Claude  未完之卷 / 两套平 A 在原地衔接',near:true,jab:true},
   {id:'grok',title:'02  Grok  黑曜重幕 / 双斧交剪与命中冲击',near:true},
   {id:'qwen',title:'03  千问  万重流云 / 扇刃破风与落点回响',near:true},
   {id:'gemini',title:'04  Gemini  双星铸域 / 远距离空发，平稳收镜',near:false}
  ];
  for(const q of takes){
   await show(p,q.id,q.near);await start(p,q.title);await p.waitForTimeout(220);
   if(q.jab){
    const seq=[];
    for(const m of ['lp','jab2','jab3','lp','jab2','jab3']){
     const t=(await state(p)).tick;await p.keyboard.press('j');seq.push(await event(p,t,['hit','counter'],m));
    }
    assert.deepEqual(seq.map(e=>e.combo),[1,2,3,1,2,3]);assert.ok(seq[3].freshSet);
    await raf(p,()=>!lanternState().fighters[0].move);
   }
   const t=(await state(p)).tick;await p.keyboard.press('q');const begin=await event(p,t,['super']);
   assert.equal(begin.cost,100);
   await event(p,begin.at,['superRelease'],'super');
   const h=await event(p,begin.at,q.near?['hit','counter']:['whiff'],'super');
   assert.equal(q.near,!!h.damage);
   await p.waitForTimeout(q.jab?940:1450);
   const info=await end(p,q.id);
   assert.ok(info.phases.includes('release'));
   assert.ok(info.phases.includes(q.near?'impact':'whiff'),JSON.stringify(info));
   outs.push({id:q.id,damage:h.damage??0,freeze:begin.freeze,...info});
  }
  const output='dist/LanternBout-2D-V2.2-Gameplay.mp4';
  await fs.writeFile('qa/v22-takes.txt',outs.map(x=>'file '+x.fn).join('\n')+'\n');
  const mix=ff(['-y','-f','concat','-safe','0','-i','qa/v22-takes.txt','-c','copy','-movflags','+faststart',output]);assert.equal(mix.status,0,mix.stderr);
  const dec=ff(['-i',output,'-f','null','-']);assert.equal(dec.status,0,dec.stderr);
  const info=spawnSync('ffprobe',['-v','error','-show_entries','format=duration,size:stream=codec_type,codec_name','-of','json',output],{encoding:'utf8'});
  assert.deepEqual(errors,[]);
  const out={build:createHash('sha256').update(await fs.readFile(file)).digest('hex'),takes:outs,video:JSON.parse(info.stdout),errors};
  assert.ok(out.video.streams.some(s=>s.codec_type==='audio'));
  await fs.writeFile('qa/v22-media-proof.json',JSON.stringify(out,null,2));console.log(JSON.stringify(out,null,2));
 }catch(e){console.error(JSON.stringify({errors,state:await state(p).catch(()=>null),visual:await p.evaluate(()=>lanternVisual()).catch(()=>null)}));await p.screenshot({path:'qa/v22-record-fail.png'}).catch(()=>{});throw e;}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
