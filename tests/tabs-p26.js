const {chromium}=require('playwright');
// D26-TABS-NOJUMP (Eduardo 26 Dec): tapping a tab keeps the tab row exactly where it was on screen (sampled after every paint).
// PORT=9733 node tests/tabs-p26.js   or   BASE=https://snakelist.com/ node tests/tabs-p26.js
const BASE=process.env.BASE||('http://127.0.0.1:'+(process.env.PORT||9733)+'/'+(process.env.PAGE==null?'index.html':process.env.PAGE));
const SKIP=['sl-intro-seen','sl-tour-done','sl-tour-seen','sl-news-off','sl-level-seen','sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027','sl-season:seen:xmas2027','sl-season:seen:newyear2027'];
let fails=0,pass=0;
(async()=>{const b=await chromium.launch();
for (const [name,opt] of [['desktop',{viewport:{width:1366,height:900}}],['tablet',{viewport:{width:768,height:1024},hasTouch:true,isMobile:true}],['phone',{viewport:{width:390,height:844},hasTouch:true,isMobile:true}]]){
 const c=await b.newContext({...opt,deviceScaleFactor:1});
 await c.addInitScript(k=>k.forEach(x=>localStorage.setItem(x,'1')),SKIP);
 if(!/^https/.test(BASE)) await c.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort());
 const p=await c.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(BASE,{waitUntil:'domcontentloaded',timeout:120000});await p.waitForTimeout(6000);
 await p.click('#hero-cue',{timeout:3000}).catch(()=>{});await p.waitForTimeout(1500);
 const tabs=await p.evaluate(()=>[...document.querySelectorAll('.tabs .tab-btn')].filter(e=>e.offsetParent).map(e=>e.id));
 const order=tabs.slice(1);
 for (const off of [100,450]) {
  await p.evaluate(()=>document.getElementById('tab-guide').click());await p.waitForTimeout(900);
  await p.evaluate(o=>{const t=document.querySelector('.sl-body > .tabs');scrollTo(0,t.getBoundingClientRect().top+scrollY-o);},off);await p.waitForTimeout(600);
  for (const id of order){
   await p.evaluate(()=>document.getElementById('tab-guide').click());await p.waitForTimeout(1500);
   await p.evaluate(o=>{const t=document.querySelector('.sl-body > .tabs');scrollTo(0,t.getBoundingClientRect().top+scrollY-o);},off);await p.waitForTimeout(900);
   const top0=await p.evaluate(()=>Math.round(document.querySelector('.sl-body > .tabs').getBoundingClientRect().top));
   await p.evaluate(()=>{window.__s=[];const mc=new MessageChannel();mc.port1.onmessage=()=>{window.__s.push(Math.round(document.querySelector('.sl-body > .tabs').getBoundingClientRect().top));if(window.__s.length<60)requestAnimationFrame(f)};const f=()=>mc.port2.postMessage(0);requestAnimationFrame(f)});
   await p.click('#'+id,{timeout:3000,noWaitAfter:true}).catch(e=>console.log('click',id,e.message.slice(0,60)));await p.waitForTimeout(1300);
   const s=await p.evaluate(()=>window.__s);const top1=await p.evaluate(()=>Math.round(document.querySelector('.sl-body > .tabs').getBoundingClientRect().top));
   const mx=Math.max(...s.map(v=>Math.abs(v-top0)),Math.abs(top1-top0));
   const ok=mx<=2; ok?pass++:fails++;
   console.log(ok?'PASS':'FAIL',name,'rowAt',off,id,'row',top0,'->',top1,'max move',mx);if(!ok)console.log('  frames',s.join(' '));
  }
 }
 if(errs.length){fails++;console.log('FAIL errors',errs.slice(0,3));}
 await c.close();}
console.log('tabs-p26:',pass,'passed,',fails,'failed');await b.close();process.exit(fails?1:0)})();
