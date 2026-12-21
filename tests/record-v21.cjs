const fs=require('node:fs/promises'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {launch,state,wait,matches,url}=require('./browser.cjs');
const file='dist/start.html';
function raf(p,k,v){return p.waitForFunction(k,v,{polling:'raf',timeout:15000});}
async function hit(p,t,pn,move,type=['hit','counter']){
 await raf(p,({t,pn,move,type})=>lanternState().recent.some(e=>e.at>=t&&e.p===pn&&type.includes(e.type)&&(move==null||e.move===move)),{t,pn,move,type});
 return (await state(p)).recent.find(e=>e.at>=t&&e.p===pn&&type.includes(e.type)&&(move==null||e.move===move));
}
async function play(p,mode,a,b){
 await p.goto(url(file));await wait(p,()=>lanternState().ready);
 if(a)await p.locator('.roster [data-fighter="'+a+'"]').click();
 if(b){await p.locator('[data-slot="right"]').click();await p.locator('.roster [data-fighter="'+b+'"]').click();}
 await matches(p,mode);
}
async function tape(p,note){
 await p.evaluate(note=>{
  const c=document.createElement('canvas');c.width=1024;c.height=576;
  const ctx=c.getContext('2d',{alpha:false}),view=document.querySelector('#screen');
  const stream=c.captureStream(30),bits=[],record=new MediaRecorder(stream,{mimeType:'video/webm',videoBitsPerSecond:1900000});
  let active=true,prev=0,n=0;
  function paint(t){
   if(!active)return;
   requestAnimationFrame(paint);
   if(t-prev<23)return;
   prev=t;n++;
   ctx.drawImage(view,0,0,1024,576);
   const s=lanternState(),[a,b]=s.fighters;
   ctx.fillStyle='#11182dc5';ctx.fillRect(32,20,960,45);
   ctx.fillStyle='#fff0c8';ctx.font='700 17px system-ui';ctx.fillText(note,44,48);
   ctx.fillStyle='#e9c49a';ctx.fillRect(550,38,180*a.hp/1000,7);
   ctx.fillStyle='#bdc7ff';ctx.fillRect(978-180*b.hp/1000,38,180*b.hp/1000,7);
   const e=[...s.recent].reverse().find(x=>s.tick-x.at<78&&((x.type==='hit'&&x.combo>1)||x.type==='super'));
   if(e){
    ctx.fillStyle='#1a2749dc';ctx.fillRect(33,533,e.type==='super'?235:191,29);
    ctx.fillStyle='#ffedcf';ctx.font='750 16px system-ui';
    ctx.fillText(e.type==='super'?'超必消耗 1 格气':e.combo+' 连击 · '+e.comboDamage+' 伤害',44,553);
   }
   if(!window.v21HeroFrame&&lanternVisual().superCutin?.phase==='freeze')window.v21HeroFrame=c.toDataURL('image/png');
  }
  record.ondataavailable=e=>{if(e.data.size)bits.push(e.data);};
  window.releaseClip21=()=>new Promise(resolve=>{active=false;record.onstop=()=>{
    const r=new FileReader();
    r.onload=()=>resolve({frames:n,base64:String(r.result).split(',')[1]});
    r.readAsDataURL(new Blob(bits,{type:'video/webm'}));
   };record.stop();});
  record.start(250);requestAnimationFrame(paint);
 },note);
}
async function save(p,part){
 const got=await p.evaluate(()=>releaseClip21());
 assert.ok(got.frames>18,'insufficient recorded frames '+got.frames);
 const base='qa/v21-clip'+part,mp4=base+'.mp4';
 await fs.writeFile(base+'.webm',Buffer.from(got.base64,'base64'));
 const out=spawnSync('ffmpeg',['-y','-v','error','-i',base+'.webm','-vf','fps=24','-c:v','libx264','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart',mp4],{encoding:'utf8'});
 assert.equal(out.status,0,out.stderr);return {mp4,captured:got.frames};
}
(async()=>{
 const b=await launch(),p=await b.newPage({viewport:{width:1152,height:648},offline:true,locale:'zh-CN'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await play(p,'practice','claude','qwen');
  await p.keyboard.press('F3');await raf(p,()=>lanternState().fighters[0].meter===200);
  await tape(p,'01  平A 三段 → Q 超必切入');await p.waitForTimeout(350);
  let t=(await state(p)).tick;const triple=[];
  for(const m of ['lp','jab2','jab3']){await p.keyboard.press('j');const e=await hit(p,t,0,m);t=e.at;triple.push(e.combo);}
  assert.deepEqual(triple,[1,2,3]);await p.waitForTimeout(730);
  await p.keyboard.press('F3');await raf(p,()=>lanternState().fighters[0].meter===200);
  t=(await state(p)).tick;await p.keyboard.press('q');
  const c=await hit(p,t,0,null,['super']);
  await raf(p,()=>lanternVisual().superCutin?.id==='claude');
  await p.screenshot({path:'qa/v21-super-cutin-actual.png'});
  const impacted=await hit(p,c.at,0,'super');
  const h=await p.evaluate(()=>window.v21HeroFrame);
  if(h)await fs.writeFile('qa/v21-super-freeze-actual.png',Buffer.from(h.split(',')[1],'base64'));
  await p.waitForTimeout(1020);const first=await save(p,1);
  await play(p,'local','qwen','claude');const x0=(await state(p)).fighters[0].x;
  await tape(p,'02  方向 + 按住 W · 从普通气功上方越过去');await p.waitForTimeout(300);
  t=(await state(p)).tick;await p.keyboard.press('o');const shot=await hit(p,t,1,'special',['projectile']);
  await raf(p,at=>lanternState().tick>=at+5,shot.at);
  await p.keyboard.down('d');await p.keyboard.down('w');
  const airborne=await hit(p,t,0,null,['fullJump']);
  const crossed=await raf(p,()=>{const z=lanternState(),a=z.fighters[0],s=z.shots[0];if(s&&s.x<a.x&&a.y>s.t)return {feet:a.y,orbTop:s.t};}).then(h=>h.jsonValue());
  const landReceipt=await hit(p,airborne.at,0,null,['land']);await p.keyboard.up('d');await p.keyboard.up('w');
  const land=await state(p);assert.equal(land.fighters[0].hp,1000);assert.ok(land.fighters[0].x-x0>130);
  await p.waitForTimeout(970);const second=await save(p,2);
  const cat='qa/v21-clips.txt';await fs.writeFile(cat,'file v21-clip1.mp4\nfile v21-clip2.mp4\n');
  const final='dist/LanternBout-2D-V2.1-Gameplay.mp4';
  const meld=spawnSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',cat,'-c','copy','-movflags','+faststart',final],{encoding:'utf8'});assert.equal(meld.status,0,meld.stderr);
  const dec=spawnSync('ffmpeg',['-v','error','-i',final,'-f','null','-'],{encoding:'utf8'});assert.equal(dec.status,0,dec.stderr);
  const pro=spawnSync('ffprobe',['-v','error','-show_entries','format=duration,size','-of','json',final],{encoding:'utf8'});
  const summary={sha:createHash('sha256').update(await fs.readFile(file)).digest('hex'),triple,freeze:c.freeze,meterSpent:c.cost,superDamage:impacted.damage,cutInName:c.name,crossed,advance:landReceipt.x-x0,first,second,video:JSON.parse(pro.stdout).format,errors};
  assert.deepEqual(errors,[]);await fs.writeFile('qa/v21-video-proof.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
