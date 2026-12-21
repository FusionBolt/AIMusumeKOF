from pathlib import Path

p=Path("src/rules.js")
s=p.read_text()
def rep(a,b):
    global s
    assert a in s,a[:95]
    s=s.replace(a,b,1)
rep('''  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;else root.ArcadeRules=api;
})(globalThis,function(){''','''  const node=typeof module==="object"&&module.exports;
  const a=node?require("./frames.js"):root.ArcadeFrames;
  const roster=node?require("./roster.js"):root.ArcadeRoster;
  const api=factory(a,roster);
  if(node)module.exports=api;else root.ArcadeRules=api;
})(globalThis,function(G,RF){''')
cut=s.index("const ROSTER=Object.freeze")
tail=s.index("const BASE=",cut)
s=s[:cut]+"const {ROSTER,recipes}=RF;\n"+s[tail:]
rep('dmg:40,reach:110,lo:82,hi:184,','dmg:40,reach:128,lo:153,hi:225,')
rep('c_lp:{pose:"lp",name:"蹲轻拳",s:6,a:3,r:10,dmg:35,reach:110,lo:57,hi:139,hit:15,block:8,push:3.2,meter:9,level:"mid",cancel:"light",lowStance:true}', 
'c_lp:{pose:"c_lp",name:"蹲轻拳",s:5,a:4,r:9,dmg:35,reach:111,lo:64,hi:142,hit:19,block:9,push:2.65,meter:9,level:"mid",cancel:"light",lowStance:true,span:59,step:6}')
rep('c_lk:{pose:"lk",name:"蹲轻脚",s:6,a:3,r:11,dmg:37,reach:116,lo:7,hi:83,hit:17,block:8,push:3,meter:10,level:"low",cancel:"light",lowStance:true}',
'c_lk:{pose:"c_lk",name:"蹲轻脚",s:6,a:4,r:10,dmg:37,reach:124,lo:6,hi:79,hit:19,block:9,push:2.2,meter:10,level:"low",cancel:"light",lowStance:true,span:71}')
rep('c_hp:{pose:"hp",name:"蹲重拳"','c_hp:{pose:"c_hp",name:"蹲重拳"')
rep('c_hk:{pose:"hk",name:"扫腿"','c_hk:{pose:"c_hk",name:"扫腿"')
rep('seconds=60,rounds=2}={})','seconds=60,rounds=2,atlas={}}={})')
rep('fighters:[actor(p1,0),actor(p2,1)],tick:0,round:1','fighters:[actor(p1,0),actor(p2,1)],logic:0,tick:0,atlas,trace:[null,null],round:1')
rep('hits:0,blocks:0,damage:0,whiffs:0,','hits:0,blocks:0,damage:0,whiffs:0,maxCombo:0,')
rep('queue:null,combo:0,comboFrom:null,comboT:0,','queue:null,combo:0,comboDamage:0,comboFrom:null,comboT:0,')
start=s.index("function spec(f,slot){")
end=s.index("function rememberDirection",start)
s=s[:start]+'''function spec(f,slot){
  let m=BASE[slot];
  if(!m&&(slot==="special"||slot==="super")){
    const hi=slot==="super", k=hi?f.kit.ult:f.kit.sig;
    m={pose:slot,name:hi?f.kit.super:f.kit.special,s:hi?15:12,a:hi?8:6,r:hi?27:18,
      dmg:hi?244:106,reach:hi?209:170,lo:hi?27:54,hi:hi?237:206,hit:hi?42:30,block:hi?21:15,
      push:hi?14:9,meter:hi?0:13,level:"mid",chip:hi?24:8,cancel:hi?null:"special",
      cost:hi?100:0,fall:hi,span:hi?135:93,pad:hi?17:12,...k};
    if(m.projectile){m.a=2;m.lo=73;m.hi=163;m.r=hi?25:20;}
  }
  return m?{...m,id:slot,reach:Math.round(m.reach*f.kit.reach)}:null;
}
const profile=(w,f)=>w.atlas?.[f.id]?.manifest??w.atlas?.[f.id]??null;
const actionable=f=>!f.stun&&!f.blockstun&&!f.down&&!f.roll&&!isAir(f);
function resetPractice(w,gap=174,refill=false){
  if(w.mode!=="practice"||w.phase!=="fight")return false;
  const [a,b]=w.fighters, sign=a.x<=b.x?1:-1, n=clamp(gap,GROUND_PUSH,440);
  const make=(f,x)=>({...resetFighter(f,true),x,meter:refill?200:f.meter});
  w.fighters=[make(a,640-sign*n/2),make(b,640+sign*n/2)];
  w.fighters[0].face=sign;w.fighters[1].face=-sign;
  w.hitstop=0;w.projectiles=[];w.trace=[null,null];
  event(w,"resetPractice",{gap:n,refill});return true;
}
'''+s[end:]
rep('if(r!==f.lastDir){f.lastDir=r;f.dirs.push([r,w.tick]);}','if(r!==f.lastDir){f.lastDir=r;f.dirs.push([r,w.logic]);}')
rep('while(f.dirs.length&&w.tick-f.dirs[0][1]>40)','while(f.dirs.length&&w.logic-f.dirs[0][1]>40)')
rep('if(t<=f.usedCommand||w.tick-t>31)','if(t<=f.usedCommand||w.logic-t>31)')
rep('if(n){f.usedCommand=w.tick;return n>=2?"super":"special";}','if(n){f.usedCommand=w.logic;return n>=2?"super":"special";}')
rep('if(slot)f.queue={slot,until:w.tick+12};\n  else if(f.queue?.until<w.tick)f.queue=null;',
'if(slot)f.queue={slot,until:w.logic+13};\n  else if(f.queue?.until<w.logic)f.queue=null;')
rep('f.strike={m,t:0,face:f.face,hit:false,contact:null,id:++w.serial,spawned:false};',
'''const chain=cancel&&f.strike?f.strike.chain+1:0;
  f.strike={m,t:0,face:f.face,hit:false,contact:null,id:++w.serial,spawned:false,chain,lastMiss:null};
  w.trace[f.n]={move:m.id,stage:"startup",why:null,gap:0,at:w.tick};''')
rep('if(cancel){f.stats.cancels++;event(w,"cancel",{p:f.n,from:cancel,to:m.id});}',
'if(cancel){f.stats.cancels++;event(w,"cancel",{p:f.n,from:cancel,to:m.id,confirm:f.strike?.contact??null});}')
rep('return a.m.cancel==="light"&&(m.id==="special"||m.id==="super"||m.cancel==="light");',
'return a.m.cancel==="light"&&(m.id==="special"||m.id==="super"||(m.cancel==="light"&&m.id!==a.m.id&&a.chain<2));')
rep('w.phaseLeft=START;w.hitstop=0;w.result=null;w.projectiles.length=0;','w.phaseLeft=START;w.hitstop=0;w.result=null;w.projectiles.length=0;w.trace=[null,null];')
rep('if(f.comboT>0)f.comboT--;else f.combo=0;','if(f.comboT>0)f.comboT--;else{f.combo=0;f.comboDamage=0;}')
rep('if(a.t>=m.s+m.a+m.r){if(!a.hit&&!a.spawned){f.stats.whiffs++;event(w,"whiff",{p:f.n,move:m.id});}\n      f.strike=null;pose(f,isAir(f)?"jump":"idle");}',
'''if(a.t===m.s+m.a&&!a.hit&&!a.spawned){
      const why=a.lastMiss?.why||"distance",gap=a.lastMiss?.gap??0;
      f.stats.whiffs++;w.trace[f.n]={move:m.id,stage:"miss",why,gap,at:w.tick};
      event(w,"whiff",{p:f.n,move:m.id,why,gap,source:a.lastMiss?.source??null,name:m.name});
    }
    if(a.t>=m.s+m.a+m.r){f.strike=null;pose(f,isAir(f)?"jump":"idle");}''')
rep('if(w.tick-f.lastForward<=13)','if(w.logic-f.lastForward<=15)')
rep('f.lastForward=w.tick;','f.lastForward=w.logic;')
rep('if(w.tick-f.lastBack<=11)','if(w.logic-f.lastBack<=12)')
rep('f.lastBack=w.tick;','f.lastBack=w.logic;')
rep('Math.abs(b.x-f.x)<=b.strike.m.reach+27','Math.abs(b.x-f.x)<=G.reachEnvelope(b,b.strike.m,profile(w,b))+35')
start=s.index("function contact(")
end=s.index("function applyHit",start)
s=s[:start]+'''function contact(w,f,t,m,cx,cz,face,projectile=false){
  let box=G.attackHit(f,profile(w,f),m,projectile?{x:cx,y:cz,face,hypothetical:true}:{face});
  const hurt=G.playerHurt(t,profile(w,t)), outcome=G.explain(box,hurt,face);
  const trace={move:m.id,stage:"active",why:outcome.why,gap:outcome.gap,at:w.tick,source:box?.source,reach:box?.reach};
  if(!projectile)w.trace[f.n]=trace;
  if(outcome.why)return {skipReason:trace};
  if(t.invul&&m.level!=="throw")return {skip:true,f,t,m};
  if(m.level==="throw"&&(isAir(t)||t.stun||t.blockstun))return {skipReason:{...trace,why:"air"}};
  const correctFace=Math.abs(f.x-t.x)<12||sign(f.x-t.x)===t.face;
  const guard=correctFace&&!isAir(t)&&m.level!=="throw"&&(
    m.level==="low"?t.guard==="low":m.level==="overhead"?t.guard==="stand":t.guard!=="none");
  const body=hurt.find(v=>G.overlap(v,box));
  const point={x:clamp(box.tip.x,body.l,body.r),y:clamp(box.tip.y,body.b,body.t)};
  return {f,t,m,guard,projectile,point,box,counter:!!t.strike&&t.strike.t<=t.strike.m.s+t.strike.m.a};
}
function createHit(w,f,t){
  const a=f.strike;if(!a||a.hit||a.m.projectile||a.t<a.m.s||a.t>=a.m.s+a.m.a)return null;
  const h=contact(w,f,t,a.m,f.x,f.y,a.face);
  if(h.skipReason){
    // Do not replace a genuine horizontal/vertical read by the frame
    // after the contact drawing has already returned to its recovery.
    if(h.skipReason.why!=="no_active_frame"||!a.lastMiss)a.lastMiss=h.skipReason;
    return null;
  }
  if(h.skip){
    a.lastMiss={why:"roll",gap:0,source:"invulnerability"};
    if(a.skipped!==t.n){ t.stats.rollDodges++;a.skipped=t.n;event(w,"dodge",{p:t.n,x:t.x}); }
    return null;
  }
  a.hit=true;return h;
}
'''+s[end:]
rep('const point={p:f.n,target:t.n,x:t.x-direction*29,y:t.y+(m.level==="low"?57:m.level==="overhead"?177:137),move:m.id,level:m.level,',
'const point={p:f.n,target:t.n,x:h.point.x,y:h.point.y,move:m.id,level:m.level,')
rep('''  if(guard){
    if(m.chip)t.hp=Math.max(1,t.hp-m.chip);''','''  if(guard){
    f.combo=0;f.comboDamage=0;t.comboFrom=null;
    w.trace[f.n]={move:m.id,stage:"block",why:"guard",gap:0,at:w.tick,source:h.box.source};
    if(m.chip)t.hp=Math.max(1,t.hp-m.chip);''')
rep('const crossed=t.comboFrom===f.n&&(t.stun>0||isAir(t));','const crossed=t.comboFrom===f.n&&!actionable(t)&&t.blockstun===0;')
rep('f.combo=crossed?f.combo+1:1;f.comboT=78;t.comboFrom=f.n;','f.combo=crossed?f.combo+1:1;f.comboT=88;t.comboFrom=f.n;')
rep('const damage=Math.round(m.dmg*Math.max(.36,1-(f.combo-1)*.17)*(counter?1.14:1));','''const damage=Math.round(m.dmg*Math.max(.36,1-(f.combo-1)*.17)*(counter?1.14:1));
  f.comboDamage=crossed?f.comboDamage+damage:damage;f.stats.maxCombo=Math.max(f.stats.maxCombo,f.combo);
  w.trace[f.n]={move:m.id,stage:"hit",why:null,gap:0,at:w.tick,source:h.box.source};''')
rep('damage,combo:f.combo});','damage,combo:f.combo,comboDamage:f.comboDamage,meter:f.meter});')
rep('const f=w.fighters[p.owner],t=w.fighters[1-p.owner],h=contact(f,t,p.m,p.x,p.y,p.face,true);\n    if(h&&!h.skip)',
'const f=w.fighters[p.owner],t=w.fighters[1-p.owner],h=contact(w,f,t,p.m,p.x,p.y,p.face,true);\n    if(h&&!h.skip&&!h.skipReason)')
rep('if(w.hitstop>0){w.hitstop--;return;}\n  if(w.mode!=="practice")w.clock--;','if(w.hitstop>0){w.hitstop--;return;}\n  w.logic++;if(w.mode!=="practice")w.clock--;')
rep('if(f.id==="claude"&&d>208&&d<520&&rng(w)<.16)','if(f.kit.sig.projectile&&d>208&&d<495&&rng(w)<.16)')
t0=s.index("function snapshot(w)")
new='''function diagnostics(w){
 return w.fighters.map(f=>{
  const a=f.strike,m=a?.m??spec(f,f.crouch?"c_lp":"lp"),p=profile(w,f);
  const stage=a?(a.t<m.s?"startup":a.t<m.s+m.a?"active":"recovery"):"neutral";
  const hit=stage==="active"&&!m.projectile?G.attackHit(f,p,m):null;
  const heading=f.face, width=G.reachEnvelope(f,m,p);
  return {face:heading,mode:f.mode,stage,move:m.id,name:m.name,at:a?.t??null,
    startup:m.s,active:m.a,recovery:m.r,reach:width,
    hurt:G.playerHurt(f,p),hit,previous:w.trace[f.n],idleReach:{x0:f.x,x1:f.x+heading*width}};
 });
}
function snapshot(w){
 return {tick:w.tick,logic:w.logic,screen:w.phase,round:w.round,clock:w.clock,hitstop:w.hitstop,mode:w.mode,result:w.result,dummy:w.dummy,
  fighters:w.fighters.map(f=>({id:f.id,x:f.x,y:f.y,hp:f.hp,meter:f.meter,wins:f.wins,mode:f.mode,face:f.face,
   move:f.strike?.m.id||null,guard:f.guard,jump:f.jumpType,stats:{...f.stats},combo:f.combo,comboDamage:f.comboDamage})),
  traces:w.trace,projectiles:w.projectiles.length,recent:w.recent.slice(-45)};
}
return {WIDTH,HEIGHT,FLOOR,LEFT,RIGHT,GROUND_PUSH,HP,METER_MAX,ROSTER,create,tick,ai,drain,spec,snapshot,NONE,diagnostics,recipes,resetPractice};
});
'''
s=s[:t0]+new
p.write_text(s)
