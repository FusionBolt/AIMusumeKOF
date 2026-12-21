(function(root,factory){
  const node=typeof module==="object"&&module.exports;
  const a=node?require("./frames.js"):root.ArcadeFrames;
  const roster=node?require("./roster.js"):root.ArcadeRoster;
  const api=factory(a,roster);
  if(node)module.exports=api;else root.ArcadeRules=api;
})(globalThis,function(G,RF){
"use strict";
const WIDTH=1280,HEIGHT=720,FLOOR=580,LEFT=94,RIGHT=1186,GROUND_PUSH=88,HP=1000,METER_MAX=300,START=84;
const SUPER_COST=100, SUPER_BUFFER=27, SUPER_FREEZE=11, FULL_JUMP_BOOST=1.45, JAB_RESTART_BUFFER=10;
const NONE=Object.freeze({horizontal:0,down:false,jump:false,jumpTap:false,dirTap:0,cmd:null});
const {ROSTER,recipes}=RF;
const BASE=Object.freeze({
 lp:{pose:"lp",name:"轻拳",s:5,a:3,r:9,dmg:40,reach:128,lo:153,hi:225,hit:21,block:9,push:4,meter:10,level:"mid",cancel:"light"},
 jab2:{pose:"hp",name:"二段 · 追拳",s:6,a:4,r:12,dmg:48,reach:146,lo:70,hi:248,hit:21,block:10,push:3.65,meter:9,level:"mid",cancel:"light",step:17},
 jab3:{pose:"hk",name:"三段 · 终结踢",s:8,a:4,r:24,dmg:76,reach:167,lo:38,hi:259,hit:12,block:15,push:3.65,meter:11,level:"mid",step:22},
 lk:{pose:"lk",name:"轻脚",s:7,a:4,r:11,dmg:44,reach:125,lo:41,hi:144,hit:15,block:9,push:4.8,meter:11,level:"mid",cancel:"light"},
 hp:{pose:"hp",name:"重拳",s:11,a:4,r:17,dmg:81,reach:141,lo:74,hi:209,hit:24,block:13,push:7.2,meter:17,level:"mid",cancel:"heavy",step:12},
 hk:{pose:"hk",name:"重脚",s:15,a:4,r:20,dmg:95,reach:166,lo:38,hi:175,hit:26,block:14,push:9.2,meter:18,level:"mid",cancel:"heavy",step:9},
 c_lp:{pose:"c_lp",name:"蹲轻拳",s:5,a:4,r:9,dmg:35,reach:111,lo:64,hi:142,hit:24,block:9,push:2.65,meter:9,level:"mid",cancel:"light",lowStance:true,span:59,step:6},
 c_lk:{pose:"c_lk",name:"蹲轻脚",s:6,a:4,r:10,dmg:37,reach:124,lo:6,hi:79,hit:19,block:9,push:2.2,meter:10,level:"low",cancel:"light",lowStance:true,span:71},
 c_hp:{pose:"c_hp",name:"蹲重拳",s:12,a:4,r:17,dmg:74,reach:116,lo:66,hi:231,hit:23,block:12,push:6,meter:15,level:"mid",cancel:"heavy",lowStance:true},
 c_hk:{pose:"c_hk",name:"扫腿",s:14,a:4,r:22,dmg:76,reach:174,lo:2,hi:71,hit:26,block:14,push:9.5,meter:15,level:"low",fall:true,lowStance:true},
 air_lp:{pose:"air_lp",name:"空中轻拳",s:5,a:7,r:8,dmg:42,reach:120,lo:-32,hi:148,hit:16,block:9,push:4,meter:10,level:"overhead",air:true},
 air_lk:{pose:"air_lk",name:"空中轻脚",s:6,a:7,r:9,dmg:48,reach:144,lo:-41,hi:125,hit:17,block:10,push:5,meter:11,level:"overhead",air:true},
 air_hp:{pose:"air_hp",name:"空中重拳",s:9,a:7,r:12,dmg:72,reach:135,lo:-43,hi:147,hit:22,block:11,push:6.7,meter:15,level:"overhead",air:true},
 air_hk:{pose:"air_hk",name:"空中重脚",s:10,a:8,r:12,dmg:84,reach:158,lo:-45,hi:139,hit:24,block:12,push:8,meter:16,level:"overhead",air:true},
 blow:{pose:"hk",name:"震退",s:19,a:4,r:24,dmg:103,reach:174,lo:56,hi:190,hit:27,block:16,push:15,meter:19,level:"mid",fall:true,step:17},
});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sign=x=>x>0?1:x<0?-1:0;
const isAir=f=>f.y>.01||f.vy>.01;
function actor(id,n){
  const kit=ROSTER[id]||ROSTER.claude;
  return {id:kit.id,kit,n,x:n===0?438:842,y:0,face:n===0?1:-1,vx:0,vy:0,gait:0,gaitDelta:0,gaitMode:null,
    hp:HP,trailing:HP,meter:0,wins:0,mode:"idle",modeAge:0,stun:0,blockstun:0,down:0,landing:0,
    strike:null,roll:null,invul:false,crouch:false,guard:"none",lastDir:5,dirs:[],usedCommand:-1,
    lastForward:-999,lastBack:-999,run:false,runAge:0,jumpAge:0,jumpCut:false,jumpType:null,jumpVX:0,
    queue:null,combo:0,comboDamage:0,comboFrom:null,comboT:0,jabSetClosed:false,airTouched:0,ko:false,
    stats:{hits:0,blocks:0,damage:0,whiffs:0,maxCombo:0,cancels:0,supers:0,targetRestarts:0,rollDodges:0,rolls:0,shortHops:0,fullJumps:0,dashes:0},
    bot:{think:0,horizontal:0,down:false,jump:false,pressure:0}};
}
function resetFighter(f,carry){
  return Object.assign(actor(f.id,f.n),{wins:f.wins,meter:carry?f.meter:0,stats:f.stats});
}
function create({p1="claude",p2="qwen",mode="cpu",difficulty="normal",seed=42,seconds=60,rounds=2,atlas={}}={}){
  return {fighters:[actor(p1,0),actor(p2,1)],logic:0,tick:0,atlas,trace:[null,null],round:1,maxClock:seconds*60,clock:seconds*60,
    phase:"ready",phaseLeft:START,hitstop:0,mode,difficulty,roundsToWin:clamp(rounds,1,3),result:null,
    projectiles:[],events:[],recent:[],serial:0,seed:seed>>>0,dummy:"stand",drillCastAt:0,superFlash:null};
}
function event(w,type,payload={}){
  const e={type,at:w.tick,...payload};w.events.push(e);w.recent.push(e);
  if(w.recent.length>120)w.recent.shift();if(w.events.length>100)w.events.shift();
}
const drain=w=>w.events.splice(0);
function rng(w){w.seed=(Math.imul(w.seed,1664525)+1013904223)>>>0;return w.seed/4294967296;}
function pose(f,name){if(f.mode!==name){f.mode=name;f.modeAge=0;}}
function spec(f,slot){
  let m=BASE[slot];
  if(!m&&(slot==="special"||slot==="super")){
    const hi=slot==="super", k=hi?f.kit.ult:f.kit.sig;
    m={pose:slot,name:hi?f.kit.super:f.kit.special,s:hi?15:12,a:hi?8:6,r:hi?27:18,
      dmg:hi?244:106,reach:hi?209:170,lo:hi?27:54,hi:hi?237:206,hit:hi?42:30,block:hi?21:15,
      push:hi?14:9,meter:hi?0:13,level:"mid",chip:hi?24:8,cancel:hi?null:"special",
      cost:hi?SUPER_COST:0,fall:hi,span:hi?135:93,pad:hi?17:12,...k};
    if(m.projectile){m.a=2;m.r=hi?27:24;m.orb=hi?{alt:108,rx:35,ry:28}:{alt:105,rx:24,ry:17};}
  }
  return m?{...m,id:slot,reach:Math.round(m.reach*f.kit.reach)}:null;
}
const profile=(w,f)=>w.atlas?.[f.id]?.manifest??w.atlas?.[f.id]??null;
const actionable=f=>!f.stun&&!f.blockstun&&!f.down&&!f.roll&&!f.landing;
function resetPractice(w,gap=174,refill=false){
  if(w.mode!=="practice"||w.phase!=="fight")return false;
  const [a,b]=w.fighters, sign=a.x<=b.x?1:-1, n=clamp(gap,GROUND_PUSH,440);
  const make=(f,x)=>({...resetFighter(f,true),x,meter:refill?200:f.meter});
  w.fighters=[make(a,640-sign*n/2),make(b,640+sign*n/2)];
  w.fighters[0].face=sign;w.fighters[1].face=-sign;
  w.hitstop=0;w.projectiles=[];w.trace=[null,null];w.superFlash=null;w.drillCastAt=w.logic+38;
  event(w,"resetPractice",{gap:n,refill});return true;
}
function refillPractice(w){
  if(w.mode!=="practice"||w.phase!=="fight")return false;
  w.fighters[0].meter=200;event(w,"refill",{p:0,meter:200});return true;
}
function rememberDirection(w,f,i){
  const h=sign(i.horizontal)*f.face,r=i.down?(h>0?3:h<0?1:2):(h>0?6:h<0?4:5);
  if(r!==f.lastDir){f.lastDir=r;f.dirs.push([r,w.logic]);}
  while(f.dirs.length&&w.logic-f.dirs[0][1]>40)f.dirs.shift();
}
function motionCount(w,f){
  let phase=0,bows=0;
  for(const [d,t] of f.dirs){
    if(t<=f.usedCommand||w.logic-t>31)continue;
    if(d===2)phase=1;
    else if(d===3&&phase>=1)phase=2;
    else if(d===6&&phase>=1){bows++;phase=0;}
    else if(d===4||d===1)phase=0;
  }
  return bows;
}
function route(w,f,input){
 const cmd=input.cmd;if(!cmd)return null;
 if(cmd==="roll"||cmd==="special"||cmd==="super"||cmd==="throw")return cmd;
 if(cmd==="blow")return isAir(f)?"air_hk":"blow";
 if(cmd==="lp"||cmd==="hp"){
   const n=motionCount(w,f);
   if(n){f.usedCommand=w.logic;return n>=2?"super":"special";}
 }
 if(isAir(f))return "air_"+cmd;
 return input.down?"c_"+cmd:cmd;
}
function trackInput(w,f,raw){
  const i=raw||NONE;
  rememberDirection(w,f,i);
  let slot=route(w,f,i), buffer=slot==="super"?SUPER_BUFFER:slot==="lp"?16:13;
  let link=false;
  if(slot==="lp"&&f.strike?.m.id==="jab3"){
    const a=f.strike,remaining=Math.max(0,a.m.s+a.m.a+a.m.r-a.t);
    if(a.contact==="hit"){link=true;buffer=remaining+4;}
    else if(remaining>JAB_RESTART_BUFFER)slot=null;
    else buffer=remaining+4;
  }
  if(slot==="super"&&f.meter<SUPER_COST){
    event(w,"noMeter",{p:f.n,meter:f.meter,cost:SUPER_COST});
    if(f.queue?.slot==="super")f.queue=null;
  }else if(slot&&(f.queue?.slot!=="super"||slot==="super")){
    f.queue={slot,link,until:w.logic+buffer};
  }else if(f.queue?.until<w.logic){
    if(f.queue.slot==="super")event(w,"superBusy",{p:f.n,why:isAir(f)?"air":f.stun||f.blockstun||f.down?"stun":"recovery"});
    f.queue=null;
  }
  return i;
}
function startStrike(w,f,m,cancel,linked=false){
  if(!m)return false;
  if(m.cost&&f.meter<m.cost){event(w,"noMeter",{p:f.n,meter:f.meter,cost:m.cost});return false;}
  const before=f.meter;
  if(m.cost){f.meter-=m.cost;f.stats.supers++;}
  if(m.id==="super"){
    w.hitstop=Math.max(w.hitstop,SUPER_FREEZE);
    w.superFlash={p:f.n,name:m.name,kind:m.kind,x:f.x,face:f.face,at:w.tick,freeze:SUPER_FREEZE,span:22,serial:w.serial+1,
      releaseAt:null,impactAt:null,missAt:null,blockAt:null,impX:null,impY:null};
    event(w,"super",{p:f.n,x:f.x,name:m.name,before,meter:f.meter,cost:m.cost,freeze:SUPER_FREEZE});
  }
  if(cancel){
    f.stats.cancels++;event(w,["jab2","jab3"].includes(m.id)?"chain":"cancel",{p:f.n,from:cancel,to:m.id,confirm:f.strike?.contact??null});
  }
  const jabRestart=m.id==="lp"&&!cancel&&f.jabSetClosed;
  if(jabRestart){
    f.jabSetClosed=false;
    f.combo=0;f.comboDamage=0;f.comboT=0;
    const defender=w.fighters[1-f.n];
    if(defender.comboFrom===f.n)defender.comboFrom=null;
    f.stats.targetRestarts++;event(w,"targetReset",{p:f.n,move:m.id,name:m.name,linked});
    // A new LP has the same startup, range and planted feet as an ordinary LP.
  }
  if(m.id==="jab3")f.jabSetClosed=true;
  const chain=cancel&&f.strike?f.strike.chain+1:0;
  f.strike={m,t:0,face:f.face,hit:false,contact:null,id:++w.serial,spawned:false,chain,lastMiss:null,jabRestart,linked,reopenAt:null};
  w.trace[f.n]={move:m.id,stage:"startup",why:null,gap:0,at:w.tick};
  f.crouch=!!m.lowStance;f.run=false;f.guard="none";pose(f,isAir(f)?"airAttack":"attack");
  event(w,"startup",{p:f.n,move:m.id,level:m.level,name:m.name,face:f.face});return true;
}
function comboFollow(f,b){
  const q=f.queue;
  if(!q)return null;
  const a=f.strike;
  if(q.slot==="lp"&&a?.contact==="hit"){
    const slot=a.m.id==="lp"?"jab2":a.m.id==="jab2"?"jab3":null,m=slot&&spec(f,slot);
    if(m&&b.comboFrom===f.n&&b.stun>m.s&&b.blockstun===0&&!isAir(f))return m;
  }
  return spec(f,q.slot);
}
function canCancel(a,m){
  if(a?.contact==="hit"&&((a.m.id==="lp"&&m?.id==="jab2")||(a.m.id==="jab2"&&m?.id==="jab3")))return true;
  if(!a?.contact||!m||a.t>a.m.s+a.m.a+11)return false;
  if(a.m.cancel==="special")return m.id==="super";
  if(a.m.cancel==="heavy")return m.id==="special"||m.id==="super";
  return a.m.cancel==="light"&&(m.id==="special"||m.id==="super"||(m.cancel==="light"&&m.id!==a.m.id&&a.chain<2));
}
function execQueue(w,f,enemy){
  const q=f.queue;if(!q)return false;
  if(q.slot==="roll"){
    f.queue=null;if(isAir(f))return false;
    f.roll={t:0,sign:f.face*(f.guard!=="none"?-1:1)};f.invul=false;f.crouch=false;f.guard="none";f.run=false;f.stats.rolls++;
    pose(f,"roll");event(w,"roll",{p:f.n,x:f.x});return true;
  }
  if(q.slot==="throw"){
    f.queue=null;if(isAir(f))return false;
    const m={id:"throw",pose:"hp",name:"近身投",s:8,a:2,r:22,dmg:107,reach:94,lo:10,hi:210,hit:30,block:0,push:12,meter:12,level:"throw",fall:true};
    return startStrike(w,f,m,null);
  }
  const m=spec(f,q.slot);if(q.slot==="super"&&isAir(f))return false;
  f.queue=null;
  if(!m||m.air&&!isAir(f)||!m.air&&isAir(f))return false;
  return startStrike(w,f,m,null);
}
function resetRound(w){
  w.round++;w.clock=w.maxClock;w.phase="ready";w.phaseLeft=START;w.hitstop=0;w.result=null;w.superFlash=null;w.projectiles.length=0;w.trace=[null,null];
  w.fighters=w.fighters.map(f=>resetFighter(f,true));event(w,"nextRound",{round:w.round});
}
function endRound(w,winner,why){
  if(winner!==null)w.fighters[winner].wins++;
  w.phase="roundEnd";w.phaseLeft=114;if(w.superFlash?.impactAt==null)w.superFlash=null;
  w.result={winner,why,done:winner!==null&&w.fighters[winner].wins>=w.roundsToWin,
   perfect:winner!==null&&w.fighters[winner].hp===HP};
  for(const f of w.fighters){f.queue=null;f.strike=null;f.roll=null;f.run=false;f.guard="none";f.ko=f.hp<=0;}
  event(w,"roundEnd",w.result);
}
function stepJump(w,f,i){
  if(!isAir(f))return;
  f.jumpAge++;
  if(f.jumpAge<=6&&!i.jump&&f.jumpType==="trial"){f.jumpType="hop";f.jumpCut=true;f.vy=Math.min(f.vy,6.1);f.stats.shortHops++;event(w,"hop",{p:f.n,x:f.x});}
  if(f.jumpAge===6&&i.jump&&f.jumpType==="trial"){f.jumpType="full";f.vy+=FULL_JUMP_BOOST;f.stats.fullJumps++;event(w,"fullJump",{p:f.n,x:f.x});}
  f.x+=f.jumpVX;
  f.y+=f.vy;f.vy-=.84;
  if(f.y<=0&&f.vy<0){
    f.y=0;f.vy=0;f.jumpVX=0;f.landing=Math.max(f.landing,f.strike?.m.air?6:3);
    f.jumpType=null;f.jumpAge=0;f.airTouched=0;
    if(f.strike?.m.air)f.strike=null;
    pose(f,"land");event(w,"land",{p:f.n,x:f.x});
  }
}
function tickFighter(w,f,b,i){
  f.modeAge++;
  f.x+=f.vx;f.vx*=.80;
  f.trailing=Math.max(f.hp,f.trailing-7.4);
  if(f.comboT>0)f.comboT--;else{f.combo=0;f.comboDamage=0;}
  if(!isAir(f)&&!f.roll&&!f.strike&&!f.stun&&!f.down&&!f.ko&&Math.abs(b.x-f.x)>12)f.face=f.x<=b.x?1:-1;
  const h=sign(i.horizontal)*f.face;
  f.invul=false;f.crouch=!!i.down;f.guard=h<0?(i.down?"low":"stand"):"none";
  stepJump(w,f,i);
  if(f.ko||f.down>0){
    f.down=Math.max(0,f.down-1);f.guard="none";f.crouch=false;f.run=false;pose(f,"down");return;
  }
  if(f.stun>0||f.blockstun>0){
    f.stun=Math.max(0,f.stun-1);f.blockstun=Math.max(0,f.blockstun-1);f.run=false;
    pose(f,f.blockstun?(f.crouch?"guardLow":"guard"):"hit");if(!f.blockstun)f.guard="none";return;
  }else if(f.comboFrom!==null){f.comboFrom=null;}
  if(f.landing>0){f.landing--;f.guard="none";pose(f,f.landing?"land":"idle");return;}
  if(f.roll){
    const r=f.roll;r.t++;
    f.guard="none";f.crouch=false;f.invul=r.t>=2&&r.t<=17;
    f.x+=r.sign*(r.t<6?9:r.t<17?11:r.t<29?4:0);
    if(r.t>=29){f.roll=null;f.invul=false;pose(f,"idle");}
    return;
  }
  if(f.strike){
    const a=f.strike,m=a.m;
    f.guard="none";f.crouch=!!m.lowStance;
    if(a.m.id==="jab3"&&f.queue?.slot==="lp"&&f.queue.link&&a.reopenAt!==null&&w.logic>=a.reopenAt){
      const age=a.t;
      f.queue=null;
      event(w,"targetLink",{p:f.n,from:"jab3",to:"lp",age,readiedBefore:a.reopenAt,opponentStun:b.stun,remaining:Math.max(0,m.s+m.a+m.r-age)});
      startStrike(w,f,spec(f,"lp"),null,true);return;
    }
    const next=comboFollow(f,b);
    if(next&&canCancel(a,next)&&!(next.cost&&f.meter<next.cost)){
      const old=m.id;f.queue=null;startStrike(w,f,next,old);return;
    }
    a.t++;
    if(m.step&&a.t>=m.s-5&&a.t<=m.s+1)f.x+=a.face*m.step/7;
    if(m.id==="super"&&a.t===m.s-7&&w.superFlash?.serial===a.id){
      w.superFlash.releaseAt=w.tick;w.superFlash.x=f.x;
      event(w,"superRelease",{p:f.n,move:m.id,x:f.x,y:f.y,face:a.face,framesToContact:7});
    }
    if(a.t===m.s){
      if(m.id==="super"&&w.superFlash?.serial===a.id)w.superFlash.activeAt=w.tick;
      event(w,"swing",{p:f.n,x:f.x,y:f.y,height:m.level,move:m.id,face:a.face});
      if(m.projectile){
        const imp={owner:f.n,id:a.id,m,x:f.x+a.face*50,face:a.face,y:f.y,t:0};
        w.projectiles.push(imp);a.spawned=true;event(w,"projectile",{p:f.n,x:imp.x,y:imp.y+m.orb.alt,move:m.id,face:a.face});
      }
    }
    if(a.t===m.s+m.a&&!a.hit&&!a.spawned){
      const why=a.lastMiss?.why||"distance",gap=a.lastMiss?.gap??0;
      f.stats.whiffs++;w.trace[f.n]={move:m.id,stage:"miss",why,gap,at:w.tick};
      if(m.id==="super"&&w.superFlash?.serial===a.id)w.superFlash.missAt=w.tick;
      event(w,"whiff",{p:f.n,move:m.id,why,gap,source:a.lastMiss?.source??null,name:m.name});
    }
    if(a.t>=m.s+m.a+m.r){f.strike=null;pose(f,isAir(f)?"jump":"idle");}
    return;
  }
  if(execQueue(w,f,b))return;
  if(!isAir(f)&&i.jumpTap){
    f.vy=13.55;f.y=.12;f.jumpAge=0;f.jumpType="trial";f.jumpCut=false;f.jumpVX=i.horizontal*(f.run?9.9:6.05);
    f.guard="none";f.crouch=false;f.run=false;pose(f,"jump");event(w,"jump",{p:f.n,x:f.x});return;
  }
  if(isAir(f)){f.guard="none";f.crouch=false;pose(f,"jump");return;}
  if(i.dirTap){
    if(sign(i.dirTap)*f.face>0){
      if(w.logic-f.lastForward<=15){f.run=true;f.runAge=0;f.stats.dashes++;event(w,"dash",{p:f.n,x:f.x,face:f.face});}
      f.lastForward=w.logic;
    }else{
      if(w.logic-f.lastBack<=12){f.x-=f.face*22;f.vx=-f.face*8;event(w,"backstep",{p:f.n,x:f.x,face:f.face});}
      f.lastBack=w.logic;
    }
  }
  if(f.run){f.runAge++;if(h<=0||f.crouch)f.run=false;}
  if(i.down){pose(f,i.horizontal&&h<0?"guardLow":"crouch");return;}
  if(h<0&&b.strike&&Math.abs(b.x-f.x)<=G.reachEnvelope(b,b.strike.m,profile(w,b))+35&&b.strike.t<b.strike.m.s+b.strike.m.a+3){pose(f,"guard");return;}
  if(i.horizontal){
    f.x+=i.horizontal*(f.run?f.kit.speed*1.89:h<0?f.kit.speed*.735:f.kit.speed);
    pose(f,f.run?"dash":h<0?"walkBack":"walk");
  }else pose(f,"idle");
}
function separate(w){
  const [a,b]=w.fighters;
  const l=a.x<=b.x?a:b,r=l===a?b:a;
  if(!a.roll&&!b.roll&&Math.abs(a.y-b.y)<100&&r.x-l.x<GROUND_PUSH){
    // Illustrations are taller and wider than the hurtbox: reserve a readable
    // torso lane even when one fighter is pinned against the screen edge.
    const center=clamp((r.x+l.x)*.5,LEFT+GROUND_PUSH*.5,RIGHT-GROUND_PUSH*.5);
    l.x=center-GROUND_PUSH*.5;r.x=center+GROUND_PUSH*.5;
  }
  a.x=clamp(a.x,LEFT,RIGHT);b.x=clamp(b.x,LEFT,RIGHT);
}
function contact(w,f,t,m,cx,cz,face,projectile=false){
  let box=G.attackHit(f,profile(w,f),m,projectile?{x:cx,y:cz,face,hypothetical:true}:{face});
  const hurt=G.playerHurt(t,profile(w,t)), outcome=G.explain(box,hurt,face);
  const trace={move:m.id,stage:"active",why:outcome.why,gap:outcome.gap,at:w.tick,source:box?.source,reach:box?.reach};
  if(!projectile)w.trace[f.n]=trace;
  if(outcome.why)return {skipReason:trace};
  if(t.invul&&m.level!=="throw")return {skip:true,f,t,m};
  if(m.level==="throw"&&(isAir(t)||t.stun||t.blockstun))return {skipReason:{...trace,why:"air"}};
  const correctFace=projectile?t.face===-face:(Math.abs(f.x-t.x)<12||sign(f.x-t.x)===t.face);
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
function applyHit(w,h){
  const {f,t,m,guard,counter}=h;
  const direction=h.projectile?h.box.side:(sign(t.x-f.x)||f.face);
  const point={p:f.n,target:t.n,x:h.point.x,y:h.point.y,move:m.id,level:m.level,projectile:!!h.projectile,
    name:m.name,face:direction,counter};
  if(f.strike?.m.id===m.id)f.strike.contact=guard?"block":"hit";
  if(guard){
    if(m.id==="super"&&w.superFlash?.p===f.n){
      const z=w.superFlash;z.blockAt=w.tick;z.impX=h.point.x;z.impY=h.point.y;
    }
    f.combo=0;f.comboDamage=0;t.comboFrom=null;
    w.trace[f.n]={move:m.id,stage:"block",why:"guard",gap:0,at:w.tick,source:h.box.source};
    if(m.chip)t.hp=Math.max(1,t.hp-m.chip);
    t.blockstun=m.block;t.crouch=t.guard==="low";t.vx=direction*m.push*.6;
    f.meter=clamp(f.meter+Math.ceil(m.meter*.36),0,METER_MAX);t.stats.blocks++;
    w.hitstop=Math.max(w.hitstop,m.dmg>180?9:4);pose(t,t.crouch?"guardLow":"guard");event(w,"block",{...point,damage:m.chip||0});return;
  }
  const freshSet=m.id==="lp"&&!h.projectile&&f.strike?.m.id===m.id&&!!f.strike.jabRestart;
  const crossed=!freshSet&&t.comboFrom===f.n&&!actionable(t)&&t.blockstun===0;
  f.combo=crossed?f.combo+1:1;f.comboT=88;t.comboFrom=f.n;
  if(m.id==="jab3"&&f.strike?.m.id==="jab3")f.strike.reopenAt=w.logic+m.hit+(counter?5:0)+1;
  if(m.id==="super"&&w.superFlash?.p===f.n){
    const z=w.superFlash;z.impactAt=w.tick;z.impX=h.point.x;z.impY=h.point.y;
  }
  const damage=Math.round(m.dmg*Math.max(.36,1-(f.combo-1)*.17)*(counter?1.14:1));
  f.comboDamage=crossed?f.comboDamage+damage:damage;f.stats.maxCombo=Math.max(f.stats.maxCombo,f.combo);
  w.trace[f.n]={move:m.id,stage:"hit",why:null,gap:0,at:w.tick,source:h.box.source};
  if(t.strike?.m.id==="super"&&w.superFlash?.serial===t.strike.id&&w.superFlash.activeAt==null)w.superFlash.missAt=w.tick;
  t.hp=Math.max(0,t.hp-damage);t.stun=m.hit+(counter?5:0);t.blockstun=0;t.guard="none";t.run=false;t.strike=null;t.roll=null;
  t.vx=direction*m.push*(isAir(t)?.78:1);
  if(isAir(t)){t.jumpVX*=.52;t.airTouched++;t.vy=Math.max(-4,t.vy*.55+(t.airTouched<3?2.25:0));}
  if(m.fall&&!isAir(t)){t.down=Math.max(22,Math.ceil(m.hit*1.03));pose(t,"down");}
  else pose(t,"hit");
  f.meter=clamp(f.meter+m.meter,0,METER_MAX);t.meter=clamp(t.meter+Math.ceil(damage/19),0,METER_MAX);
  f.stats.hits++;f.stats.damage+=damage;
  w.hitstop=Math.max(w.hitstop,m.id==="super"?14:m.dmg>180?12:m.dmg>68?8:5);
  event(w,counter?"counter":"hit",{...point,damage,combo:f.combo,comboDamage:f.comboDamage,meter:f.meter,freshSet});
}
function stepProjectiles(w){
  for(const p of w.projectiles){
    if(p.done)continue;
    p.x+=p.face*p.m.projectile;p.t++;
    if(p.x<LEFT-92||p.x>RIGHT+92||p.t>160){
      if(p.m.id==="super"&&w.superFlash?.serial===p.id&&w.superFlash.impactAt===null)w.superFlash.missAt=w.tick;
      p.done=true;continue;
    }
    for(const o of w.projectiles)if(o.owner!==p.owner&&!o.done&&
      Math.abs(o.x-p.x)<=(p.m.orb.rx+o.m.orb.rx)*.72&&
      Math.abs(o.y+o.m.orb.alt-p.y-p.m.orb.alt)<=p.m.orb.ry+o.m.orb.ry){
      if(w.superFlash?.serial===o.id||w.superFlash?.serial===p.id)w.superFlash.missAt=w.tick;
      o.done=true;p.done=true;event(w,"clash",{x:(p.x+o.x)/2,y:p.y+p.m.orb.alt});
    }
    if(p.done)continue;
    const f=w.fighters[p.owner],t=w.fighters[1-p.owner],h=contact(w,f,t,p.m,p.x,p.y,p.face,true);
    if(h?.skip&&!p.dodgeLogged){
      p.dodgeLogged=true;t.stats.rollDodges++;event(w,"dodge",{p:t.n,x:t.x,projectile:true});
    }
    if(h&&!h.skip&&!h.skipReason){applyHit(w,h);p.done=true;}
  }
  w.projectiles=w.projectiles.filter(x=>!x.done);
}
function tick(w,ins=[NONE,NONE]){
  w.tick++;
  if(w.phase==="ready"){
    if(--w.phaseLeft<=0){w.phase="fight";event(w,"fight",{round:w.round});}
    return;
  }
  if(w.phase==="roundEnd"){
    for(const f of w.fighters){f.modeAge++;if(f.ko){f.y=Math.max(0,f.y-12);pose(f,"down");}else if(w.result.winner===f.n&&w.phaseLeft<52)pose(f,"victory");}
    if(--w.phaseLeft<=0){if(w.result.done){w.phase="complete";event(w,"matchEnd",w.result);}else resetRound(w);}
    return;
  }
  if(w.phase!=="fight")return;
  if(w.superFlash&&w.tick-w.superFlash.at>240)w.superFlash=null;
  const [a,b]=w.fighters, i=trackInput(w,a,ins[0]),j=trackInput(w,b,ins[1]);
  if(w.hitstop>0){w.hitstop--;return;}
  w.logic++;if(w.mode!=="practice")w.clock--;
  const starts=[a.x,b.x];
  tickFighter(w,a,b,i);tickFighter(w,b,a,j);separate(w);
  for(const p of w.fighters){
    const next=["walk","walkBack","dash"].includes(p.mode)?p.mode:null;
    if(next!==p.gaitMode)p.gait=0;
    p.gaitMode=next;p.gaitDelta=next?Math.min(13,Math.abs(p.x-starts[p.n])):0;
    p.gait+=p.gaitDelta;
  }
  const A=createHit(w,a,b),B=createHit(w,b,a);
  if(A)applyHit(w,A);if(B)applyHit(w,B);stepProjectiles(w);
  if(w.mode==="practice"){
    for(const f of w.fighters)if(f.hp<=0)f.hp=f.trailing=HP;
  }else if(a.hp<=0||b.hp<=0)endRound(w,a.hp===b.hp?null:a.hp>b.hp?0:1,"ko");
  else if(w.clock<=0)endRound(w,a.hp===b.hp?null:a.hp>b.hp?0:1,"time");
}
function ai(w){
  const [a,f]=w.fighters,d=Math.abs(a.x-f.x),toward=f.x<a.x?1:-1;
  if(w.mode==="practice"){
    if(w.dummy==="guard")return {...NONE,horizontal:-toward};
    if(w.dummy==="crouch")return {...NONE,down:true,horizontal:-toward};
    if(w.dummy==="fireball"){
      if(f.kit.sig.projectile&&w.phase==="fight"&&!w.hitstop&&w.logic>=w.drillCastAt&&!f.strike&&actionable(f)){
        w.drillCastAt=w.logic+103;return {...NONE,cmd:"special"};
      }
      return NONE;
    }
    if(w.dummy!=="cpu")return NONE;
  }
  const b=f.bot;
  if(w.phase!=="fight"||w.hitstop)return {...NONE,horizontal:b.horizontal,down:b.down,jump:b.jump};
  if(--b.think>0)return {...NONE,horizontal:b.horizontal,down:b.down,jump:b.jump};
  const skill=w.difficulty==="easy"?0:w.difficulty==="hard"?2:1;
  b.think=11-skill*3+Math.floor(rng(w)*10);b.horizontal=0;b.down=false;b.jump=false;
  if(f.stun||f.blockstun||f.strike||f.roll||f.down||isAir(f))return NONE;
  if(a.strike&&a.strike.t>=9-skill*2&&d<181&&rng(w)<.29+skill*.15){
    b.horizontal=-toward;b.down=a.strike.m.level==="low";return {...NONE,horizontal:b.horizontal,down:b.down};
  }
  if(d>164){
    if(f.meter>=100&&d<320&&skill&&rng(w)<.15)return {...NONE,cmd:"super"};
    if(f.kit.sig.projectile&&d>208&&d<495&&rng(w)<.16)return {...NONE,cmd:"special"};
    b.horizontal=toward;
    if(d<315&&d>220&&rng(w)<.16){b.jump=rng(w)<.35;b.think=8;return {...NONE,horizontal:b.horizontal,jump:b.jump,jumpTap:true};}
    return {...NONE,horizontal:b.horizontal};
  }
  const r=rng(w);
  if(r<.66+skill*.085){
    const k=rng(w);
    return {...NONE,down:k<.19,cmd:k<.19?"lk":k<.37?"lp":k<.56?"hp":k<.83?"hk":"special"};
  }
  b.horizontal=rng(w)<.57?-toward:0;b.down=b.horizontal!==0&&rng(w)<.39;
  return {...NONE,horizontal:b.horizontal,down:b.down};
}
function diagnostics(w){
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
 return {tick:w.tick,logic:w.logic,screen:w.phase,round:w.round,clock:w.clock,hitstop:w.hitstop,superFlash:w.superFlash?{...w.superFlash,t:w.tick-w.superFlash.at}:null,mode:w.mode,result:w.result,dummy:w.dummy,
  fighters:w.fighters.map(f=>({id:f.id,x:f.x,y:f.y,hp:f.hp,meter:f.meter,wins:f.wins,mode:f.mode,face:f.face,
   move:f.strike?.m.id||null,guard:f.guard,jump:f.jumpType,stats:{...f.stats},combo:f.combo,comboDamage:f.comboDamage,
   strikeFrame:f.strike?.t??null,linked:!!f.strike?.linked,remaining:f.strike?Math.max(0,f.strike.m.s+f.strike.m.a+f.strike.m.r-f.strike.t):null})),
  traces:w.trace,projectiles:w.projectiles.length,shots:w.projectiles.map(p=>({owner:p.owner,move:p.m.id,x:p.x,face:p.face,...G.projectileHit(p.m,p.x,p.y,p.face)})),recent:w.recent.slice(-45)};
}
return {WIDTH,HEIGHT,FLOOR,LEFT,RIGHT,GROUND_PUSH,HP,METER_MAX,SUPER_COST,SUPER_FREEZE,JAB_RESTART_BUFFER,ROSTER,create,tick,ai,drain,spec,snapshot,NONE,diagnostics,recipes,resetPractice,refillPractice};
});
