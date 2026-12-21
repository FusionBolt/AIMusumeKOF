(function(root,factory){
 const q=factory();
 if(typeof module==="object"&&module.exports)module.exports=q;else root.ArcadeRoster=q;
})(globalThis,function(){
"use strict";
const row=(id,name,tag,style,tint,dark,special,superName,note,details)=>({
 id,name,tag,style,tint,dark,mark:tag.slice(0,1),special,super:superName,note,speed:5.8,reach:1,
 bodyWidth:1,bodyOffset:6,...details
});
const ROSTER=Object.freeze({
 deepseek:row("deepseek","DeepSeek","逆潮","飞行道具 · 牵制","#91dbff","#22588b","鲸流回响","潮线合拢","轻脚接近，再用潮线锁住中距离。",
   {speed:5.95,bodyWidth:1.03,bodyOffset:6,sig:{projectile:8,s:13,dmg:99,hit:29,tint:"#85d5ff",kind:"tide"},
    ult:{projectile:15,s:15,dmg:238,hit:40,kind:"tide"},starter:"hk"}),
 claude:row("claude","Claude","琥珀策士","控场 · 书页","#ffc69b","#6e3036","落页回旋","未完之卷","用轻招确认，再以书页稳住中距离。",
   {speed:5.65,sig:{projectile:9,s:13,dmg:100,hit:30,kind:"paper"},
    ult:{projectile:16,s:15,dmg:246,hit:38,kind:"paper"},starter:"hp"}),
 grok:row("grok","Grok","黑金裂纹","近身 · 重击压迫","#ffc674","#78433f","黑金破阵","黑曜重幕","重攻击命中后用突进接上，逼至边线。",
   {speed:5.37,bodyWidth:1.06,bodyOffset:9,sig:{step:45,s:11,dmg:123,hit:33,reach:174,kind:"ember"},
    ult:{step:97,s:15,dmg:254,hit:43,reach:198,kind:"ember"},starter:"hk"}),
 kimi:row("kimi","Kimi","望月","快步 · 突进","#bed2ff","#3a5195","弦月越步","满月归线","轻招确认后以极速月步抢回合。",
   {speed:6.48,bodyWidth:.96,sig:{step:55,s:9,dmg:94,hit:29,reach:165,kind:"moon"},
    ult:{step:123,s:12,dmg:226,hit:38,reach:209,kind:"moon"},starter:"hp"}),
 chatgpt:row("chatgpt","ChatGPT 白龙","白汐龙影","中段 · 强推进","#d6f5f2","#477c8f","白龙回旋","银龙归潮","白龙回旋推进距离长，可从远一点接重拳。",
   {speed:5.72,bodyWidth:1,bodyOffset:7,sig:{step:72,s:11,dmg:111,hit:31,reach:192,kind:"dragon"},
    ult:{step:115,s:14,dmg:240,hit:43,reach:216,kind:"dragon"},starter:"hp"}),
 gemini:row("gemini","Gemini","双曜","快速出手 · 星纹","#f0b5fd","#674297","双曜斜闪","双星铸域","以快轻招引出双曜，再用重攻接制动。",
   {speed:6.20,bodyWidth:.95,sig:{step:42,s:10,dmg:101,hit:30,reach:170,kind:"stars"},
    ult:{step:91,s:14,dmg:235,hit:40,reach:189,kind:"stars"},starter:"hk"}),
 qwen:row("qwen","千问 Qwen","织云舞者","折扇 · 突进","#9cc6ff","#303e85","云扇折返","万重流云","用短跳接近，让扇势在命中后接上。",
   {speed:6.05,reach:1.025,bodyOffset:7,sig:{step:54,s:12,dmg:114,hit:31,reach:175,kind:"fan"},
    ult:{step:114,s:15,dmg:248,hit:40,reach:220,kind:"fan"},starter:"hp"}),
 glm:row("glm","智谱 GLM","夜镜护阵","防反 · 双段压迫","#abb7ff","#384678","折窗护阵","暗面开庭","站稳后用重脚确认，夜镜必杀接住硬直。",
   {speed:5.53,bodyWidth:1.02,sig:{step:34,s:10,dmg:113,hit:34,reach:167,kind:"mirror"},
    ult:{step:77,s:14,dmg:245,hit:45,reach:204,kind:"mirror"},starter:"hk"})
});
function recipes(id){
 const k=ROSTER[id]||ROSTER.claude;
 const heavy=k.starter==="hk"?"重脚":"重拳";
 return [
   {name:"近身通用",sequence:["蹲轻脚","蹲轻拳",k.special],actions:["c_lk","c_lp","special"],need:"贴近 · 每段打中再接"},
   {name:k.tag+"确认",sequence:[heavy,k.special],actions:[k.starter,"special"],need:"中近距离 · 先确认重招"},
   {name:"气满接超必",sequence:[k.special,k.super],actions:["special","super"],need:"近距离 · 至少 1 格气"}
 ];
}
return {ROSTER,recipes};
});
