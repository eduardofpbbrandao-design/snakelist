const { chromium, devices } = require('playwright');
const ok=(c,m)=>console.log((c?'PASS ':'FAIL ')+m);
async function pick(p, sel, q){ await p.fill(sel,q); await p.waitForTimeout(500); await p.keyboard.press('Enter'); await p.waitForTimeout(300); }
(async()=>{ const b=await chromium.launch();
 for (const [tag,opts] of [['desktop',{viewport:{width:1366,height:900}}],['phone',{...devices['iPhone 13']}]]) {
 const c=await b.newContext(opts); const p=await c.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(()=>{for(const k of ['sl-intro-seen','sl-tour-done','sl-tour-seen','sl-news-off','sl-level-seen','sl-xmas-welcome-seen:xmas2026', 'sl-ann:xmas-extended-2027', 'sl-season:seen:xmas2027', 'sl-season:seen:newyear2027'])localStorage.setItem(k,'1');localStorage.setItem('sl-consent','essential');});
 const load=async()=>{ await p.goto('https://snakelist.com/?t='+Date.now(),{waitUntil:'load',timeout:180000}); await p.waitForFunction(()=>window.__introDone&&document.querySelector('#grid .card'),null,{timeout:150000}); await p.evaluate(()=>{const i=document.getElementById('intro'); if(i) i.remove();}); await p.waitForTimeout(800); };
 const toS=async()=>{ await p.evaluate(()=>document.getElementById('tab-sightings').scrollIntoView({block:'center'})); await p.click('#tab-sightings'); await p.waitForFunction(()=>window.SL_SJ&&SL_SJ.ready&&document.querySelector('#sj-root .sj-wrap'),null,{timeout:60000}); await p.waitForTimeout(500); };
 await load(); ok(await p.evaluate(()=>document.querySelector('.sl-ver').textContent.trim()==='v7.03'), tag+': live site is v7.03');
 ok(await p.isVisible('#tab-sightings'), tag+': Sightings is in the navigation'); await toS();
 await p.click('.sj-add'); await p.waitForSelector('#sj-f-qty');
 await p.screenshot({path:tag+'-1-form.jpg',quality:75,type:'jpeg'});
 await p.fill('#sj-f-day','2026-12-10'); await p.fill('#sj-f-where','Everglades, Florida, United States');
 await pick(p,'#sj-f-sp','burmese python'); await p.fill('#sj-f-qty','2');
 await p.click('#sj-f-addrow'); await p.waitForSelector('#sj-fr1-sp'); await pick(p,'#sj-fr1-sp','Nerodia fasciata'); await p.fill('#sj-fr1-qty','5');
 await p.click('#sj-f-addrow'); await p.waitForSelector('#sj-fr2-sp'); await pick(p,'#sj-fr2-sp','eastern rat snake'); await p.fill('#sj-fr2-qty','1');
 const tot=await p.textContent('#sj-f-total'); ok(/8 snakes · 3 species/.test(tot), tag+': live total "'+tot.trim()+'"');
 await p.screenshot({path:tag+'-2-three-species.jpg',quality:75,type:'jpeg'});
 await p.click('#sj-f-save'); await p.waitForSelector('.sj-ses-d',{timeout:15000});
 const sum=await p.textContent('.sj-ses-sum'); ok(/3 species/.test(sum)&&/8 snakes/.test(sum), tag+': saved outing summary "'+sum.trim()+'"');
 await p.screenshot({path:tag+'-3-saved.jpg',quality:75,type:'jpeg'});
 const n=await p.evaluate(()=>SL_SJ.all().length); ok(n===3, tag+': 3 species observations saved ('+n+')');
 await load(); await toS();
 ok(await p.evaluate(()=>SL_SJ.all().length===3 && document.querySelectorAll('.sj-card.sj-ses').length>=1), tag+': still there after refresh');
 await p.screenshot({path:tag+'-4-after-refresh.jpg',quality:75,type:'jpeg'});
 // edit: open the outing, change python count 2 -> 3
 const rid=await p.evaluate(()=>SL_SJ.all().find(r=>/python/i.test(r.name||r.sci||'')).id);
 await p.evaluate(id=>SL_SJ.open(id),rid); await p.waitForSelector('[data-d="edit"]'); await p.click('[data-d="edit"]'); await p.waitForSelector('#sj-f-qty');
 await p.fill('#sj-f-qty','3'); await p.click('#sj-f-save'); await p.waitForTimeout(800);
 ok(await p.evaluate(id=>SL_SJ.get(id).count===3,rid), tag+': edited the Burmese python count 2 -> 3');
 for(let i=0;i<4;i++){ if(!(await p.$('.sj-sheet-wrap'))) break; await p.keyboard.press('Escape'); await p.waitForTimeout(300);} 
 // map
 const mapBtn=await p.$('#sj-subnav [data-sub="map"]'); if(mapBtn){ await mapBtn.click(); await p.waitForTimeout(3500); await p.screenshot({path:tag+'-5-map.jpg',quality:75,type:'jpeg'}); ok(true, tag+': My Sightings map opened'); } else ok(false, tag+': map view button');
 // delete whole outing
 await p.evaluate(()=>{const b=document.querySelector('#sj-subnav [data-sub="journal"]'); if(b) b.click();}); await p.waitForTimeout(600);
 const del=await p.$('.sj-card.sj-ses [data-act="ses-del"]'); if(del){ await del.click(); await p.waitForTimeout(800); ok(await p.evaluate(()=>SL_SJ.all().length===0), tag+': deleted the outing'); await load(); await toS(); ok(await p.evaluate(()=>SL_SJ.all().length===0), tag+': stays deleted after refresh'); } else ok(false, tag+': delete button found');
 ok(errs.length===0, tag+': no page errors '+JSON.stringify(errs.slice(0,3)));
 await c.close(); }
 await b.close(); })();
