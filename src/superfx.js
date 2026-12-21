(function(root){
"use strict";
const palette={claude:["#ffba56","#fff2b2"],deepseek:["#3b8ffe","#a5efff"],grok:["#ea4259","#ffdf80"],kimi:["#7268e4","#e2d5ff"],chatgpt:["#91c4f7","#f0f8ff"],gemini:["#f66da6","#ffdd8c"],qwen:["#30bca7","#c8ffe2"],glm:["#4653f2","#aadfff"]};
const PI=Math.PI,TAU=2*PI,limit=x=>Math.min(1,Math.max(0,x)), ease=x=>1-(1-x)**3;
function draw(c,{id,phase,progress=0,x=0,y=0,face=1,scale=1,reduce=false,seed=0,layer='front',travelling=false,toX,toY}={}){
 const p=limit(progress), colors=palette[id];if(!colors||p>=1||layer==="back")return false;
 const [a,b]=colors, out=phase==="impact"||phase==="whiff", warm=phase==="anticipation", fail=phase==="whiff";
 if(!warm&&!out&&phase!=="release")return false;
 c.save();c.translate(x,y);c.scale((face<0?-1:1)*scale,scale);
 if(travelling)c.scale(.71,.71);
 const q=reduce?p:ease(p), t=warm?.3+.35*q:out?.70+.40*q:.32+.68*q;
 const alpha=out?(1-p)*(fail?.47:.93): warm ? .22+.48*p : .88-.13*p;
 c.globalAlpha*=alpha;c.lineJoin="round";c.lineCap="round";
 const shape=(path,fill=a,stroke=b,w=2)=>{c.beginPath();path(c);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}};
 const poly=(points,fill,stroke,w)=>shape(g=>{g.moveTo(...points[0]);for(const pt of points.slice(1))g.lineTo(...pt);g.closePath()},fill,stroke,w);
 const slash=(len,span,rot,thick)=>{c.save();c.rotate(rot);shape(g=>{g.moveTo(-len*.58,span*.35);g.quadraticCurveTo(-len*.04,-span,len*.62,-span*.36);g.quadraticCurveTo(len*.06,-span*.36+thick,-len*.58,span*.35);g.closePath()},a,b,2);c.restore()};
 const star=(cx,cy,r)=>poly(Array.from({length:8},(_,i)=>{let ang=i*PI/4,rad=i%2?r*.29:r;return [cx+rad*Math.cos(ang),cy+rad*Math.sin(ang)]}),b,a,1.4);
 c.save();c.scale(t,t);
 if(id==="claude"){
  for(let i=0;i<9;i++){const u=i/8, xx=-89+u*156, yy=28-Math.sin(u*PI)*58;poly([[xx-12,yy-9],[xx+9,yy-19],[xx+20,yy-6],[xx,yy+10]],i%2?a:"#d67c3b",b,1.8)}
  poly([[45,-29],[61,-65],[67,-44],[83,-59],[87,-32],[112,-22],[87,-7],[70,-10],[56,0]],a,b,2.7);poly([[82,-29],[95,-26],[84,-21]],"#321f35",null);
  }else if(id==="deepseek"){
  shape(g=>{g.moveTo(-126,35);g.bezierCurveTo(-110,-10,-69,-61,-20,-51);g.bezierCurveTo(17,-46,23,-12,79,-14);g.quadraticCurveTo(119,-18,120,-44);g.quadraticCurveTo(152,0,98,15);g.bezierCurveTo(39,42,-4,-2,-35,24);g.quadraticCurveTo(-80,67,-126,35);g.closePath()},a,b,3);
  poly([[-65,-39],[-80,-64],[-52,-53],[-36,-45]],a,b,2);poly([[96,-9],[112,-47],[134,-57],[127,-36],[148,-25],[151,-11],[132,-18],[119,-4]],a,b,2.1);star(-57,-17,5);
 }else if(id==="grok"){
  for(const s of [-1,1]){c.save();c.rotate(s*(.52+.23*(1-q)));poly([[-93,-6],[31,-6],[30,-47],[80,-52],[112,-18],[93,20],[49,31],[56,7],[-93,7]],"#76263e",b,2.5);poly([[30,-47],[80,-52],[112,-18],[86,-30],[52,-30]],a,b,2);c.restore()}
 }else if(id==="kimi"){c.save();c.translate(-23,5);slash(146,76,-.62,37);c.restore();c.save();c.translate(32,-4);c.rotate(PI);slash(144,76,-.62,37);c.restore();star(14,-5,13);}
 else if(id==="chatgpt"){
  for(const s of [-1,1]){c.save();c.scale(1,s);poly([[-20,0],[-96,-33],[-123,-74],[-81,-58],[-89,-42],[-66,-44],[-65,-31],[-47,-33],[-39,-23],[35,-36],[5,-9]],a,b,2.4);c.restore()}
  poly([[-29,0],[21,-17],[46,-34],[52,-18],[79,-11],[112,1],[77,13],[42,9],[17,19],[-25,7]],b,a,3);slash(92,16,.02,15);
 }else if(id==="gemini"){for(let i=0;i<2;i++){c.save();c.translate(i?39:-35,i?-37:31);slash(116,40,-.35,21);star(24,-6,i?43:34);c.restore()}}
 else if(id==="qwen"){
  shape(g=>{g.moveTo(-60,42);g.arc(-60,42,135,-1.50,-.13);g.lineTo(-60,42);g.closePath()},a,b,3);
  for(let i=0;i<7;i++){let ang=-1.44+i*.21;shape(g=>{g.moveTo(-60,42);g.lineTo(-60+130*Math.cos(ang),42+130*Math.sin(ang))},null,b,1.3)}
  c.save();c.translate(45,0);slash(134,40,-.14,25);c.restore();
 }else{
  for(let i=0;i<3;i++){const z=72+i*29;poly([[-79,z],[-48,z-19],[43,z-19],[91,z], [54,z+20],[-49,z+20]],i===0?a:null,b,2.6);shape(g=>{g.moveTo(-49,z);g.lineTo(62,z)},null,a,2)}
  for(let i=0;i<3;i++)poly([[-61+i*45,54],[-54+i*45,-21+i*13],[-44+i*45,-38+i*13],[-37+i*45,-15+i*13],[-47+i*45,54]],a,b,2.3);
 }
 c.restore();
 if(!warm&&!fail&&!reduce){c.globalAlpha*=.62*(1-p);const n=out?10:6;for(let i=0;i<n;i++){const ang=i*TAU/n+.17*(seed%13),r=(25+(i%3)*15)+p*(40+(i%4)*13);const xx=r*Math.cos(ang),yy=r*Math.sin(ang);star(xx,yy,(i%3+2)*(1-p)+1)}}
 c.restore();return true;
}
const api={draw};root.ArcadeSuperFX=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(globalThis);
