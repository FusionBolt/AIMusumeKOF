from pathlib import Path
p=Path("src/shell.html");s=p.read_text()
s=s.replace('     <div class="pick-tuner">\n       <div class="settings-row">','''     <div class="pick-tuner">
       <div class="roster-line">
         <div class="roster-side" role="group" aria-label="为哪一方选角色">
           <button type="button" class="textbutton" data-slot="left" aria-pressed="true">1P</button><button type="button" class="textbutton" data-slot="right" id="pick-right" aria-pressed="false">CPU</button>
         </div>
         <div id="roster" class="roster" role="group" aria-label="可选角色阵容"></div>
       </div>
       <div class="settings-row">''')
s=s.replace('夜灯终点站 <i></i> Windows / macOS 本地离线','夜灯终点站 <i></i> 后拉防、走近打 · M 看角色连招')
s=s.replace('   <div class="match-buttons" id="match-buttons" hidden>','''   <section class="drill-readout" id="drill-readout" hidden aria-label="实际判定与帧数">
     <div id="drill-window"></div><div id="drill-last"></div>
     <div>橙框：命中区 · 蓝框：身体 · 虚线：当前招式参考伸出距离</div>
   </section>
   <p class="on-ramp" id="on-ramp" hidden>走近起手。蹲轻脚 → 蹲轻拳 → 必杀。练习里可按 F2 看判定。</p>
   <div class="match-buttons" id="match-buttons" hidden>''')
s=s.replace('<button type="button" id="dummy" class="textbutton" hidden>陪练 · 站定</button>','<button type="button" id="dummy" class="textbutton" hidden>陪练 · 站定</button><button type="button" id="drill-range" class="textbutton" hidden>复位 F3</button><button type="button" id="drill-box" class="textbutton" hidden aria-pressed="false">判定 F2</button>')
s=s.replace('    <dt>派生</dt><dd>重拳 + 重脚震退。普通技打中或被防时，可接相应必杀取消。站退防守；蹲后防下段，跳攻要站防。</dd>','    <dt>蹲四键</dt><dd>按住 S 再按 J/K/U/I。轻蹲腿、扫腿要蹲防；蹲拳不是下段。抬高的站拳可能越过蹲姿。</dd>\n    <dt>派生</dt><dd>重拳＋重脚震退。真连击必须在对手还硬直时连续打中。练习 F2 看碰撞，F3 复位。</dd>')
s=s.replace(' <div class="dialog-actions"><button class="gold" id="help-close"',' <section class="recipes" id="recipes" aria-label="本角色可用连招"></section>\n <div class="dialog-actions"><button class="gold" id="help-close"')
p.write_text(s)
p=Path("src/style.css");s=p.read_text()
s += '''
/* Version two roster stays shallow so real stage silhouettes stay visible. */
.pick-tuner{padding-top:.48rem;padding-bottom:.40rem}
.roster-line{display:grid;grid-template-columns:max-content minmax(0,1fr);align-items:center;gap:clamp(3px,1vw,12px);margin-bottom:.45rem}
.roster-side{display:grid;gap:2px}
.roster-side .textbutton{padding:.23em .46em;border:1px solid #535c76;font-size:clamp(8px,.87vw,12px)}
.roster-side [aria-pressed="true"]{background:#f9d19f;color:#22213b;border-color:#ffe2bd}
.roster{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px}
.roster button{position:relative;min-width:0;overflow:hidden;display:grid;grid-template-columns:33px minmax(0,1fr);align-items:center;gap:4px;min-height:36px;padding:2px 4px;border-color:#63708c;background:#172238;line-height:1.06;white-space:normal;text-align:left;font-size:clamp(8px,.89vw,13px);word-break:normal;letter-spacing:-.02em}
.roster button:hover{background:#304061;border-color:#a3bad9}
.roster button.as-left{border-color:#f6bc85}
.roster button.as-right{border-color:#abd2fe}
.roster button.as-left.as-right{box-shadow:inset 1px 0 #f6bc85,inset -1px 0 #abd2fe}
.roster button[aria-pressed="true"]{background:#435069;border-color:#ffe1af}
.roster button img{width:32px;height:27px;object-fit:contain;filter:drop-shadow(0 1px 3px #0b0f1c)}
.roster button b{display:block;line-height:1.04;min-width:0}
.roster button small{display:block;margin-top:2px;color:#c6d8ff;font:650 8px/1 system-ui}
.drill-readout{position:absolute;z-index:2;top:19%;left:4.7%;display:grid;gap:.22em;pointer-events:none;color:#dcecff;border-left:2px solid #8ec8f5;background:#121e32d9;padding:.38em .57em;font-size:clamp(7px,.92vw,14px);line-height:1.31}
.drill-readout>div:first-child{font-weight:800;color:#f5d39b}
.drill-readout>div:last-child{color:#b7c6dd;font-size:.86em}
.beat{top:29%}
.on-ramp{position:absolute;left:5%;right:5%;bottom:6.3%;margin:0;text-align:center;color:#f3dcc1;font-size:clamp(8px,1.1vw,16px);text-shadow:0 0 12px #020715,0 1px 4px #000;pointer-events:none}
.recipes{margin:.78em 0 .2em;padding:.58em .71em;background:#14213bbf;border-left:2px solid #efc391}
.recipes h3{font-size:clamp(10px,1.4vw,17px);margin:.11em 0 .37em;color:#ffe2b2}
.recipes ol{display:grid;gap:.35em;margin:.33em 0 .33em 1.2em;padding-left:.70em;color:#d5e2f3;font-size:clamp(9px,1.2vw,14px)}
.recipes li>span{color:#fae0b5;font-weight:680}
.recipes li small{display:inline-block;color:#becce1;margin-left:.45em}
@media(max-width:850px){.roster button{grid-template-columns:22px minmax(0,1fr);gap:2px;padding:2px}.roster button img{width:22px;height:23px}.roster button small{font-size:6px}}
@media(max-width:565px){.roster{display:flex;overflow-x:auto;scrollbar-width:thin;padding-bottom:2px}.roster button{flex:0 0 auto;min-width:52px;min-height:24px;grid-template-columns:17px auto;font-size:8px}.roster button img{width:17px;height:19px}.roster-line{margin-bottom:2px}.roster-side .textbutton{line-height:1;padding:.16em .34em}.pick-tuner{padding-top:.20rem}.drill-readout{top:21%;padding:.24em .38em}.drill-readout>div:last-child{display:none}.beat{top:33%}.on-ramp{display:none}}
'''
p.write_text(s)
p=Path("src/arcade.js");s=p.read_text()
s=s.replace('const initial=["claude","qwen"];','const available=A.diagnostic?["claude","qwen"]:Object.keys(A.fighters);\nconst initial=available.includes("claude")&&available.includes("qwen")?["claude","qwen"]:available.slice(0,2);')
s=s.replace('const config={mode:"cpu",difficulty:"normal",left:initial[0],right:initial[1]};','const config={mode:"cpu",difficulty:"normal",left:initial[0],right:initial[1],slot:"left"};')
s=s.replace('let screen="select",w=remake(),last=performance.now(),acc=0,halt=false,result=false,helpResume=false,toastUntil=0,lastCall="",startedAt=0,cur=0,ready=false;',
'''let screen="select",w=remake(),last=performance.now(),acc=0,halt=false,result=false,helpResume=false,toastUntil=0,lastCall="",startedAt=0,cur=0,ready=false,
 rangeUI=false,drillStep=0,tipUntil=0;''')
s=s.replace('difficulty:config.difficulty,seed:172193','difficulty:config.difficulty,seed:172193,atlas:A.fighters')
s=s.replace('''  ready=true;start.disabled=false;start.innerHTML="进入擂台 <kbd>↵</kbd>";''','''  ready=true;start.disabled=false;start.innerHTML="进入擂台 <kbd>↵</kbd>";
  buildRoster();''')
s=s.replace('''  if(A.partial)get("dev").textContent="内部画面预验 · 仅首批关键姿态";''','''  if(A.partial)get("dev").textContent="内部验收 · 未完成阵容";''')
s=s.replace('''function selection(){
  for(const b of all("[data-mode]"))''','''function buildRoster(){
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
  for(const b of all("[data-mode]"))''')
s=s.replace('''  get("right-role").textContent=audience();get("p2-role").textContent=audience();''','''  get("right-role").textContent=audience();get("p2-role").textContent=audience();get("pick-right").textContent=audience();
  for(const b of all("[data-slot]"))b.setAttribute("aria-pressed",String(b.dataset.slot===config.slot));
  for(const b of all("[data-fighter]")){
    const left=b.dataset.fighter===config.left,right=b.dataset.fighter===config.right;
    b.classList.toggle("as-left",left);b.classList.toggle("as-right",right);
    b.setAttribute("aria-pressed",String(b.dataset.fighter===config[config.slot]));
    b.querySelector("small").textContent=[left?"1P":"",right?audience():""].filter(Boolean).join(" / ");
  }''')
s=s.replace('''  get("dummy").hidden=n!=="match"||config.mode!=="practice";''','''  const practice=n==="match"&&config.mode==="practice";
  for(const id of ["dummy","drill-range","drill-box"])get(id).hidden=!practice;
  get("drill-readout").hidden=!practice||!rangeUI;get("on-ramp").hidden=true;''')
s=s.replace('''  bell.wake();bell.play("start");clear();w=remake();halt=false;result=false;helpResume=false;acc=0;toastUntil=0;startedAt=0;''','''  bell.wake();bell.play("start");clear();w=remake();halt=false;result=false;helpResume=false;acc=0;toastUntil=0;startedAt=0;tipUntil=0;drillStep=0;''')
s=s.replace('''  helpResume=screen==="match"&&!halt;
  if(helpResume){halt=true;clear();}
  help.showModal();''','''  helpResume=screen==="match"&&!halt;
  if(helpResume){halt=true;clear();}
  showRecipes();help.showModal();''')
needle='''function refreshHud(){'''
intro='''function showRecipes(){
 const target=get("recipes"), f=R.ROSTER[config.left];
 target.replaceChildren();const title=document.createElement("h3");title.textContent=f.name+" · 练习连招";target.append(title);
 const ol=document.createElement("ol");
 for(const d of R.recipes(f.id)){
   const li=document.createElement("li"), seq=document.createElement("span"),help=document.createElement("small");
   seq.textContent=d.sequence.join(" → ");help.textContent=d.need;
   li.append(seq,help);ol.append(li);
 }target.append(ol);
}
function switchBoxes(){
 if(screen!=="match"||config.mode!=="practice")return;
 rangeUI=!rangeUI;
 get("drill-readout").hidden=!rangeUI;get("drill-box").setAttribute("aria-pressed",String(rangeUI));
 refreshHud();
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
'''
assert needle in s
s=s.replace(needle,intro+needle)
s=s.replace('''  if(cur>toastUntil)textbeat.hidden=true;
}''','''  if(cur>toastUntil)textbeat.hidden=true;
  get("on-ramp").hidden=w.phase!=="fight"||tipUntil<=cur;readRange();
}''',1)
s=s.replace('''if(e.type==="fight"){startedAt=cur;painter.points.length=0;return;}''','''if(e.type==="fight"){startedAt=cur;if(w.round===1)tipUntil=cur+2900;painter.points.length=0;return;}''')
s=s.replace('''  if(e.type==="noMeter")micro="需至少 1 格气力";''','''  if(e.type==="noMeter")micro="需至少 1 格气力";
  if(e.type==="whiff")micro=reason[e.why]||"出招距离不对。";
  if(e.combo>1&&(e.type==="hit"||e.type==="counter"))micro="累计 "+Math.round(e.comboDamage||e.damage)+" · "+(e.name||"连击");''')
s=s.replace('''  if(e.level&&["hit","counter"].includes(e.type))micro+=(" · "+level[e.level]);''','''  if(e.level&&["hit","counter"].includes(e.type)&&e.combo<=1)micro+=(" · "+level[e.level]);''')
s=s.replace('''toastUntil=cur+(e.type==="super"?870:580);''','''toastUntil=cur+(e.type==="super"||e.combo>1?950:600);''')
s=s.replace('''painter.draw(w,now,dt,screen==="select");''','''painter.draw(w,now,dt,screen==="select",screen==="match"&&rangeUI&&config.mode==="practice");''')
s=s.replace('''get("swap").addEventListener("click",()=>{[config.left,config.right]=[config.right,config.left];w=remake();selection();});''','''for(const b of all("[data-slot]"))b.addEventListener("click",()=>{config.slot=b.dataset.slot;selection();});
get("swap").addEventListener("click",()=>{[config.left,config.right]=[config.right,config.left];w=remake();selection();});
get("drill-box").addEventListener("click",switchBoxes);
get("drill-range").addEventListener("click",resetRange);''')
s=s.replace(''' if(e.code==="Escape"&&!e.repeat){e.preventDefault();stop();return;}
 if(listened.has(e.code))''',''' if(e.code==="Escape"&&!e.repeat){e.preventDefault();stop();return;}
 if(e.code==="F2"&&!e.repeat){e.preventDefault();switchBoxes();return;}
 if(e.code==="F3"&&!e.repeat){e.preventDefault();resetRange();return;}
 if(listened.has(e.code))''')
s=s.replace('''Object.defineProperty(window,"lanternState",{value:()=>({...R.snapshot(w),page:screen,paused:halt,ready})});''','''Object.defineProperty(window,"lanternState",{value:()=>({...R.snapshot(w),page:screen,paused:halt,ready,rangeUI,
   diag:rangeUI?R.diagnostics(w):null,available:[...available]})});''')
p.write_text(s)
