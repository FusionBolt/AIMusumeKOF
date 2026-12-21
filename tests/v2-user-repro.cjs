const fs=require('node:fs/promises'),assert=require('node:assert/strict');
const {launch,state,visual,wait,here,matches,quiet,url}=require('./browser.cjs');
async function observed(p,t,type,player,move){
 await here(p,({t,type,player,move})=>lanternState().recent.some(e=>e.at>=t&&e.type===type&&e.p===player&&(!move||e.move===move)),{t,type,player,move});
 return (await state(p)).recent.find(e=>e.at>=t&&e.type===type&&e.p===player&&(!move||e.move===move));
}
(async()=>{
const b=await launch(),p=await b.newPage({viewport:{width:1280,height:720},offline:true,locale:'zh-CN'});
try{
 const file='../v2/dist/start.html',report={file};
 await p.goto(url(file));await wait(p,()=>lanternState().ready);
 await matches(p,'practice');
 const z=await state(p);await p.keyboard.press('q');
 await observed(p,z.tick,'noMeter',0);
 await p.keyboard.press('F3');await here(p,()=>lanternState().fighters[0].meter===200);
 let t=(await state(p)).tick;await p.keyboard.press('q');
 await observed(p,t,'super',0);const sh=await observed(p,t,'hit',0,'super');
 report.super={zeroGasGivesNoMeter:true,readyGas:200,remaining:(await state(p)).fighters[0].meter,damage:sh.damage}; 
 await p.goto(url(file));await wait(p,()=>lanternState().ready);
 await p.locator('#swap').click();await matches(p,'local');t=(await state(p)).tick;
 await p.keyboard.press('o');const fire=await observed(p,t,'projectile',1,'special');
 await p.waitForFunction(({at})=>lanternState().tick>=at+19,{at:fire.at},{polling:'raf'});
 await p.keyboard.down('w');
 const landed=await observed(p,t,'hit',1,'special');
 const y=(await state(p)).fighters[0].y;await p.keyboard.up('w');
 report.projectile={whileHoldingJump:true,yAtSample:y,hp:(await state(p)).fighters[0].hp,hit:landed};
 await p.goto(url(file));await wait(p,()=>lanternState().ready);await matches(p,'practice');
 await p.keyboard.press('F3');await here(p,()=>lanternState().fighters[0].meter===200);
 t=(await state(p)).tick;await p.keyboard.press('j');
 const first=await observed(p,t,'hit',0,'lp');
 await p.keyboard.press('j');await p.waitForFunction(()=>lanternState().tick>0,{}, {polling:'raf'});
 await quiet(p);await p.waitForTimeout(350);
 const ss=await state(p);
 report.repeatedJ={hitsAfterFirst:ss.recent.filter(e=>e.at>=t&&e.type==='hit'&&e.move==='lp').map(e=>e.combo),damage:1000-ss.fighters[1].hp,maxCombo:ss.fighters[0].stats.maxCombo};
 await fs.writeFile('qa/v2-user-repro.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
