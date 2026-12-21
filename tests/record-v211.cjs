const fs=require('node:fs/promises'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {launch,state,wait,matches,url}=require('./browser.cjs');
const file=process.argv[2]||'qa/pkg-entry/start.html';
const raf=(p,fn,x)=>p.waitForFunction(fn,x,{polling:'raf',timeout:15000});
async function strike(p,move){
 const t=(await state(p)).tick;await p.keyboard.press('j');
 await raf(p,({t,move})=>lanternState().recent.some(e=>e.at>=t&&e.p===0&&e.move===move&&['hit','counter'].includes(e.type)),{t,move});
 return (await state(p)).recent.find(e=>e.at>=t&&e.p===0&&e.move===move&&['hit','counter'].includes(e.type));
}
(async()=>{
 const b=await launch(),p=await b.newPage({viewport:{width:1152,height:648},offline:true,locale:'zh-CN'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(url(file));await wait(p,()=>lanternState().ready);await matches(p,'practice');
  await p.keyboard.press('F3');await raf(p,()=>lanternState().fighters[0].meter===200);
  await p.evaluate(()=>{
   const c=document.createElement('canvas');c.width=1024;c.height=576;
   const v=document.querySelector('#screen'),g=c.getContext('2d',{alpha:false}),parts=[];
   const rec=new MediaRecorder(c.captureStream(30),{mimeType:'video/webm',videoBitsPerSecond:1800000});
   let active=true,prev=0,frames=0;
   function paint(t){
    if(!active)return;
    requestAnimationFrame(paint);if(t-prev<25)return;prev=t;frames++;
    const s=lanternState(),a=s.fighters[0],op=s.fighters[1],k=lanternVisual().frames[0]?.key,
       hits=s.recent.filter(e=>e.p===0&&['hit','counter'].includes(e.type)&&['lp','jab2','jab3'].includes(e.move)),
       count=hits.length,splits=[hits.slice(0,3),hits.slice(3,6)];
    g.drawImage(v,0,0,1024,576);
    g.fillStyle='#151e34e8';g.fillRect(30,17,964,50);
    g.fillStyle='#ffe7bb';g.font='750 17px system-ui';g.fillText('V2.1.1  ·  只按 J，终结踢回中立后重新从第一拳开始',43,48);
    g.fillStyle='#f2b67d';g.fillRect(700,39,118*a.hp/1000,6);
    g.fillStyle='#b3c5f0';g.fillRect(976-118*op.hp/1000,39,118*op.hp/1000,6);
    for(let i=0;i<2;i++){
     const x=34+i*235,y=522;
     g.fillStyle='#172447df';g.fillRect(x,y,220,34);
     g.fillStyle='#f9eccf';g.font='720 16px system-ui';
     const h=splits[i];g.fillText((i===0?'第一套：':'第二套：')+h.map(e=>e.combo).join(' → '),x+11,y+23);
    }
    if(a.move==='jab3'&&a.strikeFrame>=12){
      g.fillStyle='#192c49e0';g.fillRect(534,522,277,34);
      g.fillStyle='#bce8f4';g.font='690 16px system-ui';g.fillText('终结踢落脚收势 · 没有进入防御',545,545);
      if(!window.v211Return&&k==='land')window.v211Return=c.toDataURL('image/png');
    }
    if(count>=6&&!window.v211Proof)window.v211Proof=c.toDataURL('image/png');
   }
   rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
   rec.start(200);requestAnimationFrame(paint);
   window.stopClip211=()=>new Promise(res=>{active=false;rec.onstop=()=>{
    const rd=new FileReader();rd.onload=()=>res({frames,data:String(rd.result).split(',')[1],recovery:window.v211Return,proof:window.v211Proof});
    rd.readAsDataURL(new Blob(parts,{type:'video/webm'}));
   };rec.stop();});
  });
  await p.waitForTimeout(375);
  const one=[];
  for(const m of ['lp','jab2','jab3'])one.push(await strike(p,m));
  await raf(p,()=>{const f=lanternState().fighters[0];return f.move==='jab3'&&f.remaining<=8&&f.remaining>0;});
  const two=[];
  for(const m of ['lp','jab2','jab3'])two.push(await strike(p,m));
  assert.deepEqual([...one,...two].map(x=>x.combo),[1,2,3,1,2,3]);assert.equal(two[0].freshSet,true);
  await p.waitForTimeout(1180);
  const media=await p.evaluate(()=>stopClip211());
  assert.ok(media.frames>29,media.frames);
  if(media.recovery)await fs.writeFile('qa/v211-recovery-actual.png',Buffer.from(media.recovery.split(',')[1],'base64'));
  if(media.proof)await fs.writeFile('qa/v211-both-actual.png',Buffer.from(media.proof.split(',')[1],'base64'));
  const raw='qa/v211-loop.webm',out='dist/LanternBout-2D-V2.1.1-Combo.mp4';
  await fs.writeFile(raw,Buffer.from(media.data,'base64'));
  const ff=(args)=>spawnSync('ffmpeg',['-v','error',...args],{encoding:'utf8'});
  const enc=ff(['-y','-i',raw,'-vf','fps=24','-c:v','libx264','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',out]);assert.equal(enc.status,0,enc.stderr);
  const dec=ff(['-i',out,'-f','null','-']);assert.equal(dec.status,0,dec.stderr);
  const info=spawnSync('ffprobe',['-v','error','-show_entries','format=duration,size','-of','json',out],{encoding:'utf8'});
  assert.deepEqual(errors,[]);
  const proof={build:createHash('sha256').update(await fs.readFile(file)).digest('hex'),sets:[one.map(x=>x.combo),two.map(x=>x.combo)],damage:[one.at(-1).comboDamage,two.at(-1).comboDamage],fresh:two[0].freshSet,frames:media.frames,video:JSON.parse(info.stdout).format,errors};
  await fs.writeFile('qa/v211-clip-proof.json',JSON.stringify(proof,null,2));console.log(proof);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
