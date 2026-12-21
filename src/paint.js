(function(root){
"use strict";
const R=root.ArcadeRules, F=root.ArcadeFrames, FX=root.ArcadeSuperFX;
const unit=n=>Math.max(0,Math.min(1,n));
const C=Object.fromEntries(Object.entries(R.ROSTER).map(([id,k])=>[id,{warm:k.tint,dark:k.dark,white:id==="claude"?"#fff2b8":"#ecf5ff"}]));
const img=(src)=>new Promise((resolve,reject)=>{
 const p=new Image();p.onload=()=>resolve(p);p.onerror=()=>reject(Error("本地美术无法解码"));p.src=src;
});
const err=(msg)=>{throw Error(msg);};
const must="idle walk crouch jump lp lk hp hk c_lp c_lk c_hp c_hk guard hit roll down victory special".split(" ");
const variants={walk:["walkForward"],jump:["hop"],victory:["win"],c_lp:["crouch_lp"],c_lk:["crouch_lk"],c_hp:["crouch_hp"],c_hk:["crouch_hk"]};
class Painter{
  constructor(canvas,pack){
    this.canvas=canvas;this.ctx=canvas.getContext("2d",{alpha:false,desynchronized:true});
    this.pack=pack;this.stage=null;this.plate=null;this.shadow=null;this.ready=false;this.art={};this.points=[];this.cut=[];this.superBursts=[];this.shake=0;this.glow=0;
    this.reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;this.seq=0;this.drawCount=0;this.lastFrames={};
    this.lastSuper=null;this.lastCinema=null;this.after=[];this.applied={};
  }
  async load(){
    this.stage=await img(this.pack.stage);
    // Scale the static plate only once and preserve the original art in both states.
    this.plate=document.createElement("canvas");this.plate.width=R.WIDTH;this.plate.height=R.HEIGHT;
    const plate=this.plate.getContext("2d",{alpha:false});plate.imageSmoothingQuality="high";
    plate.drawImage(this.stage,0,0,R.WIDTH,R.HEIGHT);
    const fog=plate.createLinearGradient(0,90,0,R.FLOOR+30);
    fog.addColorStop(0,"rgba(15,20,40,.075)");fog.addColorStop(.68,"rgba(10,23,42,0)");fog.addColorStop(1,"rgba(21,29,45,.10)");
    plate.fillStyle=fog;plate.fillRect(0,0,R.WIDTH,R.HEIGHT);
    this.shadow=document.createElement("canvas");this.shadow.width=this.shadow.height=128;
    const shade=this.shadow.getContext("2d");
    const sw=shade.createRadialGradient(64,64,0,64,64,64);
    sw.addColorStop(0,"rgba(7,9,20,.69)");sw.addColorStop(.62,"rgba(7,9,20,.31)");sw.addColorStop(1,"rgba(7,9,20,0)");
    shade.fillStyle=sw;shade.fillRect(0,0,128,128);
    if(this.pack.diagnostic){this.ready=true;return;}
    await Promise.all(Object.keys(this.pack.fighters).map(async id=>{
      const bundle=this.pack.fighters[id];if(!bundle)err("角色素材未装入："+id);
      const manifest=bundle.manifest;const raw=manifest.sprites||manifest.frames||{};
      const sprites=Array.isArray(raw)?Object.fromEntries(raw.map((x,i)=>[x.id||x.name||i,x])):raw;
      let anim=manifest.animations||manifest.clips;
      if(!anim)anim=Object.fromEntries(Object.keys(sprites).map(n=>[n,[n]]));
      const p={image:await img(bundle.image),sprites,animations:anim,
        stand:Number(manifest.standHeight??manifest.referenceHeight??manifest.scaleAnchor??0),
        flow:{normal:0,roll:0},needed:0,cache:new Map()};
      const stand=F.first(p,["idle"]);if(!stand)err(id+" 没有站姿动画");
      if(!p.stand)p.stand=stand.frames[0].o[1];
      if(p.stand<40)err(id+" 的比例基准无效");
      for(const name of must){
        const frames=F.first(p,[name,...(variants[name]||[])]);
        if(!frames&&!this.pack.partial)err(id+" 未提供动作 "+name);
        if(!frames)continue;
        for(const fr of frames.frames){
          const [x,y,w,h]=fr.r;if(![x,y,w,h,...fr.o].every(Number.isFinite)||x<0||y<0||w<1||h<1||x+w>p.image.naturalWidth||y+h>p.image.naturalHeight)
            err(id+" 动作 "+name+" 像素区域越界");
          if(fr.o[1]<-19||fr.o[1]>h+48)err(id+" 动作 "+name+" 脚点超出合理范围");
        }
        p.needed++;
      }
      this.art[id]=p;
    }));
    this.ready=true;
  }
  pick(f,menu,visualTick){
    const a=this.art[f.id];if(!a)return null;
    const sample=F.visual(f,a,menu,visualTick);
    return sample?{...sample,a}:null;
  }
  portrait(id){
    const a=this.art[id],pick=a&&F.first(a,["idle"]);if(!pick)return "";
    const {r,o}=pick.frames[0], [x,y,w,h]=r;
    const p=document.createElement("canvas");p.width=78;p.height=60;
    const pc=p.getContext("2d");pc.imageSmoothingQuality="high";
    const trim=Math.ceil(a.stand*.45);
    const xPad=Math.max(0,Math.min(w-Math.ceil(trim*1.24),Math.round(o[0]-trim*.48)));
    const yPad=Math.round(Math.max(0,o[1]-a.stand));
    pc.drawImage(a.image,x+xPad,y+yPad,Math.min(w-xPad,Math.ceil(trim*1.24)),Math.min(h-yPad,trim),0,0,78,60);
    return p.toDataURL("image/png");
  }
  diagnosticFighter(f,c){
    const t=f.id==="claude"?"rgba(255,176,127,.85)":"rgba(145,189,255,.85)";
    c.fillStyle=t;
    c.fillRect(f.x-28,R.FLOOR-f.y-(f.crouch?143:227),56,f.crouch?143:227);
    c.fillStyle="#2b4058";c.font="16px system-ui";c.fillText(f.id,f.x-22,R.FLOOR-f.y-11);
    this.lastFrames[f.n]={key:f.mode,face:f.face,x:f.x,base:R.FLOOR-f.y,debug:true};
  }
  sprite(f,c,menu,now){
    if(this.pack.diagnostic){this.diagnosticFighter(f,c);return;}
    const step=this.pick(f,menu,Math.floor(now/16.667));
    if(!step)return;
    const {cell,a,key}=step,[x,y,w,h]=cell.r,[ox,oy]=cell.o;
    const reaction=F.reaction(f);
    const size=282/a.stand, sx=Math.round(f.x+reaction+(step.footShift??0)),sy=Math.round(R.FLOOR-f.y);
    const id=cell.r.join(",");
    let cached=a.cache.get(id);
    if(!cached){
      cached=document.createElement("canvas");cached.width=Math.ceil(w*size);cached.height=Math.ceil(h*size);
      const cache=cached.getContext("2d");cache.imageSmoothingEnabled=true;cache.imageSmoothingQuality="high";
      cache.drawImage(a.image,x,y,w,h,0,0,w*size,h*size);
      a.cache.set(id,cached);
    }
    c.save();c.translate(sx,sy);c.scale(f.face*(step.coil??1),1);
    c.drawImage(cached,Math.round(-ox*size),Math.round(-oy*size));
    c.restore();
    const scene=this.liveScene;
    if(scene?.p===f.n&&!this.reduce&&scene.phase==="release"&&!scene.projectile&&scene.progress<.61&&
        (this.after.length===0||this.after.at(-1).at+2<=scene.tick)){
      this.after.push({at:scene.tick,image:cached,x:sx,y:sy,ox:Math.round(-ox*size),oy:Math.round(-oy*size),face:f.face});
    }
    this.lastFrames[f.n]={key,face:f.face,x:sx,base:sy,footX:ox,footY:oy,drawW:w*size,drawH:h*size,source:[x,y,w,h]};
  }
  shadows(c,f){
    const y=R.FLOOR+5, x=f.x,r=53+f.y*.14;
    c.save();c.globalAlpha=f.y>18?.62:1;
    c.drawImage(this.shadow,x-r,y-r*.27,r*2,r*.54);c.restore();
  }
  event(e,world){
    if(!["swing","block","counter","hit","dash","land","roll","dodge","super","clash","projectile"].includes(e.type))return;
    const k=e.p===undefined?"qwen":world.fighters[e.p].id,ink=C[k];
    const type=e.type;let x=e.x??world.fighters[e.p]?.x??640,y=R.FLOOR-(e.y??0),face=e.face||1,n=0;
    if(type==="swing"){
      const r=world.fighters[e.p],attack=r.strike?.m;
      if(e.move==="super")return;
      const big=["special","super","hk","c_hk","air_hk","blow"].includes(e.move);
      this.cut.push({x:x+face*(attack?.level==="low"?82:71),y:y-(e.height==="low"?55:e.height==="overhead"?133:130),
        side:face,phase:0,total:big?.22:.147,time:big?.22:.147,type:e.move,color:ink.warm,big});
      return;
    }
    if(type==="super"&&!this.reduce)this.glow=.18;
    if((type==="hit"||type==="counter")&&e.move==="super"){
      if(!this.reduce)this.shake=Math.max(this.shake,8);return;
    }
    if(type==="hit"||type==="counter"){
      n=type==="counter"?25:18;this.shake=this.reduce?0:Math.max(this.shake,type==="counter"?6.0:4.1);
      this.cut.push({x,y,side:face,phase:0,total:.26,time:.26,type:"impact",color:ink.white,big:true});
    }else if(type==="block"){n=12;this.cut.push({x,y,side:face,total:.22,time:.22,type:"block",color:"#a5dcff",big:false});}
    else if(type==="clash")n=15;
    else if(type==="roll"||type==="dash"||type==="land"||type==="dodge"){n=7;y=R.FLOOR-5;}
    else if(type==="super")n=18;
    for(let j=0;j<n;j++){
      this.seq++;const b=((this.seq*53)%301)/301, v=69+((j*31)%85)*3;
      const ground=type==="dash"||type==="roll"||type==="land"||type==="dodge";
      const a=j/n*Math.PI*2+b,w=ground?6+b*12:4+b*11;
      this.points.push({x,y,dx:Math.cos(a)*v+face*44,dy:ground?-24-60*b:Math.sin(a)*v,w,
        color:ground?"#ad9b9a":type==="block"?"#b5ddff":j%4===0?ink.dark:ink.white,
        life:.13+b*(ground?.26:.34),max:.13+b*(ground?.26:.34),spin:a,ground});
    }
    if(this.points.length>120)this.points.splice(0,this.points.length-120);
    if(this.cut.length>20)this.cut.splice(0,this.cut.length-20);
  }
  fx(c,dt){
    this.points=this.points.filter(p=>{
      p.life-=dt;if(p.life<=0)return false;
      p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=dt*(p.ground?110:365);
      c.save();c.globalAlpha=Math.min(1,p.life/p.max)*.94;c.translate(p.x,p.y);c.rotate(p.spin);c.fillStyle=p.color;
      const w=p.w;
      c.beginPath();c.moveTo(-w*.8,0);c.lineTo(0,-w*.18);c.lineTo(w*.60,0);c.lineTo(0,w*.18);c.closePath();c.fill();
      c.restore();return true;
    });
    this.cut=this.cut.filter(a=>{
      a.time-=dt;if(a.time<=0)return false;
      const q=1-a.time/a.total;
      c.save();c.translate(a.x,a.y);c.scale(a.side,1);c.globalAlpha=Math.min(1,a.time/a.total)*.9;
      c.strokeStyle=a.color;c.fillStyle=a.color;
      if(a.type==="impact"){
        for(let i=0;i<7;i++){
          c.save();c.rotate(i*Math.PI*2/7+q*.48);
          const rr=15+q*63;
          c.beginPath();c.moveTo(rr,-3);c.lineTo(rr+21*(1-q),0);c.lineTo(rr,4);c.closePath();c.fill();c.restore();
        }
        c.lineWidth=3.9*(1-q)+.4;c.beginPath();c.ellipse(0,0,18+q*66,15+q*60,.17,0,Math.PI*2);c.stroke();
      }else if(a.type==="block"){
        c.lineWidth=4*(1-q)+.5;c.beginPath();c.ellipse(0,0,14+q*30,30+q*33,.19,-Math.PI*.53,Math.PI*.59);c.stroke();
      }else{
        const widen=a.big?119:59;
        c.lineWidth=(a.big?10:5)*(1-q)+.5;c.beginPath();
        c.ellipse(0,0,widen*(.71+q*.49),a.big?53:30,a.big?-.41:-.22,-1.03+q*.16,.66+q*.46);c.stroke();
        c.globalAlpha*=.44;c.lineWidth=2;c.beginPath();c.ellipse(0,0,widen*(.69+q*.56),a.big?65:36,-.38,-.94,.73);c.stroke();
      }
      c.restore();return true;
    });
  }
  projectiles(c,list,t,world){
    for(const p of list){
      const orb=F.projectileHit(p.m,p.x,p.y,p.face),cy=R.FLOOR-orb.cy,r=orb.rx,ry=orb.ry;
      const id=world.fighters[p.owner].id,palette=C[id],tint=palette.white;
      if(p.m.id==="super"&&FX){
        c.save();c.globalAlpha=.56;
        FX.draw(c,{id,phase:"release",progress:unit(p.t/80)*.8,x:p.x-p.face*8,y:cy,face:p.face,scale:.82,reduce:this.reduce,seed:p.id,travelling:true});
        c.restore();
      }
      c.save();c.translate(p.x,cy);c.scale(p.face,1);
      const trail=c.createLinearGradient(-r*2.8,0,r*1.15,0);
      trail.addColorStop(0,"rgba(236,181,115,0)");trail.addColorStop(.65,palette.warm+"4d");trail.addColorStop(1,palette.warm+"70");
      c.fillStyle=trail;
      c.beginPath();c.moveTo(-r*2.9,4);c.quadraticCurveTo(-r*.7,-ry*.66,r*.22,0);c.quadraticCurveTo(-r*.74,ry*.65,-r*2.9,4);c.fill();
      // The bright rim is the collision oval; only the fading wake is decorative.
      const core=c.createRadialGradient(r*.25,0,0,0,0,r);
      core.addColorStop(0,tint);core.addColorStop(.62,palette.warm+"d8");core.addColorStop(1,palette.dark+"f2");
      c.fillStyle=core;c.strokeStyle=tint;c.lineWidth=1.8;
      c.beginPath();c.ellipse(0,0,r,ry,0,0,Math.PI*2);c.fill();c.stroke();
      c.save();c.beginPath();c.ellipse(0,0,r-2,ry-2,0,0,Math.PI*2);c.clip();
      const pile=p.m.id==="super"?4:2;
      for(let j=0;j<pile;j++){
        c.save();c.translate(-j*r*.29,Math.sin(t*.008+j)*ry*.30);c.scale(1,ry/r);c.rotate(-.31+j*.13+Math.sin(t*.009+j)*.21);
        c.fillStyle=j%2?palette.warm:palette.white;c.strokeStyle=palette.dark;c.lineWidth=1.5;
        c.beginPath();
        if(p.m.kind==="paper"){c.moveTo(-r*.6,-r*.33);c.quadraticCurveTo(0,-r*.55,r*.46,-r*.29);c.lineTo(r*.51,r*.36);c.quadraticCurveTo(0,r*.26,-r*.52,r*.34);}
        else{c.moveTo(-r*.62,.04*r);c.quadraticCurveTo(-r*.24,-r*.75,r*.62,-r*.1);c.quadraticCurveTo(.10*r,.62*r,-r*.62,.04*r);}
        c.closePath();c.fill();c.stroke();
        c.restore();
      }
      c.restore();c.restore();
    }
  }
  superLight(c,w){
    const z=this.liveScene;
    if(!z)return;
    const f=w.fighters[z.p],fade=(z.phase==="anticipation"?.82:z.phase==="impact"?.53:.24)*(1-z.progress*.6);
    // Hide nothing dangerous: the local side of the arena remains visible.
    const g=c.createRadialGradient(f.x,R.FLOOR-139,96,f.x,R.FLOOR-139,584);
    g.addColorStop(0,"rgba(8,11,21,0)");g.addColorStop(.50,"rgba(8,11,21,"+(fade*.46)+")");g.addColorStop(1,"rgba(8,11,21,"+(fade*(this.reduce?.42:.82))+")");
    c.fillStyle=g;c.fillRect(-10,-10,R.WIDTH+20,R.HEIGHT+20);
    c.save();c.strokeStyle=C[f.id].warm;c.globalAlpha=fade*.66;c.lineWidth=2.25;
    for(let j=0;j<2;j++){c.beginPath();c.ellipse(f.x,R.FLOOR-4,64+j*20,13+j*4,0,0,Math.PI*2);c.stroke();}
    c.restore();
  }
  superCutin(c,w){
    this.lastSuper=null;
    const z=w.superFlash;if(!z)return;
    const n=w.tick-z.at;if(n>=z.span)return;
    const f=w.fighters[z.p],palette=C[f.id],side=z.p===0?1:-1;
    const alpha=n<z.freeze+3?1:Math.max(0,1-(n-z.freeze-3)/(z.span-z.freeze-3));
    const glide=this.reduce?0:side*(-84*Math.pow(1-Math.min(1,n/4),3)+45*Math.pow(Math.max(0,(n-z.freeze)/(z.span-z.freeze)),2));
    const width=828-39*unit(n/z.span),x=(R.WIDTH-width)/2+glide,y=146,W=width,H=171;
    c.save();c.globalAlpha=alpha*.42;c.fillStyle="#10182a";
    c.beginPath();c.moveTo(x-80,y+36);c.lineTo(x+W+109,y-15);c.lineTo(x+W+24,y+H+26);c.lineTo(x-108,y+H+59);c.closePath();c.fill();c.restore();
    const path=()=>{
      c.beginPath();c.moveTo(x+37,y);c.lineTo(x+W,y);c.lineTo(x+W-37,y+H);c.lineTo(x,y+H);c.closePath();
    };
    c.save();c.globalAlpha=alpha;path();c.clip();
    const shade=c.createLinearGradient(x,y,x+W,y+H);
    shade.addColorStop(0,"#172139");shade.addColorStop(.5,"#34293e");shade.addColorStop(1,palette.dark);
    c.fillStyle=shade;c.fillRect(x,y,W,H);
    c.globalAlpha=alpha*.18;c.strokeStyle=palette.warm;c.lineWidth=1;
    for(let j=0;j<9;j++){c.beginPath();c.moveTo(x+20+j*100,y+H);c.lineTo(x+152+j*100,y);c.stroke();}
    c.globalAlpha=alpha;
    // Use the real on-roster character's illustrated cel for the camera cut.
    const art=this.art[f.id],motion=art&&F.first(art,["special","idle"]);
    const base=motion?(n<5?F.first(art,["idle"]).frames[0]:motion.frames[0]):null;
    if(base){
      const [sx,sy,sw,sh]=base.r,[ox,oy]=base.o;
      const Y=Math.max(0,oy-art.stand),cropH=Math.min(sh-Y,art.stand*.66),cropW=Math.min(sw,cropH*1.02);
      const X=Math.max(0,Math.min(sw-cropW,ox-cropW*.5));
      const portraitX=side>0?x+20:x+W-247;
      if(!this.reduce){c.globalAlpha=alpha*.26;c.drawImage(art.image,sx+X,sy+Y,cropW,cropH,portraitX-side*25,y-27,251,207);}
      c.globalAlpha=alpha;c.drawImage(art.image,sx+X,sy+Y,cropW,cropH,portraitX,y-22,242,207);
    }
    const Tx=side>0?x+271:x+40;
    c.textAlign="left";c.fillStyle=palette.warm;c.font="850 19px system-ui";c.fillText("超 必 杀  /  "+f.kit.name,Tx,y+53,411);
    c.fillStyle="#fff1d6";c.font="900 51px system-ui";c.fillText(z.name,Tx,y+116,411);
    c.restore();c.save();c.globalAlpha=alpha*.9;c.strokeStyle=palette.warm;c.lineWidth=3;path();c.stroke();c.restore();
    this.lastSuper={name:z.name,id:f.id,p:z.p,phase:n<z.freeze?"freeze":"anticipation",t:n};
  }
  scene(w){
    const z=w.superFlash;if(!z)return null;
    const n=w.tick-z.at, f=w.fighters[z.p], enemy=w.fighters[1-z.p],spec=f.kit.ult;
    const shot=w.projectiles.find(p=>p.id===z.serial);
    let phase,progress,x,y,focus=f.x,zoom=1;
    if(z.impactAt!=null&&w.tick-z.impactAt<30){
      phase="impact";progress=unit((w.tick-z.impactAt)/30);x=z.impX;y=R.FLOOR-z.impY;
      focus=(x*3+f.x)/4;zoom=1+.145*Math.pow(1-progress,2);
    }else if(z.blockAt!=null&&w.tick-z.blockAt<16){
      phase="guard";progress=unit((w.tick-z.blockAt)/16);x=z.impX;y=R.FLOOR-z.impY;focus=(x+f.x)/2;
    }else if(z.missAt!=null&&w.tick-z.missAt<18){
      phase="whiff";progress=unit((w.tick-z.missAt)/18);x=f.x+z.face*88;y=R.FLOOR-123;focus=(x+f.x)/2;
    }else if(z.impactAt!=null||z.blockAt!=null||z.missAt!=null)return null;
    else if(z.releaseAt!=null&&w.tick-z.releaseAt<28){
      phase="release";progress=unit((w.tick-z.releaseAt)/28);x=f.x+z.face*(54+46*progress);y=R.FLOOR-f.y-127;
      focus=(f.x+(shot?.x??Math.min(Math.max(x,94),1186)))/2;zoom=1+.116*Math.pow(Math.sin(Math.PI*unit(progress+.19)),1.3);
    }else if(z.releaseAt==null&&n<39){
      phase="anticipation";progress=unit(n/(z.freeze+Math.max(9,spec.s??13)));x=f.x+z.face*35;y=R.FLOOR-f.y-154;
      focus=f.x+z.face*(40+37*progress);zoom=1+.115*Math.sin(unit(progress)*Math.PI*.74);
    }else return null;
    return {p:z.p,id:f.id,serial:z.serial,name:z.name,phase,progress,x,y,toX:enemy.x,toY:R.FLOOR-enemy.y-125,
      focus,zoom:this.reduce?1:Math.max(1,zoom),face:z.face,projectile:!!spec.projectile,tick:w.tick};
  }
  renderSuper(c,q,layer){
    if(!q||!FX)return;
    if((q.phase==="release"&&q.projectile&&q.progress>.31)||q.phase==="guard")return;
    const {id,phase,progress,x,y,face,serial,toX,toY}=q;
    c.save();
    if(phase==="anticipation")c.globalAlpha=.73;
    if(phase==="release"&&q.projectile)c.globalAlpha=.82;
    const scale=phase==="impact"?1.28:phase==="release"?1.18:.94;
    FX.draw(c,{id,phase,progress,x,y,face,scale,reduce:this.reduce,seed:serial,layer,toX,toY});
    c.restore();
    if(phase==="impact"&&layer==="front"&&progress>.30&&!this.reduce){
      c.save();c.globalAlpha=.34;FX.draw(c,{id,phase: "impact",progress:unit((progress-.30)/.70),x:x-q.face*11,y:y+12,face,scale:1.63,reduce:false,seed:serial+3});c.restore();
    }
  }
  shadeCamera(c,q){
    if(!q||this.reduce)return;
    const n=q.phase==="impact"?.56:q.phase==="release"?.36:.23;
    const v=c.createLinearGradient(0,0,0,R.HEIGHT);
    v.addColorStop(0,"rgba(8,11,24,"+n+")");v.addColorStop(.17,"rgba(8,11,24,0)");
    v.addColorStop(.79,"rgba(8,11,24,0)");v.addColorStop(1,"rgba(8,11,24,"+(.88*n)+")");
    c.fillStyle=v;c.fillRect(0,0,R.WIDTH,R.HEIGHT);
  }
  draw(world,now,dt,menu=false,debug=false){
    if(!this.ready)return;
    const c=this.ctx;
    this.shake*=Math.pow(.021,dt);
    this.glow=Math.max(0,this.glow-dt*.54);
    this.liveScene=menu?null:this.scene(world);
    const q=this.liveScene;
    this.lastCinema=q?{...q,art:!!FX}:null;
    if(!q||this.after.at(-1)?.at>world.tick)this.after=[];
    this.after=this.after.filter(a=>world.tick-a.at<12);
    c.save();c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
    c.save();
    if(q&&q.zoom>1&&!debug){
      const focus=q.focus,zoom=q.zoom,k=q.phase==="impact"?q.y+51:451;
      c.translate(Math.max(R.WIDTH*(1-zoom),Math.min(0,R.WIDTH/2-focus*zoom)),Math.max(R.HEIGHT*(1-zoom),Math.min(0,R.HEIGHT*.58-k*zoom)));
      c.scale(zoom,zoom);
    }
    if(this.shake>.4){c.translate(Math.sin(now*.073)*this.shake,Math.sin(now*.048)*this.shake*.47);c.drawImage(this.plate,-8,-8,R.WIDTH+16,R.HEIGHT+16);}
    else c.drawImage(this.plate,0,0);
    if(!this.reduce&&this.glow>.001){c.fillStyle="rgba(255,184,112,"+(this.glow*.11)+")";c.fillRect(0,0,R.WIDTH,R.HEIGHT);}
    if(!menu){this.superLight(c,world);this.renderSuper(c,q,"back");}
    for(const a of this.after){
      c.save();c.globalAlpha=.28*(1-(world.tick-a.at)/12);
      c.translate(a.x,a.y);c.scale(a.face,1);c.drawImage(a.image,a.ox,a.oy);c.restore();
    }
    const p=world.fighters;
    for(const f of p)this.shadows(c,f);
    const layer=[...p].sort((a,b)=>a.y+(a.strike?.1:0)-b.y-(b.strike?.1:0));
    for(const f of layer)this.sprite(f,c,menu,now);
    this.projectiles(c,world.projectiles,now,world);
    this.fx(c,dt);
    if(!menu){this.renderSuper(c,q,"front");if(debug)this.boxes(c,world);}
    c.restore();
    if(!menu){this.shadeCamera(c,q);this.superCutin(c,world);}else this.lastSuper=null;
    c.restore();this.drawCount++;
  }
  boxes(c,world){
    const x=R.diagnostics(world);
    for(let i=0;i<2;i++){
      const z=x[i],f=world.fighters[i],tint=i===0?"#5ce4ee":"#a1abff";
      for(const b of z.hurt){
        c.globalAlpha=.23;c.fillStyle=tint;c.fillRect(b.l,R.FLOOR-b.t,b.r-b.l,b.t-b.b);
        c.globalAlpha=.87;c.strokeStyle=tint;c.lineWidth=2;c.strokeRect(b.l+.5,R.FLOOR-b.t+.5,b.r-b.l,b.t-b.b);
      }
      c.strokeStyle=tint;c.lineWidth=1.75;c.globalAlpha=.9;c.setLineDash([5,4]);
      c.beginPath();c.moveTo(z.idleReach.x0,R.FLOOR+17);c.lineTo(z.idleReach.x1,R.FLOOR+17);c.stroke();c.setLineDash([]);
      c.beginPath();c.moveTo(f.x-7,R.FLOOR+14);c.lineTo(f.x+z.face*13,R.FLOOR+14);c.lineTo(f.x+z.face*8,R.FLOOR+9);c.stroke();
      if(z.hit){
        const h=z.hit;c.globalAlpha=.32;c.fillStyle="#ff956e";c.fillRect(h.l,R.FLOOR-h.t,h.r-h.l,h.t-h.b);
        c.globalAlpha=.98;c.strokeStyle="#ffd4a9";c.lineWidth=2;c.strokeRect(h.l+.5,R.FLOOR-h.t+.5,h.r-h.l,h.t-h.b);
        c.beginPath();c.arc(h.tip.x,R.FLOOR-h.tip.y,4,0,Math.PI*2);c.stroke();
      }
    }
    for(const p of world.projectiles){
      const h=F.projectileHit(p.m,p.x,p.y,p.face);
      c.beginPath();c.ellipse(h.cx,R.FLOOR-h.cy,h.rx,h.ry,0,0,Math.PI*2);
      c.globalAlpha=.22;c.fillStyle="#ffd287";c.fill();
      c.globalAlpha=.98;c.strokeStyle="#ffe6b4";c.lineWidth=1.65;c.stroke();
    }
    c.globalAlpha=1;
  }
  metrics(){return {draws:this.drawCount,art:Object.fromEntries(Object.entries(this.art).map(([id,p])=>[id,{standing:p.stand,poses:p.needed}])),
    stage:this.stage?{width:this.stage.naturalWidth,height:this.stage.naturalHeight}:null,frames:this.lastFrames,superCutin:this.lastSuper,cinematic:this.lastCinema,diagnostic:!!this.pack.diagnostic};}
}
root.ArcadePainter=Painter;
})(globalThis);
