(function(){
"use strict";
const R=globalThis.ArcadeRules, A=globalThis.ArcadeAssets;
const get=id=>document.getElementById(id), all=s=>Array.from(document.querySelectorAll(s));
const frame=get("frame"),canvas=get("screen"),pauseDialog=get("pause-dialog"),help=get("help"),sound=get("audio");
const painter=new ArcadePainter(canvas,A);
const menu=get("menu"),start=get("start"),ann=get("announcement"),textbeat=get("beat");
const available=A.diagnostic?["claude","qwen"]:Object.keys(A.fighters);
const initial=available.includes("claude")&&available.includes("qwen")?["claude","qwen"]:available.slice(0,2);
const config={mode:"cpu",difficulty:"normal",left:initial[0],right:initial[1],slot:"left"};
const seen=["cpu","local","practice"];
const controls=[
 {left:["KeyA"],right:["KeyD"],jump:["KeyW"],down:["KeyS"],moves:{lp:["KeyJ"],lk:["KeyK"],hp:["KeyU"],hk:["KeyI"],roll:["KeyE"],special:["KeyL"],super:["KeyQ"]}},
 {left:["ArrowLeft"],right:["ArrowRight"],jump:["ArrowUp"],down:["ArrowDown"],moves:{lp:["KeyF","Numpad1"],lk:["KeyG","Numpad2"],hp:["KeyV","Numpad4"],hk:["KeyB","Numpad5"],roll:["KeyH"],special:["KeyO"],super:["KeyP"]}}
];
const listened=new Set(controls.flatMap(k=>[...k.left,...k.right,...k.jump,...k.down,...Object.values(k.moves).flat()]));
const holds=new Set, taps=new Set;
const touchMedia=matchMedia("(pointer:coarse)");
let screen="select",w=remake(),last=performance.now(),acc=0,halt=false,result=false,helpResume=false,toastUntil=0,lastCall="",startedAt=0,cur=0,ready=false,
 rangeUI=false,drillStep=0,tipUntil=0;
function remake(){
  return R.create({p1:config.left,p2:config.right,mode:config.mode,difficulty:config.difficulty,seed:172193,atlas:A.fighters});
}
const labels={stand:"站定",guard:"站防",crouch:"蹲防",fireball:"气功",cpu:"对练"};
const score={
 paper:[492,730,144,"triangle"],tide:[179,277,54,"sine"],ember:[205,588,73,"sawtooth"],
 moon:[310,619,107,"sine"],dragon:[185,550,64,"triangle"],stars:[402,846,118,"triangle"],
 fan:[329,667,88,"triangle"],mirror:[235,470,62,"sine"]
};
function persist(k,fn,def){try{return fn(localStorage,k);}catch{return def;}}
const bell={
  muted:persist("lantern-sound",(s,k)=>s.getItem(k)==="off",false),on:null,bus:null,next:0,n:0,tape:null,
  wake(){
   if(this.muted)return;
   try{
    if(!this.on){this.on=new (window.AudioContext||window.webkitAudioContext)();this.bus=this.on.createGain();this.bus.gain.value=.54;this.bus.connect(this.on.destination);}
    if(this.on.state!=="running")this.on.resume().catch(()=>{});
   }catch{}
  },
  tone(hz,down,t,amp,type="sine",when=null){
    const a=this.on;
    if(!a||a.state!=="running"||this.muted)return;
    const now=when??a.currentTime,k=a.createOscillator(),g=a.createGain();
    k.type=type;k.frequency.setValueAtTime(hz,now);k.frequency.exponentialRampToValueAtTime(Math.max(29,down),now+t);
    g.gain.setValueAtTime(.0003,now);g.gain.exponentialRampToValueAtTime(amp,now+.011);g.gain.exponentialRampToValueAtTime(.0003,now+t);
    k.connect(g);g.connect(this.bus);k.start(now);k.stop(now+t+.02);
    k.onended=()=>{k.disconnect();g.disconnect();};
  },
  capture(){
    this.wake();if(!this.on||!this.bus)return null;
    if(!this.tape){this.tape=this.on.createMediaStreamDestination();this.bus.connect(this.tape);}
    return this.tape.stream;
  },
  signature(kind,part){
    const a=this.on;if(!a||a.state!=="running"||this.muted)return;
    const [root,tone,boom,wave]=score[kind]??score.tide,t=a.currentTime;
    if(part==="charge"){
      this.tone(root*.48,root,.29,.066,wave,t);
      this.tone(tone*.62,tone*.81,.216,.044,"sine",t+.074);
    }else if(part==="release"){
      this.tone(tone,root*.55,.27,.086,wave,t);
      this.tone(root*1.63,root*.84,.19,.058,"triangle",t+.038);
      this.tone(boom*2.2,boom,.22,.054,"sine",t+.065);
    }else if(part==="impact"){
      this.tone(boom*2.6,Math.max(34,boom*.63),.31,.159,"triangle",t);
      this.tone(tone*1.14,root*.50,.18,.087,wave,t+.020);
      this.tone(root*.58,boom,.22,.063,"sine",t+.118);
    }
  },
  play(id){
    if(id==="start")this.tone(490,341,.19,.07,"triangle");
    else if(id==="swing")this.tone(163,59,.105,.030,"triangle");
    else if(id==="hit"){this.tone(129,44,.135,.110,"triangle");this.tone(440,101,.065,.028,"square");}
    else if(id==="block")this.tone(508,238,.078,.055,"sine");
    else if(id==="counter"){this.tone(178,47,.217,.14,"triangle");this.tone(613,88,.121,.051,"square");}
    else if(id==="super"){this.tone(365,118,.28,.105,"triangle");this.tone(880,244,.24,.075,"sine");if(this.on)this.tone(188,73,.24,.075,"triangle",this.on.currentTime+.11);}
    else if(id==="cancel")this.tone(780,440,.091,.051,"sine");
    else if(id==="roundEnd"){this.tone(350,130,.31,.08,"sine");if(this.on)this.tone(284,164,.34,.071,"triangle",this.on.currentTime+.15);}
    else if(id==="fight")this.tone(386,528,.19,.093,"triangle");
    else if(id==="roll")this.tone(140,75,.15,.035,"triangle");
  },
  loop(active){
    const a=this.on;if(!a||a.state!=="running"||this.muted)return;
    if(!active){this.next=a.currentTime+.048;return;}
    if(this.next<a.currentTime-.2)this.next=a.currentTime+.016;
    if(this.next>a.currentTime+.055)return;
    const n=this.n++%32,i=Math.floor(n/8),base=[98,84,111,92][i];
    if(n%4===0)this.tone(base,base*.96,.255,.031,"triangle",this.next);
    if(n%4===2)this.tone(66,38,.21,.061,"sine",this.next);
    if(n%8===3||n%8===7)this.tone((n%8===3?4:3.2)*base,base*3.16,.34,.017,"sine",this.next);
    this.next+=.308;
  }
};
const audience=()=>config.mode==="local"?"2P":config.mode==="practice"?"陪练":"CPU";
function setReady(){
  ready=true;start.disabled=false;start.innerHTML="进入擂台 <kbd>↵</kbd>";
  buildRoster();
  get("dev").hidden=!A.diagnostic&&!A.partial;
  if(A.partial)get("dev").textContent="内部验收 · 未完成阵容";
  selection();
}
function buildRoster(){
 const rail=get("roster");
 for(const id of available){
   const f=R.ROSTER[id],button=document.createElement("button");
   button.type="button";button.dataset.fighter=id;button.setAttribute("aria-label","选择 "+f.name);
   const portrait=painter.portrait(id),txt=document.createElement("span"),name=document.createElement("b"),role=document.createElement("small");
   if(portrait){const im=new Image();im.src=portrait;im.alt="";button.append(im);}
   name.textContent=f.name;txt.append(name,role);button.append(txt);
   button.addEventListener("click",()=>{config[config.slot]=id;w=remake();bell.wake();selection();});
   rail.append(button);
 }
}
function selection(){
  for(const b of all("[data-mode]"))b.setAttribute("aria-pressed",String(config.mode===b.dataset.mode));
  get("left-name").textContent=R.ROSTER[config.left].name;get("right-name").textContent=R.ROSTER[config.right].name;
  get("left-trait").textContent=R.ROSTER[config.left].tag+" · "+R.ROSTER[config.left].style.split(" · ")[0];
  get("right-trait").textContent=R.ROSTER[config.right].tag+" · "+R.ROSTER[config.right].style.split(" · ")[0];
  get("right-role").textContent=audience();get("p2-role").textContent=audience();get("pick-right").textContent=audience();
  for(const b of all("[data-slot]"))b.setAttribute("aria-pressed",String(b.dataset.slot===config.slot));
  for(const b of all("[data-fighter]")){
    const left=b.dataset.fighter===config.left,right=b.dataset.fighter===config.right;
    b.classList.toggle("as-left",left);b.classList.toggle("as-right",right);
    b.setAttribute("aria-pressed",String(b.dataset.fighter===config[config.slot]));
    b.querySelector("small").textContent=[left?"1P":"",right?audience():""].filter(Boolean).join(" / ");
  }
  get("difficulty-wrap").hidden=config.mode!=="cpu";
  sound.textContent=bell.muted?"声音关":"声音开";sound.setAttribute("aria-pressed",String(bell.muted));
}
function clear(){holds.clear();taps.clear();}
function fieldMode(n){
  screen=n;frame.dataset.view=n;
  menu.hidden=n!=="select";get("hud").hidden=n!=="match";get("match-buttons").hidden=n!=="match";
  get("touch").hidden=n!=="match"||config.mode==="local"||!touchMedia.matches;
  const practice=n==="match"&&config.mode==="practice";
  for(const id of ["dummy","drill-range","drill-box","drill-meter"])get(id).hidden=!practice;
  get("drill-readout").hidden=!practice||!rangeUI;get("on-ramp").hidden=true;
  ann.hidden=true;textbeat.hidden=true;lastCall="";
}
function begin(){
  if(!ready)return;
  if(pauseDialog.open)pauseDialog.close();if(help.open)help.close();
  bell.wake();bell.play("start");clear();w=remake();halt=false;result=false;helpResume=false;acc=0;toastUntil=0;startedAt=0;tipUntil=0;drillStep=0;
  painter.points.length=0;painter.cut.length=0;painter.superBursts.length=0;
  fieldMode("match");refreshHud();canvas.focus({preventScroll:true});
  get("dummy").textContent="陪练 · "+labels[w.dummy];
}
function back(){
  if(pauseDialog.open)pauseDialog.close();halt=false;result=false;clear();w=remake();fieldMode("select");selection();start.focus();
}
function stop(){
  if(screen!=="match"||pauseDialog.open||help.open||result)return;
  halt=true;clear();get("pause-title").textContent="对局暂停";get("pause-sub").textContent="继续当前对局，或重赛、换角色。";get("resume").hidden=false;
  pauseDialog.showModal();
}
function resume(){
  if(result){back();return;}
  if(pauseDialog.open)pauseDialog.close();halt=false;clear();canvas.focus({preventScroll:true});
}
function openHelp(){
  if(help.open||pauseDialog.open)return;
  helpResume=screen==="match"&&!halt;
  if(helpResume){halt=true;clear();}
  showRecipes();help.showModal();
}
function showResult(){
  if(result)return;result=true;halt=true;clear();
  const f=w.fighters[w.result.winner],other=w.fighters[1-f.n];
  get("pause-title").textContent=f.kit.name+" 获胜";
  get("pause-sub").textContent=f.wins+"–"+other.wins+" · "+f.stats.hits+" 次命中 · "+f.stats.cancels+" 次确认取消";
  get("resume").hidden=true;pauseDialog.showModal();
}
function call(key,top,headline){
  if(lastCall===key&&!ann.hidden)return;
  lastCall=key;ann.querySelector("small").textContent=top;ann.querySelector("strong").textContent=headline;ann.hidden=false;
}
const noCall=()=>{if(!ann.hidden)ann.hidden=true;lastCall="";};
const attr=(node,k,v)=>{if(node.dataset[k]!==String(v))node.dataset[k]=String(v);};
function showRecipes(){
 const target=get("recipes"), f=R.ROSTER[config.left];
 target.replaceChildren();const title=document.createElement("h3");title.textContent=f.name+" · 练习连招";target.append(title);
 const ol=document.createElement("ol");
 const direct=document.createElement("li"),seq0=document.createElement("span"),note0=document.createElement("small");
 seq0.textContent="轻拳 → 追拳 → 终结踢";note0.textContent="J → J → J（2P F） · 第三下命中后再点 J，直接衔接下一套；对手仍可反击";
 direct.append(seq0,note0);ol.append(direct);
 for(const d of R.recipes(f.id)){
   const li=document.createElement("li"), seq=document.createElement("span"),help=document.createElement("small");
   seq.textContent=d.sequence.join(" → ");
   const k={c_lk:"S+K",c_lp:"S+J",hp:"U",hk:"I",special:"L",super:"Q"};
   help.textContent=d.actions.map(id=>k[id]||id).join(" → ")+" · "+d.need;
   li.append(seq,help);ol.append(li);
 }target.append(ol);
}
function switchBoxes(){
 if(screen!=="match"||config.mode!=="practice")return;
 rangeUI=!rangeUI;
 get("drill-readout").hidden=!rangeUI;get("drill-box").setAttribute("aria-pressed",String(rangeUI));
 refreshHud();
}
function addMeter(){
 if(screen!=="match"||halt)return;
 if(R.refillPractice(w)){refreshHud();canvas.focus({preventScroll:true});}
}
function resetRange(){
 if(screen!=="match"||config.mode!=="practice")return;
 const choices=[94,152,227];const g=choices[drillStep++%choices.length];
 if(R.resetPractice(w,g,true)){clear();refreshHud();canvas.focus({preventScroll:true});}
}
const reason={height:"高度没到。对手蹲低时试蹲腿或合适中段。",distance:"够不到，向前走一点。",facing:"出招已经锁定朝向，对手绕到了另一面。",guard:"对手挡住了；被挡不算真连。",roll:"对手正在翻滚无敌。",no_active_frame:"图上仍有收势，已经没有命中帧。",down:"对手倒地保护。"};
const phaseLabel={neutral:"可动",startup:"蓄势",active:"命中时段",recovery:"收招"};
function readRange(){
 if(!rangeUI||config.mode!=="practice")return;
 const [d]=R.diagnostics(w),f=w.fighters[0],x=Math.round(Math.abs(f.x-w.fighters[1].x));
 get("drill-window").textContent=(d.face>0?"面朝 →":"面朝 ←")+" · "+d.name+" · "+phaseLabel[d.stage]+(d.at==null?"":" F"+d.at)
    +" · "+d.startup+"/"+d.active+"/"+d.recovery+"F · 身位 "+x+"px";
 const prev=d.previous, t=get("drill-last");
 t.textContent=prev?((prev.stage==="hit"?"命中":prev.stage==="block"?"防御":reason[prev.why]||"准备")+(prev.gap>0?"（差 "+Math.round(prev.gap)+"px）":"")):
  "F3 依次摆到近／中／远距离并补到两格气。";
}
function refreshHud(){
  const a=w.fighters,players=all(".hud .player");
  for(let j=0;j<2;j++){
    const f=a[j],p=players[j];p.querySelector(".nameline b").textContent=f.kit.name;
    const hp=String(clamp(f.hp/R.HP)),trail=String(clamp(f.trailing/R.HP));
    if(p.style.getPropertyValue("--hp")!==hp)p.style.setProperty("--hp",hp);
    if(p.style.getPropertyValue("--trail")!==trail)p.style.setProperty("--trail",trail);
    const power=p.querySelector(".power"),superKey=j===0?"Q":"P";
    power.querySelector("label b").textContent=(f.meter/100).toFixed(2);
    power.querySelector(".super-status").textContent=f.meter>=R.SUPER_COST?(j===0||config.mode==="local"?"超必 "+superKey+" 就绪":"超必就绪"):"未满 1 格";
    attr(power,"ready",String(f.meter>=R.SUPER_COST));
    if(j===0){
      const k=get("touch-super");k.textContent=f.meter>=R.SUPER_COST?"超必✓":"超必";
      attr(k,"ready",String(f.meter>=R.SUPER_COST));
    }
    p.querySelectorAll(".stock span").forEach((x,i)=>x.style.setProperty("--fill",clamp((f.meter-i*100)/100)));
    p.querySelectorAll(".round-pips i").forEach((x,i)=>x.classList.toggle("on",i<f.wins));
  }
  get("round").textContent=w.mode==="practice"?"练习":"ROUND "+String(w.round).padStart(2,"0");
  const clock=get("clock");
  clock.textContent=w.mode==="practice"?"∞":String(Math.max(0,Math.ceil(w.clock/60))).padStart(2,"0");
  clock.classList.toggle("soon",w.clock<600&&w.mode!=="practice");
  if(w.phase==="ready")call("ready-"+w.round,w.mode==="practice"?"夜灯终点站":"第 "+w.round+" 局","READY");
  else if(w.phase==="fight"){
    if(cur-startedAt<405)call("fight-"+w.round,"交手","FIGHT");else noCall();
  }else if(w.phase==="roundEnd"){
    const r=w.result,top=r.winner===null?"平局":w.fighters[r.winner].kit.name+" · 胜局";
    call("end-"+w.round,top,r.why==="time"?"TIME":r.winner===null?"D.K.O.":"K.O.");
  }else if(w.phase==="complete"){noCall();showResult();}
  if(cur>toastUntil)textbeat.hidden=true;
  get("on-ramp").hidden=w.phase!=="fight"||tipUntil<=cur;readRange();
}
const clamp=x=>Math.max(0,Math.min(x,1));
function event(e){
  painter.event(e,w);
  if(e.type==="super"||e.move==="super"&&["swing","hit","counter"].includes(e.type))
    bell.signature(w.fighters[e.p]?.kit.ult.kind,e.type==="super"?"charge":e.type==="superRelease"?"release":"impact");
  else bell.play(e.type);
  if(e.type==="fight"){startedAt=cur;if(w.round===1)tipUntil=cur+2900;painter.points.length=0;return;}
  if(e.type==="super"){get("super-announcer").textContent="超必杀："+e.name;return;}
  if(e.type==="targetReset"){
    if(textbeat.dataset.side===String(e.p)){toastUntil=0;textbeat.hidden=true;}
    return;
  }
  const words={block:"防住",counter:e.combo>1?e.combo+" 连击":"反击",cancel:"取消",super:"超必杀",noMeter:"气力不足",superBusy:"超必未出",refill:"气力补满至 2 格",dodge:"闪开",
   whiff:"挥空",hop:"短跳",fullJump:"完整跳",hit:e.combo>1?e.combo+" 连击":"命中"};
  const label=e.freshSet?"新一套 · 第 1 下":words[e.type];
  if(!label||(["hop","fullJump","whiff","hit"].includes(e.type)&&w.mode!=="practice"&&!(e.combo>1)&&!e.freshSet))return;
  if(e.type==="whiff"&&!textbeat.hidden&&cur+370<toastUntil)return;
  const level={mid:"可站 / 蹲防",low:"下段",overhead:"跳攻 · 需站防",throw:"投技"};
  const from={lp:"轻拳",jab2:"追拳",jab3:"终结踢",lk:"轻脚",hp:"重拳",hk:"重脚",c_lp:"蹲轻拳",c_lk:"蹲轻脚",c_hp:"蹲重拳",special:"必杀",super:"超必"};
  let micro=e.name||"";
  if(e.type==="cancel")micro=(from[e.from]||"普通技")+" → "+(from[e.to]||"必杀");
  if(e.type==="block")micro=e.target===0?"左侧成功防御":"右侧成功防御";
  if(e.type==="noMeter")micro="现有 "+(e.meter/100).toFixed(2)+" 格，需 1 格"+(w.mode==="practice"?" · T 补气":"");
  if(e.type==="super")micro=e.name+" · 消耗 1 格";
  if(e.type==="superBusy")micro=e.why==="air"?"落地后再按 "+(e.p===0?"Q":"P"):e.why==="stun"?"从受击硬直恢复后再按":"当前招式未收完，站稳再按";
  if(e.type==="refill")micro="站定按 Q 试超必；不会自动出招";
  if(e.type==="whiff")micro=reason[e.why]||"出招距离不对。";
  if(e.combo>1&&(e.type==="hit"||e.type==="counter"))micro="累计 "+Math.round(e.comboDamage||e.damage)+" · "+(e.name||"连击");
  if(e.freshSet)micro="轻拳 · "+Math.round(e.damage)+" 伤害";
  if(e.type==="dodge")micro=e.projectile?"翻滚穿过气功":"翻滚穿过攻击";
  if(e.level&&["hit","counter"].includes(e.type)&&e.combo<=1)micro+=(" · "+level[e.level]);
  textbeat.querySelector("strong").textContent=label;textbeat.querySelector("small").textContent=micro;
  attr(textbeat,"side",e.type==="block"?String(e.target):String(e.p||0));
  toastUntil=cur+(e.type==="super"||e.combo>1?950:600);textbeat.hidden=false;
}
const has=(k,set=holds)=>k.some(x=>set.has(x));
function input(n){
  const f=controls[n],hit=k=>has(f.moves[k],taps),held=k=>has(f.moves[k]);
  const dirTap=Number(has(f.right,taps))-Number(has(f.left,taps));
  const horizontal=Number(has(f.right))-Number(has(f.left));
  let cmd=hit("super")?"super":hit("special")?"special":hit("roll")?"roll":Object.keys(f.moves).find(hit)||null;
  if(!["super","special","roll"].includes(cmd)){
    if((hit("lp")&&held("lk"))||(hit("lk")&&held("lp")))cmd="roll";
    if((hit("hp")&&held("hk"))||(hit("hk")&&held("hp")))cmd="blow";
  }
  return {horizontal:horizontal||dirTap,dirTap,down:has(f.down)||has(f.down,taps),jump:has(f.jump),jumpTap:has(f.jump,taps),cmd};
}
function press(code){
  if(!holds.has(code))taps.add(code);
  holds.add(code);
}
function beat(now){
  const dt=Math.min(.09,Math.max(0,(now-last)/1000));last=cur=now;
  if(ready){
    if(screen==="match"&&!halt){
      acc+=dt;
      let steps=0;
      while(acc>=1/60&&steps<5){
        const n=config.mode==="local"?input(1):R.ai(w);
        R.tick(w,[input(0),n]);taps.clear();acc-=1/60;steps++;
      }
      for(const e of R.drain(w))event(e);
      if(steps)refreshHud();
    }
    bell.loop(screen==="match"&&!halt&&w.phase==="fight"&&(!w.superFlash||w.tick-w.superFlash.at>36));
    painter.draw(w,now,dt,screen==="select",screen==="match"&&rangeUI&&config.mode==="practice");
  }
  requestAnimationFrame(beat);
}
for(const b of all("[data-mode]"))b.addEventListener("click",()=>{
  if(!seen.includes(b.dataset.mode))return;config.mode=b.dataset.mode;w=remake();selection();
});
for(const b of all("[data-slot]"))b.addEventListener("click",()=>{config.slot=b.dataset.slot;selection();});
get("swap").addEventListener("click",()=>{[config.left,config.right]=[config.right,config.left];w=remake();selection();});
get("drill-box").addEventListener("click",switchBoxes);
get("drill-range").addEventListener("click",resetRange);
get("drill-meter").addEventListener("click",addMeter);
get("difficulty").addEventListener("change",e=>{config.difficulty=e.target.value;});
sound.addEventListener("click",()=>{
  bell.muted=!bell.muted;
  if(!bell.muted)bell.wake();
  if(bell.bus)bell.bus.gain.value=bell.muted?0:.54;
  persist("lantern-sound",(s,k)=>s.setItem(k,bell.muted?"off":"on"));selection();
});
start.addEventListener("click",begin);
get("pause").addEventListener("click",stop);
get("resume").addEventListener("click",resume);
get("back").addEventListener("click",back);
get("rematch").addEventListener("click",begin);
get("help-open").addEventListener("click",openHelp);
get("match-help").addEventListener("click",openHelp);
get("help-close").addEventListener("click",()=>help.close());
get("dummy").addEventListener("click",()=>{
 const k=Object.keys(labels);w.dummy=k[(k.indexOf(w.dummy)+1)%k.length];
 if(w.dummy==="fireball"){
   w.drillCastAt=w.logic+38;
   get("dummy").textContent=w.fighters[1].kit.sig.projectile?"陪练 · 气功":"气功：对手选 Claude / DeepSeek";
 }else get("dummy").textContent="陪练 · "+labels[w.dummy];
 canvas.focus({preventScroll:true});
});
pauseDialog.addEventListener("cancel",e=>{e.preventDefault();resume();});
help.addEventListener("close",()=>{if(helpResume){halt=false;clear();canvas.focus({preventScroll:true});}helpResume=false;});
document.addEventListener("keydown",e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||pauseDialog.open||help.open)return;
 if(e.code==="KeyM"&&!e.repeat){e.preventDefault();openHelp();return;}
 if(screen==="select"){
   if(e.code==="Enter"&&!["BUTTON","SELECT"].includes(e.target?.tagName)){e.preventDefault();begin();}
   return;
 }
 if(e.code==="Escape"&&!e.repeat){e.preventDefault();stop();return;}
 if(e.code==="F2"&&!e.repeat){e.preventDefault();switchBoxes();return;}
 if(e.code==="F3"&&!e.repeat){e.preventDefault();resetRange();return;}
 if(e.code==="KeyT"&&config.mode==="practice"&&!e.repeat){e.preventDefault();addMeter();return;}
 if(listened.has(e.code)){e.preventDefault();if(!e.repeat)press(e.code);}
});
document.addEventListener("keyup",e=>holds.delete(e.code));
window.addEventListener("blur",clear);
document.addEventListener("visibilitychange",()=>{if(document.hidden)clear();});
touchMedia.addEventListener?.("change",()=>{get("touch").hidden=screen!=="match"||config.mode==="local"||!touchMedia.matches;});
for(const b of all("[data-key]")){
 const k=b.dataset.key.split(":")[1],up=()=>holds.delete(k);
 b.addEventListener("pointerdown",e=>{e.preventDefault();b.setPointerCapture(e.pointerId);press(k);});
 b.addEventListener("pointerup",up);b.addEventListener("pointercancel",up);b.addEventListener("lostpointercapture",up);
}
Object.defineProperty(window,"lanternState",{value:()=>({...R.snapshot(w),page:screen,paused:halt,ready,rangeUI,
   diag:rangeUI?R.diagnostics(w):null,available:[...available]})});
Object.defineProperty(window,"lanternVisual",{value:()=>painter.metrics()});
Object.defineProperty(window,"lanternReplayAudio",{value:()=>bell.capture()});
selection();painter.load().then(setReady).catch(e=>{
  get("loading").hidden=false;get("loading").textContent="无法加载成品画面："+e.message;
  start.textContent="素材加载失败";console.error(e);
});
requestAnimationFrame(beat);
})();
