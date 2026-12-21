(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;else root.ArcadeFrames=api;
})(globalThis,function(){
"use strict";
const WORLD_HEIGHT=282;
const finite=a=>Array.isArray(a)&&a.every(Number.isFinite);
const loopModes=new Set(["idle","walk","walkBack","dash","crouch","guard","guardLow"]);
const compiled=new WeakMap;
const notGround=f=>f.y>.01||f.vy>.01;

function clip(profile,k){
 const raw=profile.animations?.[k]??profile.clips?.[k];if(!raw)return null;
 if(!compiled.has(profile))compiled.set(profile,new Map());
 const map=compiled.get(profile);
 if(map.has(k))return map.get(k);
 const seq=Array.isArray(raw)?raw:(raw.frames??raw.sequence??[]);
 const frames=seq.map(d=>{
   if(d===undefined||d===null)return null;
   const name=typeof d==="string"?d:Array.isArray(d)?d[0]:(d.sprite??d.frame??d.name??d.key);
   const r=profile.sprites?.[name];
   if(!r||!finite(r.rect)||r.rect.length!==4||!finite(r.origin)||r.origin.length!==2)return null;
   return {r:r.rect,o:r.origin,name,anchors:r.anchors??{},ticks:Math.max(1,Number((Array.isArray(d)?d[1]:d.ticks)??r.ticks??6)||6)};
 }).filter(Boolean);
 const times=frames.map((f,i)=>finite(f.anchors?.hit)?i:-1).filter(i=>i>=0);
 const out=frames.length?{key:k,frames,length:frames.reduce((n,f)=>n+f.ticks,0),contactAuthored:times.length>0,times}:null;
 map.set(k,out);return out;
}
function first(profile,keys){
 if(!profile)return null;
 for(const k of keys){const p=clip(profile,k);if(p)return p;}
 return null;
}
function sample(seq,t,loop){
 const length=seq.length;let d=loop?((Math.floor(t)%length)+length)%length:Math.max(0,Math.min(length-1,Math.floor(t)));
 for(const f of seq.frames){
   d-=f.ticks;if(d<0)return f;
 }
 return seq.frames.at(-1);
}
function duringStrike(seq,m,t){
  if(!seq.contactAuthored)return sample(seq,Math.max(0,t-(m.s-3)),false);
  const start=seq.times[0],end=seq.times.at(-1);
  if(t<m.s)return sample(
    {frames:start?seq.frames.slice(0,start):[seq.frames[start]],
      length:start?seq.frames.slice(0,start).reduce((n,d)=>n+d.ticks,0):seq.frames[start].ticks},
    Math.max(0,t-(m.s-3)),false);
  // Authored contact keyframes, not the duration of the anticipatory drawing,
  // define which art is seen across the real active window.
  if(t<m.s+m.a){
    const i=Math.min(seq.times.length-1,Math.floor((t-m.s)*seq.times.length/m.a));
    return seq.frames[seq.times[i]];
  }
  const rest=seq.frames.slice(end+1);
  return rest.length?sample({frames:rest,length:rest.reduce((n,d)=>n+d.ticks,0)},t-(m.s+m.a),false):seq.frames[end];
}
const crouchNames=m=>[m.id,"crouch_"+m.id.slice(2)];
const attackNames=m=>m.lowStance?crouchNames(m):m.id==="super"?["super","special"]:m.id==="throw"?["throw","hp"]:m.air?[m.pose,"air_attack","jump"]:[m.pose,m.id];
function visual(f,profile,menu=false,visualTick=0){
 if(!profile)return null;
 const a=f.strike;let age=menu?visualTick:f.modeAge, keys=[f.mode,"idle"],coil=1,cel=null;
 if(menu)keys=["idle"];
 else if(a){
   const {m,t}=a;
   const names=attackNames(m);
   const target=m.id==="jab2"||m.id==="jab3";let plantAge=null;
   if(m.id==="super"&&t<m.s){
     const custom=first(profile,names);
     if(t<m.s*.28){keys=["crouch","walk","walkForward","idle"];plantAge=0;}
     else if(custom?.frames.length>1&&custom.times[0]>0)keys=names;
     else{keys=["walk","walkForward","crouch","idle"];plantAge=(first(profile,keys)?.frames[0]?.ticks??0);}
   }else if(m.id==="super"&&t>=m.s+m.a){
     const custom=first(profile,names);
     if(custom?.frames.length>1&&custom.times.at(-1)<custom.frames.length-1&&t<m.s+m.a+12)keys=names;
     else{keys=t<m.s+m.a+10?["land","walk","walkForward","idle"]:["idle"];plantAge=0;}
   }else if((target||m.id==="lp"&&a.linked)&&t<m.s){
     keys=names;
     const actual=first(profile,names),contact=actual?.times[0]??0;
     const prep=contact>0?actual.frames.slice(0,contact).find(f=>!/^idle|^guard|^walk|^land|^crouch/i.test(f.name)):null;
     if(prep)cel=prep;
     else if(actual?.frames[contact]){
       // Some legacy atlases have only one real punch cel. Wind that same attack around its planted
       // foot, rather than manufacturing a separate walk, guard, land or fake impact pose.
       cel=actual.frames[contact];coil=.87+.13*Math.min(1,t/m.s);
     }
   }else if(target&&t>=m.s+m.a){
     keys=names;
     const actual=first(profile,names),contact=actual?.times.at(-1)??0,settle=t-(m.s+m.a);
     const ret=actual?.frames.slice(contact+1).find(f=>!/^idle|^guard|^walk|^land/i.test(f.name));
     if(ret)cel=ret;
     else if(m.id==="jab3"&&f.queue?.slot==="lp"&&f.queue.link)cel=actual?.frames[contact]??null;
     else if(settle<4)cel=actual?.frames[contact]??null;
     else{keys=["idle"];plantAge=0;}
   }else if(t<m.s-3||t>m.s+m.a+Math.max(3,Math.floor(m.r*.68))){
     keys=m.air?["jump","idle"]:m.lowStance?["crouch","idle"]:["idle"];
   }else keys=[...names,m.air?"jump":m.lowStance?"crouch":"idle"];
   age=plantAge??Math.max(0,t-(m.s-3));
 }else if(f.roll){keys=["roll"];age=f.roll.t;}
 else if(f.mode==="walkBack")keys=["walkBack","walk_back","walk","walkForward"];
 else if(f.mode==="walk")keys=["walk","walkForward"];
 else if(f.mode==="dash")keys=["dash","run","walk","walkForward"];
 else if(f.mode==="guardLow")keys=["guardLow","c_guard","guard_low","crouch_guard","crouch","guard"];
 else if(f.mode==="jump"&&f.jumpType==="hop")keys=["hop","jump","idle"];
 else if(f.mode==="land")keys=["land","crouch","jump","idle"];
 else if(f.mode==="down")keys=["down","knockdown"];
 else if(f.mode==="victory")keys=["victory","win"];
 const chosen=first(profile,keys)||first(profile,["idle"]);
 if(!chosen)return null;
 const gait=!menu&&["walk","walkBack","dash"].includes(f.mode)&&/^(walk|walkBack|walkForward|dash|run)$/.test(chosen.key);
 let footShift=0;
 if(gait){
   const backward=f.mode==="walkBack", span=f.mode==="dash"?Math.max(166,f.kit.speed*36):Math.max(110,f.kit.speed*(backward?25.6:36));
   const distance=f.gait??0, progress=(distance%span)/span;
   age=progress*chosen.length;
   if(backward&&chosen.key==="walk")age=-age;
   // Non-collision rendering only: during contact, a small continuous resistance keeps the
   // planted shoe closer to the floor position instead of skating at full torso speed.
   const mid=(progress*2)%1;
   if(f.gaitDelta>.08)footShift=-(backward?-1:1)*f.face*Math.sin(2*Math.PI*mid)*4.6;
 }
 const useAttack=a&&attackNames(a.m).includes(chosen.key);
 return {key:chosen.key,cell:cel??(useAttack?duringStrike(chosen,a.m,a.t):sample(chosen,age,menu||loopModes.has(f.mode))),seq:chosen,coil,footShift};
}
const standOf=p=>Number(p?.standHeight??p?.stand??456)||456;
const worldScale=p=>WORLD_HEIGHT/standOf(p);
const reaction=f=>f.mode==="hit"?-f.face*Math.max(0,11-f.modeAge*.90):0;
function point(f,p,cell,xy,face=f.face){
 const s=worldScale(p);
 return {x:f.x+reaction(f)+(xy[0]-cell.o[0])*s*face,y:f.y+(cell.o[1]-xy[1])*s};
}
function bounds(ax,ay,bx,by){
 return {l:Math.min(ax,bx),r:Math.max(ax,bx),b:Math.min(ay,by),t:Math.max(ay,by)};
}
const round1=x=>Math.round(x*10)/10;
function playerHurt(f,p){
 if(f.down&&!notGround(f))return [];
 const v=visual(f,p),cell=v?.cell,override=cell?.anchors?.hurt;
 const narrow=f.kit?.bodyWidth??1,shift=f.kit?.bodyOffset??6;
 const center=f.x+reaction(f)+shift*f.face;
 const crouch=f.crouch||f.mode==="guardLow"||f.mode==="crouch";
 const raw=[];
 if(cell&&finite(override)&&override.length===4){
   const l=point(f,p,cell,override.slice(0,2)),r=point(f,p,cell,override.slice(2));
   raw.push({...bounds(l.x,l.y,r.x,r.y),zone:"body",source:"art"});
 }else{
   // These deliberately cover the body, not the full silhouette of hair, props or skirt.
   const bodyWidth=(crouch?35:32)*narrow;
   raw.push({...bounds(center-bodyWidth,f.y+(crouch?32:70),center+bodyWidth,f.y+(crouch?143:248)),zone:"body",source:"skeleton"});
 }
 const leg=(crouch?31:26)*narrow;
 raw.push({...bounds(center-f.face*4-leg,f.y+8,center-f.face*4+leg,f.y+(crouch?49:112)),zone:"legs",source:"skeleton"});
 return raw;
}
function hitClip(f,p,m){
 const v=first(p,attackNames(m));
 if(!v)return null;
 const t=f.strike?.t??m.s;return {c:duringStrike(v,m,t),v};
}
function reachEnvelope(f,m,p){
 const clip_=first(p,attackNames(m));
 if(!clip_)return m.reach;
 const s=worldScale(p);
 const anchors=clip_.frames.filter(c=>finite(c.anchors.hit));
 if(!anchors.length)return m.reach;
 return Math.max(...anchors.map(c=>Math.max(0,(c.anchors.hit[0]-c.o[0])*s)+(m.pad??10)));
}
function projectileHit(m,x,y,dir){
 const {alt,rx,ry}=m.orb,cy=y+alt;
 return {...bounds(x-rx,cy-ry,x+rx,cy+ry),tip:{x:x+dir*rx,y:cy},origin:x,source:"orb",side:dir,reach:rx,cx:x,cy,rx,ry,ellipse:true};
}
function attackHit(f,p,m,{hypothetical=false,x,y,face}={}){
 const dir=face??f.strike?.face??f.face;
 if(m.orb)return projectileHit(m,x??f.x,y??f.y,dir);
 const a=hitClip(f,p,m);
 let tip,shape,source="reviewed";
 // Authored hit anchors are present ONLY on actual contact cells. We do not
 // make the recover/prep silhouette hit if it happens inside a longer window.
 if(a?.v.contactAuthored&&!hypothetical&&!finite(a.c.anchors.hit))return null;
 if(a&&finite(a.c.anchors.hit)&&!hypothetical&&!m.projectile&&m.level!=="throw"){
   const anchor=a.c.anchors.hit;
   tip=point(f,p,a.c,anchor,dir);source="art";
   const reach=Math.max(12,(tip.x-f.x)*dir);
   // A punch/kick travels along a band from the limb to the tip. Nothing
   // connects behind the actor or beyond the small contact tolerance.
   const from=Math.max(m.lowStance?13:18,Math.min(reach-(m.span??68),m.lowStance?44:54));
   const width=m.pad??10;
   const yPad=m.yPad??(m.pose.includes("lk")||m.pose.includes("hk")?18:15);
   const low=Math.max(f.y+m.lo-.02,tip.y-yPad);
   const high=Math.min(f.y+m.hi+.02,tip.y+yPad);
   // More accurate sprite-anchored vertical locations supersede intentionally
   // broad fallback arcs, but the gameplay level dictates crouch/air guards.
   shape=bounds(f.x+dir*from, high>=low?low:tip.y-yPad,
    tip.x+dir*width,high>=low?high:tip.y+yPad);
 }else{
   const cx=x??f.x,cy=y??f.y;
   const ybar=cy+(m.logicalY??(m.level==="low"?41:m.pose==="lp"?181:132));
   tip={x:cx+(m.projectile?22:m.reach)*dir,y:ybar};
   shape=m.projectile?bounds(cx-25,cy+m.lo,cx+25,cy+m.hi):bounds(cx+dir*11,cy+m.lo,cx+m.reach*dir,cy+m.hi);
 }
 return {...shape,tip,origin:(x??f.x),source,side:dir,reach:round1(Math.max(Math.abs(shape.l-(x??f.x)),Math.abs(shape.r-(x??f.x))))};
}
function overlap(a,b){
 if(a.ellipse&&!b.ellipse){
   const x=Math.min(b.r,Math.max(b.l,a.cx)),y=Math.min(b.t,Math.max(b.b,a.cy));
   return ((x-a.cx)/a.rx)**2+((y-a.cy)/a.ry)**2<=1;
 }
 if(b.ellipse&&!a.ellipse)return overlap(b,a);
 return Math.min(a.r,b.r)>=Math.max(a.l,b.l)&&Math.min(a.t,b.t)>=Math.max(a.b,b.b);
}
function explain(a,boxes,face){
 if(!a)return {why:"no_active_frame",gap:0};
 if(!boxes.length)return {why:"down",gap:0};
 if(boxes.some(x=>overlap(a,x)))return {why:null,gap:0};
 const onHeight=boxes.filter(z=>a.t>=z.b&&a.b<=z.t);
 if(!onHeight.length)return {why:"height",gap:round1(Math.min(...boxes.map(z=>Math.max(a.b-z.t,z.b-a.t,0))))};
 const near=Math.min(...onHeight.map(z=>Math.max(z.l-a.r,a.l-z.r,0)));
 const why=onHeight.every(z=>face>0?z.r<a.origin-5:z.l>a.origin+5)?"facing":"distance";
 return {why,gap:round1(near)};
}
return {clip,first,sample,visual,worldScale,reaction,point,bounds,playerHurt,reachEnvelope,attackHit,projectileHit,overlap,explain};
});
