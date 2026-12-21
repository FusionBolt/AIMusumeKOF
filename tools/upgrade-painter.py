from pathlib import Path
p=Path("src/paint.js")
s=p.read_text()
a=s.index("const R=root.ArcadeRules;")
b=s.index("class Painter",a)
s=s[:a]+'''const R=root.ArcadeRules, F=root.ArcadeFrames;
const C=Object.fromEntries(Object.entries(R.ROSTER).map(([id,k])=>[id,{warm:k.tint,dark:k.dark,white:id==="claude"?"#fff2b8":"#ecf5ff"}]));
const img=(src)=>new Promise((resolve,reject)=>{
 const p=new Image();p.onload=()=>resolve(p);p.onerror=()=>reject(Error("本地美术无法解码"));p.src=src;
});
const err=(msg)=>{throw Error(msg);};
const must="idle walk crouch jump lp lk hp hk c_lp c_lk c_hp c_hk guard hit roll down victory special".split(" ");
const variants={walk:["walkForward"],jump:["hop"],victory:["win"],c_lp:["crouch_lp"],c_lk:["crouch_lk"],c_hp:["crouch_hp"],c_hk:["crouch_hk"]};
'''+s[b:]
s=s.replace('await Promise.all(Object.keys(R.ROSTER).map(async id=>{','await Promise.all(Object.keys(this.pack.fighters).map(async id=>{')
s=s.replace('''      const stand=first(p,["idle"]);
''','''      const stand=F.first(p,["idle"]);
''')
s=s.replace('const stand=first(p,["idle"]);','const stand=F.first(p,["idle"]);')
s=s.replace('''      for(const name of ["idle","walk","crouch","jump","lp","lk","hp","hk","guard","hit","roll","down","victory"]){
        const frames=first(p,name==="walk"?["walk","walkForward"]:name==="jump"?["jump","hop"]:name==="victory"?["victory","win"]:[name]);''','''      for(const name of must){
        const frames=F.first(p,[name,...(variants[name]||[])]);''')
a=s.index("  pick(f,menu,visualTick){")
b=s.index("  diagnosticFighter",a)
s=s[:a]+'''  pick(f,menu,visualTick){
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
''' + s[b:]
s=s.replace('const reaction=f.mode==="hit"?-f.face*Math.max(0,11-f.modeAge*.90):0;','const reaction=F.reaction(f);')
s=s.replace('draw(world,now,dt,menu=false){','draw(world,now,dt,menu=false,debug=false){')
s=s.replace('this.fx(c,dt);c.restore();this.drawCount++;','this.fx(c,dt);if(debug)this.boxes(c,world);c.restore();this.drawCount++;')
s=s.replace('  metrics(){return','''  boxes(c,world){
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
    c.globalAlpha=1;
  }
  metrics(){return''')
s=s.replace('const tint=C[world.fighters[p.owner].id].white;', 'const palette=C[world.fighters[p.owner].id],tint=palette.white;')
s=s.replace('trail.addColorStop(.58,"rgba(243,185,108,.48)");','trail.addColorStop(.58,palette.warm+"77");')
s=s.replace('''        c.fillStyle=j%2?"#e7af85":"#fff1c9";c.strokeStyle="#c58055";c.lineWidth=1.5;
        c.beginPath();c.moveTo(-r*.6,-r*.33);c.quadraticCurveTo(0,-r*.55,r*.46,-r*.29);c.lineTo(r*.51,r*.36);c.quadraticCurveTo(0,r*.26,-r*.52,r*.34);c.closePath();c.fill();c.stroke();''','''        c.fillStyle=j%2?palette.warm:palette.white;c.strokeStyle=palette.dark;c.lineWidth=1.5;
        c.beginPath();
        if(p.m.kind==="paper"){c.moveTo(-r*.6,-r*.33);c.quadraticCurveTo(0,-r*.55,r*.46,-r*.29);c.lineTo(r*.51,r*.36);c.quadraticCurveTo(0,r*.26,-r*.52,r*.34);}
        else{c.moveTo(-r*.62,.04*r);c.quadraticCurveTo(-r*.24,-r*.75,r*.62,-r*.1);c.quadraticCurveTo(.10*r,.62*r,-r*.62,.04*r);}
        c.closePath();c.fill();c.stroke();''')
p.write_text(s)
