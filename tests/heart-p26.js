const {chromium}=require('playwright');
const SKIP=['sl-intro-seen','sl-tour-done','sl-tour-seen','sl-news-off','sl-level-seen','sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027','sl-season:seen:xmas2027','sl-season:seen:newyear2027'];
// D26-HEART (Eduardo 26 Dec: "This glitches witb the heart"): the photo heart stays on its card's photo after the layout above the cards changes.
const BASE=process.env.BASE||('http://127.0.0.1:'+(process.env.PORT||9733)+'/'+(process.env.PAGE==null?'index.html':process.env.PAGE));
(async()=>{const b=await chromium.launch();let pass=0,fail=0;
for (const [vw,vh,dark] of [[412,915,true],[390,844,false],[1366,900,false]]){
const c=await b.newContext({viewport:{width:vw,height:vh},hasTouch:vw<900,isMobile:vw<900,colorScheme:dark?'dark':'light',deviceScaleFactor:1});
await c.addInitScript(k=>k.forEach(x=>localStorage.setItem(x,'1')),SKIP);
if(false)await c.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort());
const p=await c.newPage();await p.goto(BASE);await p.waitForTimeout(7000);await p.click('#hero-cue').catch(()=>{});await p.waitForTimeout(1500);await p.evaluate(()=>{const g=document.getElementById('grid');scrollTo(0,g.getBoundingClientRect().top+scrollY-100)});await p.waitForTimeout(1200);
const meas=()=>p.evaluate(()=>{const out=[];document.querySelectorAll('.fav-heart').forEach(h=>{const c=document.querySelector('#grid .card[data-id="'+h.dataset.id+'"]');if(!c)return;const r=c.getBoundingClientRect(),hb=h.getBoundingClientRect();if(r.bottom<0||r.top>innerHeight)return;
  const photoBottom=r.top+r.width/(window.SL_PHOTO_AR||1.5);out.push({id:h.dataset.id,d:Math.round(hb.bottom-photoBottom),dx:Math.round(r.right-hb.right)});});return out});
for (const step of ['initial','after-shift']){
 if(step==='after-shift'){await p.evaluate(()=>{const d=document.createElement('div');d.id='t-shift';d.style.height='180px';const g=document.getElementById('grid');g.parentElement.insertBefore(d,g);});await p.waitForTimeout(400);
   await p.evaluate(()=>document.getElementById('t-shift').remove());await p.waitForTimeout(400);
   await p.evaluate(()=>{const d=document.createElement('div');d.id='t-shift2';d.style.height='120px';const g=document.getElementById('grid');g.parentElement.insertBefore(d,g);});await p.waitForTimeout(400);}
 const m=await meas();const bad=m.filter(x=>Math.abs(x.d+11)>14||x.dx<0||x.dx>30);
 const ok=m.length>0&&bad.length===0;ok?pass++:fail++;console.log(ok?'PASS':'FAIL',vw+'x'+vh,step,'hearts',m.length,'sample',JSON.stringify(m[0]),'bad',JSON.stringify(bad.slice(0,2)));
}
await p.evaluate(()=>{const c=document.querySelector('.fav-heart');c&&document.querySelector('#grid .card[data-id="'+c.dataset.id+'"]').scrollIntoView({block:'center'})});await p.waitForTimeout(600);

await c.close();}
console.log('heart-p26:',pass,'passed',fail,'failed');await b.close();process.exit(fail?1:0)})();
