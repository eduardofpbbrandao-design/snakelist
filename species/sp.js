// v5.68 (Eduardo): no text pops up when you rest the mouse on a button or link, on any SnakeList page. A title on a
// button, link or other control (in the page or added later, e.g. by the 3D viewer) is taken off; when the control has
// no words of its own, its text becomes its name for screen readers. The map's own place names (inside the map drawing) stay.
(function(){if(window.__slNoTips)return;window.__slNoTips=1;var H='http://www.w3.org/1999/xhtml';
function fix(el){if(!el||el.nodeType!==1||el.namespaceURI!==H||el.tagName==='IFRAME'||!el.hasAttribute('title'))return;var t=el.getAttribute('title');el.removeAttribute('title');
if(t&&!el.hasAttribute('aria-label')&&!el.hasAttribute('aria-labelledby')&&!(el.textContent||'').trim())el.setAttribute('aria-label',t);}
function sweep(r){if(!r||r.nodeType!==1)return;fix(r);var l=r.querySelectorAll('[title]');for(var i=0;i<l.length;i++)fix(l[i]);}
sweep(document.documentElement);if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){sweep(document.documentElement);});
new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var m=ms[i];if(m.type==='attributes')fix(m.target);else for(var j=0;j<m.addedNodes.length;j++)sweep(m.addedNodes[j]);}})
.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['title']});})();
// links back to SnakeList go Back instead of loading it again when SnakeList is the page just before
// this one, so the app comes back instantly, as it was (no reload on iPads/phones). A link that asks
// SnakeList for something (?q= ?fam= ?map= ...) is left in sessionStorage for the app to open once it's back.
(function(){var s=document.currentScript,root,moved=false;try{root=new URL('../',s&&s.src||location.href)}catch(e){return}
function isRoot(u){return u.origin===root.origin&&(u.pathname===root.pathname||u.pathname===root.pathname+'index.html')}
addEventListener('hashchange',function(){moved=true});
document.addEventListener('click',function(e){if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||moved)return;
var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.target&&a.target!=='_self'||a.hasAttribute('download'))return;
var u;try{u=new URL(a.href)}catch(x){return}if(!isRoot(u)||u.hash||u.search&&!/^\?([^#]*&)?(map|f|hab|type|fam|q|tab)=/.test(u.search))return;
var r;try{r=new URL(document.referrer)}catch(x){return}if(!isRoot(r)||history.length<2)return;
e.preventDefault();try{if(u.search)sessionStorage.setItem('sl-open-link',JSON.stringify({s:u.search,t:Date.now()}));else sessionStorage.removeItem('sl-open-link')}catch(x){}
var left=false;addEventListener('pagehide',function(){left=true},{once:true});history.back();
setTimeout(function(){if(!left){try{sessionStorage.removeItem('sl-open-link')}catch(x){}location.href=a.href}},700)},true);
document.addEventListener('keydown',function(e){var t=e.target;if(e.key!=='Enter'||e.isComposing||!t||t.tagName!=='INPUT'||t.type!=='search')return;
if(window.matchMedia&&matchMedia('(pointer: coarse)').matches)setTimeout(function(){t.blur()},60)})})();
// field guide: "Compare with..." swaps the second column for another related species (data in the page)
(function(){var w=document.querySelector('.fg-cmp');if(!w)return;var sel=w.querySelector('select'),dj=w.querySelector('.fg-cmp-data');if(!sel||!dj)return;var D;try{D=JSON.parse(dj.textContent)}catch(e){return}
function esc(t){var d=document.createElement('div');d.textContent=t;return d.innerHTML}
sel.addEventListener('change',function(){var d=D[+sel.value];if(!d)return;var th=w.querySelector('th.fg-cc1');
th.innerHTML=(d.i?'<img src="'+esc(d.i)+'" alt="Photo of '+esc(d.n)+'" width="270" height="180" decoding="async">':'<span class="fg-cnoph" aria-hidden="true"></span>')+'<span class="fg-cn"><a href="'+esc(d.u)+'">'+esc(d.n)+'</a></span>'+(d.s?'<i>'+esc(d.s)+'</i>':'');
[].forEach.call(w.querySelectorAll('td.fg-cc1'),function(td){var v=d[td.dataset.k];td.innerHTML=v?esc(v):'<span class="sp-unk">Not in our data</span>'})})})();
// v5.68: the small See more under the key tags shows the rest of the checklist's values (and Show less hides them)
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.sp-fmore');if(!b)return;var l=document.getElementById(b.getAttribute('aria-controls'));if(!l)return;
var o=!l.classList.contains('open');l.classList.toggle('open',o);b.setAttribute('aria-expanded',String(o));b.textContent=o?'Show less':'See more';});
// v4.81: ?embed=map shows only the range map (with See states / See cities and the list of countries), for the 3D viewer's "See countries" panel
(function(){if(!/[?&]embed=map(&|$)/.test(location.search))return;var r=document.getElementById('range');if(!r)return;var de=document.documentElement;de.classList.add('sp-embed');
for(var n=r;n&&n!==document.body;n=n.parentNode)[].forEach.call(n.parentNode.children,function(c){if(c!==n&&c.tagName!=='SCRIPT'&&c.tagName!=='TEMPLATE')c.style.display='none'});
var mh=[].filter.call(r.querySelectorAll(':scope>h3'),function(h){return /^Map/.test(h.textContent)})[0];if(mh)for(var k=r.firstElementChild;k&&k!==mh.nextElementSibling;k=k.nextElementSibling)k.style.display='none';
var b=document.createElement('base');b.target='_blank';document.head.appendChild(b);var st=document.createElement('style');
st.textContent='html.sp-embed body>*:not(main){display:none!important}html.sp-embed body{margin:0;padding:8px 10px 12px;min-width:0}html.sp-embed main,html.sp-embed article{margin:0;padding:0;max-width:none;width:auto}html.sp-embed #range{margin:0;padding:0;border:0;box-shadow:none;background:none}html.sp-embed #range>h2{font-size:17px;margin:0 0 6px}html.sp-embed #range h3{margin:10px 0 4px}html.sp-embed .sp-map{max-height:none}';
document.head.appendChild(st)})();
(function(){function nf(t){if(!t||t.tagName!=='IMG'||t.dataset.nf)return;if(t.dataset.fb){var fb=t.dataset.fb;t.removeAttribute('data-fb');t.removeAttribute('srcset');t.src=fb;return}t.dataset.nf=1;var d=document.createElement('span');d.className='sl-nophoto';d.setAttribute('role','img');d.setAttribute('aria-label',t.alt||'Photo unavailable');d.textContent='Photo unavailable';if(t.width&&t.height)d.style.aspectRatio=t.width+'/'+t.height;t.replaceWith(d)}
window.addEventListener('error',function(e){nf(e.target)},true);[].forEach.call(document.images,function(i){if(i.complete&&!i.naturalWidth&&i.getAttribute('src'))nf(i)})})();
(function(){
var m=document.querySelector('.sp-map');
if(m){(function(run){if(!('IntersectionObserver' in window)||/[?&]embed=map/.test(location.search)||location.hash)return run();var io=new IntersectionObserver(function(es){if(es.some(function(e){return e.isIntersecting})){io.disconnect();run()}},{rootMargin:'900px 0px'});io.observe(m)})(function(){fetch('world.svg').then(function(r){if(!r.ok)throw 0;return r.text()}).then(function(t){m.innerHTML=t;var s=m.querySelector('svg'),NS='http://www.w3.org/2000/svg';
s.removeAttribute('width');s.removeAttribute('height');s.setAttribute('preserveAspectRatio','xMidYMid meet');s.setAttribute('aria-hidden','true');
[['intro','in'],['codes','on'],['unc','un']].forEach(function(a){(m.dataset[a[0]]||'').split(' ').forEach(function(c){var p=c&&s.getElementById('c-'+c);if(p){p.setAttribute('class',a[1]);s.appendChild(p)}})});var mk=document.createComment('states');s.appendChild(mk);
var tp=document.querySelector('template.sp-ishapes');if(tp&&tp.innerHTML.trim()){var g=new DOMParser().parseFromString('<svg xmlns="'+NS+'">'+tp.innerHTML+'</svg>','image/svg+xml').documentElement;[].slice.call(g.childNodes).forEach(function(n){s.appendChild(document.importNode(n,true))})}
var dots=[];(m.dataset.dots||'').split(' ').forEach(function(d){var q=d.split(',');if(q.length<3)return;var c=document.createElementNS(NS,'circle');c.setAttribute('cx',q[0]);c.setAttribute('cy',q[1]);c.setAttribute('class',q[2]);c._s=+q[3]||0;s.appendChild(c);dots.push(c)});
var W=1440,HH=720,V=function(a){return(a||'0 0 1440 720').split(' ').map(Number)},f=V(m.dataset.view),v={x:0,y:0,w:W,h:HH},minW=Math.max(80,f[2]),maxW=W,A=.5;
function asp(){var w=m.clientWidth,h=m.clientHeight;A=w&&h?h/w:.5}
function draw(){asp();v.w=Math.min(maxW,Math.max(minW,v.w));v.h=v.w*A;
if(v.h>HH&&v.w>=maxW){v.x=0;v.y=(HH-v.h)/2}else{v.x=Math.min(W-v.w,Math.max(0,v.x));v.y=v.h>=HH?(HH-v.h)/2:Math.min(HH-v.h,Math.max(0,v.y))}
s.setAttribute('viewBox',v.x+' '+v.y+' '+v.w+' '+v.h);var k=v.w/Math.max(1,m.clientWidth);dots.forEach(function(c){c.setAttribute('r',(4*k).toFixed(3));c.style.display=c._s/k>12?'none':''})}
function fit(){asp();var w=f[2],h=f[3],cx=f[0]+w/2,cy=f[1]+h/2;if(h>w*A)w=h/A;w=Math.min(maxW,Math.max(minW,w));v.w=w;v.h=w*A;v.x=cx-w/2;v.y=cy-v.h/2;draw()}
var rw=m.clientWidth;window.addEventListener('resize',function(){if(m.clientWidth!==rw){rw=m.clientWidth;fit()}});fit();
var sb=document.querySelector('.sp-stbtn'),sl=document.querySelector('.sp-states'),sg=null,off=[],busy=0,st=[];try{st=JSON.parse(m.dataset.st||'[]')}catch(e){}
if(sb)sb.addEventListener('click',function(){if(busy)return;var on=!sg;
if(!on){sg.remove();sg=null;[].forEach.call(document.querySelectorAll('.sp-inat'),function(e){e.remove()});var sh=document.querySelector('.sp-shade');if(sh)sh.remove();off.forEach(function(p){p[0].setAttribute('class',p[1])});off=[];f=V(m.dataset.view);fit();done(0);return}
busy=1;Promise.all(st.map(function(x){return fetch('prov/'+x[0]+'.json').then(function(r){return r.ok?r.json():{}}).catch(function(){return{}})})).then(function(J){busy=0;
sg=document.createElementNS(NS,'g');var mx=1,mn=1e9;st.forEach(function(x){if(x[1]==='on')(x[3]||[]).forEach(function(k){if(k>mx)mx=k;if(k<mn)mn=k})});if(mn>mx)mn=mx;
st.forEach(function(x,i){var n=0;x[2].forEach(function(nm,j){var d=J[i][nm];if(!d)return;var p=document.createElementNS(NS,'path');p.setAttribute('d',d);p.setAttribute('class',x[1]);
var k=(x[3]||[])[j]||0;if(x[1]==='on'&&mx>mn){var t=Math.sqrt((k-mn)/(mx-mn)),a=[184,226,170],b=[31,92,40];p.style.fill='rgb('+a.map(function(v,q){return Math.round(v+(b[q]-v)*t)}).join(',')+')'}
var tt=document.createElementNS(NS,'title');tt.textContent=((x[4]||[])[j]||nm).replace(/ \(\d+\)$/,'')+(k?': '+k+' snake species live here':'');p.appendChild(tt);sg.appendChild(p);n++});
var c=n&&s.getElementById('c-'+x[0]);if(c&&c.getAttribute('class')){off.push([c,c.getAttribute('class')]);c.removeAttribute('class')}});
s.insertBefore(sg,mk.nextSibling);f=V(m.dataset.sview);fit();done(1);
inat();var lg=document.querySelector('.sp-legend');if(lg&&mx>mn&&!document.querySelector('.sp-shade')){var e=document.createElement('span');e.className='sp-shade';e.innerHTML='<i class="sp-ramp"></i>Lighter: fewer snake species live there · darker: more';lg.appendChild(e)}})});
// countries with no state data on record: their states come from where it has actually been
// seen - iNaturalist's verified wild sightings, each one placed in the state it falls in
var ns=[];try{ns=JSON.parse(m.dataset.ns||'[]')}catch(e){}
function inat(){if(!ns.length||!sg)return;var sci=(document.querySelector('.sp-main')||{dataset:{}}).dataset.sci,my=sg,q=ns.slice(0,40),i=0,live=0,got=[];
var ul=sl&&sl.querySelector('.sp-where'),note=document.createElement('p');note.className='sp-note sp-inat';note.textContent='Looking up where it has been seen on iNaturalist...';if(sl)sl.appendChild(note);
function fin(){if(live||i<q.length)return;if(!got.length)note.textContent='No iNaturalist sightings to place in the other countries yet - they stay shaded whole.';else note.textContent='States and provinces marked from verified wild sightings on iNaturalist.'}
function one(){if(sg!==my)return;if(i>=q.length){fin();return}var x=q[i++];live++;
Promise.all([fetch('prov/'+x[0]+'.json').then(function(r){return r.ok?r.json():{}}),fetch('https://api.inaturalist.org/v1/observations?taxon_name='+encodeURIComponent(sci)+'&verifiable=true&captive=false&per_page=200&swlng='+x[1]+'&nelng='+x[2]+'&swlat='+x[3]+'&nelat='+x[4]).then(function(r){return r.ok?r.json():{}})]).then(function(R){live--;if(sg!==my)return;
var P=R[0]||{},pts=((R[1]||{}).results||[]).map(function(o){return o.geojson&&o.geojson.coordinates}).filter(Boolean),g=document.createElementNS(NS,'g'),names=[];
if(pts.length){sg.appendChild(g);Object.keys(P).forEach(function(nm){var p=document.createElementNS(NS,'path');p.setAttribute('d',P[nm]);p.setAttribute('class','on');g.appendChild(p);var k=0;
pts.forEach(function(c){var pt=s.createSVGPoint();pt.x=(c[0]+180)*4;pt.y=(90-c[1])*4;if(p.isPointInFill(pt))k++});
if(!k){p.remove();return}var nm2=nm.replace(/ \(\d+\)$/,''),t=document.createElementNS(NS,'title');t.textContent=nm2+': seen '+k+(k===1?' time':' times')+' on iNaturalist';p.appendChild(t);names.push(nm2)});
if(names.length){var c=s.getElementById('c-'+x[0]);if(c&&c.getAttribute('class')){off.push([c,c.getAttribute('class')]);c.removeAttribute('class')}got.push(x[5]);
if(ul){var li=document.createElement('li');li.className='sp-inat';li.innerHTML='<b></b> <span></span> <small class="sp-n">from iNaturalist sightings</small>';li.firstChild.textContent=x[5]+':';li.children[1].textContent=names.sort().join(', ');ul.appendChild(li)}}else g.remove()}
one();fin()},function(){live--;one();fin()})}
one();one();one()}
function done(o){sb.textContent=o?'Hide states & provinces':'Show states & provinces';sb.setAttribute('aria-pressed',o?'true':'false')}
var cz=null,cb=document.querySelector('.sp-ctbtn'),cl=document.querySelector('.sp-cities'),cg=null,cs=[];try{cs=JSON.parse(m.dataset.cities||'[]')}catch(e){}
if(cb)cb.addEventListener('click',function(){var on=!cg;
if(!on){cg.remove();cg=null;if(cz){f=cz[0];minW=cz[1];cz=null;fit()}}else{
if(cs.length){var X=cs.map(function(c){return(c[1]+180)*4}),Y=cs.map(function(c){return(90-c[0])*4}),x0=Math.min.apply(0,X),x1=Math.max.apply(0,X),y0=Math.min.apply(0,Y),y1=Math.max.apply(0,Y),
bw=Math.max((x1-x0)*1.5,110),bh=Math.max((y1-y0)*1.5,55);cz=[f,minW];f=[(x0+x1)/2-bw/2,(y0+y1)/2-bh/2,bw,bh];minW=Math.min(minW,110);fit()}
cg=document.createElementNS(NS,'g');var k=v.w/Math.max(1,m.clientWidth);cs.forEach(function(c){var d=document.createElementNS(NS,'circle');d.setAttribute('cx',((c[1]+180)*4).toFixed(1));d.setAttribute('cy',((90-c[0])*4).toFixed(1));d.setAttribute('r',(4.5*k).toFixed(2));d.setAttribute('class','ct');var t=document.createElementNS(NS,'title');t.textContent=c[2];d.appendChild(t);
// v4.80: click a city to see its name on the map
d.addEventListener('click',function(ev){ev.stopPropagation();var old=cg.querySelector('text.ctl');if(old)old.remove();[].forEach.call(cg.querySelectorAll('circle.on'),function(x){x.classList.remove('on')});d.classList.add('on');
var lb=document.createElementNS(NS,'text');lb.setAttribute('class','ctl');lb.setAttribute('x',(+d.getAttribute('cx')+7*k).toFixed(1));lb.setAttribute('y',(+d.getAttribute('cy')+4*k).toFixed(1));lb.setAttribute('font-size',(13*k).toFixed(2));lb.setAttribute('stroke-width',(3.5*k).toFixed(2));lb.textContent=c[2];cg.appendChild(lb)});cg.appendChild(d)});s.appendChild(cg)}
cb.textContent=on?'Hide cities':'See cities';cb.setAttribute('aria-pressed',on?'true':'false');if(cl)cl.classList.toggle('sp-open',on)});
}).catch(function(){})})}
[].forEach.call(document.querySelectorAll('.sp-all[data-all]'),function(b){b.addEventListener('click',function(){var l=b.previousElementSibling,o=!l.classList.contains('sp-open');l.classList.toggle('sp-open',o);b.textContent=o?'Show less':b.dataset.all;b.setAttribute('aria-expanded',o?'true':'false')})});
var im=document.querySelector('.sp-photo img');
// v6.79 (Eduardo, 8 Dec: "the species photos when you click them should open right away" / "you should be able to look around
// when you click a species photo"): it opens at once on the page's own copy (no animation), and the photo can be zoomed
// (pinch, scroll wheel, double-tap, + / -) and dragged to look around - the same controls as the photo viewer in the app
if(im){im.style.cursor='zoom-in';im.addEventListener('click',function(){var o=document.createElement('div');o.className='sp-lb';o.setAttribute('role','dialog');
o.setAttribute('aria-modal','true');o.setAttribute('aria-label','Photo of this snake: pinch, scroll or double-tap to zoom, drag to look around');
var fr=document.createElement('div');fr.className='sp-lb-f';var ar=(im.naturalWidth&&im.naturalHeight)?im.naturalWidth/im.naturalHeight:1.5;fr.style.setProperty('--ar',ar.toFixed(4));
var big=new Image();big.alt=im.alt;big.draggable=false;var s0=im.currentSrc||im.src;big.src=s0;fr.appendChild(big);
// F4: the page's own copy shows at once, then the large one, then the largest there is (the original, up to 2048 px)
if(/\/medium\./.test(s0)){var L=new Image();L.onload=function(){if(document.contains(big))big.src=L.src;var O=new Image();O.onload=function(){if(document.contains(big))big.src=O.src};O.src=s0.replace('/medium.','/original.')};L.src=s0.replace('/medium.','/large.')}
var zb=document.createElement('div');zb.className='sp-lb-z';zb.innerHTML='<button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="0" aria-label="Fit the photo">&#8635;</button>';
var hint=document.createElement('p');hint.className='sp-lb-h';hint.textContent='Pinch, scroll or double-tap to zoom · drag to look around';
var x=document.createElement('button');x.type='button';x.className='sp-lb-x';x.textContent='×';x.setAttribute('aria-label','Close');
o.appendChild(fr);o.appendChild(zb);o.appendChild(hint);o.appendChild(x);document.body.appendChild(o);try{x.focus({preventScroll:true})}catch(e){}
var Z={k:1,x:0,y:0},P={},last=null,pin=null,moved=false,tap=0;
function ap(an){var w=fr.clientWidth,h=fr.clientHeight,mx=(Z.k-1)*w/2,my=(Z.k-1)*h/2;Z.x=Math.max(-mx,Math.min(mx,Z.x));Z.y=Math.max(-my,Math.min(my,Z.y));
big.style.transition=an?'transform .18s ease-out':'none';big.style.transform='translate('+Z.x+'px,'+Z.y+'px) scale('+Z.k+')';fr.classList.toggle('zoomed',Z.k>1.01)}
function zt(k,cx,cy,an){k=Math.max(1,Math.min(6,k));var w=fr.clientWidth,h=fr.clientHeight,ox=cx-w/2,oy=cy-h/2;Z.x=ox-(ox-Z.x)*k/Z.k;Z.y=oy-(oy-Z.y)*k/Z.k;Z.k=k;ap(an)}
fr.addEventListener('pointerdown',function(e){try{fr.setPointerCapture(e.pointerId)}catch(_){}P[e.pointerId]=[e.clientX,e.clientY];moved=false;var ids=Object.keys(P);
if(ids.length===2){var a=P[ids[0]],b=P[ids[1]];pin={d:Math.hypot(a[0]-b[0],a[1]-b[1]),k:Z.k}}last=[e.clientX,e.clientY]});
fr.addEventListener('pointermove',function(e){if(!P[e.pointerId])return;P[e.pointerId]=[e.clientX,e.clientY];var ids=Object.keys(P),r=fr.getBoundingClientRect();
if(ids.length===2&&pin){var a=P[ids[0]],b=P[ids[1]];zt(pin.k*Math.hypot(a[0]-b[0],a[1]-b[1])/pin.d,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top,false);moved=true}
else if(ids.length===1&&last&&Z.k>1){Z.x+=e.clientX-last[0];Z.y+=e.clientY-last[1];ap(false);if(Math.abs(e.clientX-last[0])+Math.abs(e.clientY-last[1])>1)moved=true}last=[e.clientX,e.clientY]});
function up(e){delete P[e.pointerId];if(Object.keys(P).length<2)pin=null;if(!moved&&e.type==='pointerup'){var n=Date.now(),r=fr.getBoundingClientRect();
if(n-tap<320){if(Z.k>1.01){Z.k=1;Z.x=0;Z.y=0;ap(true)}else zt(2.5,e.clientX-r.left,e.clientY-r.top,true);tap=0}else tap=n}}
fr.addEventListener('pointerup',up);fr.addEventListener('pointercancel',up);
fr.addEventListener('wheel',function(e){e.preventDefault();var r=fr.getBoundingClientRect();zt(Z.k*(e.deltaY<0?1.18:1/1.18),e.clientX-r.left,e.clientY-r.top,false)},{passive:false});
zb.addEventListener('click',function(e){var b=e.target.closest('[data-z]');if(!b)return;var z=b.getAttribute('data-z');if(z==='0'){Z.k=1;Z.x=0;Z.y=0;ap(true)}else zt(Z.k*(z==='in'?1.6:1/1.6),fr.clientWidth/2,fr.clientHeight/2,true)});
function close(){o.remove();document.removeEventListener('keydown',k);try{im.focus({preventScroll:true})}catch(e){}}function k(e){if(e.key==='Escape'){close();return}if(e.altKey||e.ctrlKey||e.metaKey)return;var zz=function(v){var q=zb.querySelector('[data-z="'+v+'"]');if(q)q.click()};if(e.key==='+'||e.key==='='){e.preventDefault();zz('in')}else if(e.key==='-'||e.key==='_'){e.preventDefault();zz('out')}else if(e.key==='0'){e.preventDefault();zz('0')}else if(e.key==='Tab'){var f=[].slice.call(o.querySelectorAll('button'));var i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&(i<0||i===f.length-1)){e.preventDefault();f[0].focus()}}}
o.addEventListener('click',function(e){if(e.target===o||e.target===x||e.target===hint)close()});document.addEventListener('keydown',k)})}
// no photo built in: find one now - only its best sighting marked Alive (never a dead snake; never a map,
// range map or drawing)
var nf=document.querySelector('.sp-nophoto:not(.sp-fossilfig)'),sm=document.querySelector('.sp-main[data-sci]');
if(nf&&sm){var sci=sm.dataset.sci,API='https://api.inaturalist.org/v1/';
function bad(u){var f='';try{f=decodeURIComponent(String(u).split('?')[0].split('/').pop())}catch(e){f=String(u)}return !u||/map|range|distrib|locat|verbreit|carte|mapa|karte|areal|zone|world|globe/i.test(f)||(/wiki(pedia|media)/.test(u)&&/\.(svg|png|gif)\b/i.test(f))}
function J(u){return fetch(u).then(function(r){return r.ok?r.json():null})}
// photo licence rule (tools/licence/policy.py): only iNaturalist photos licensed CC0 or CC BY - never NC, SA, ND,
// 'all rights reserved' or no licence
var LIC='cc0,cc-by';
function okLic(c){c=String(c||'').toLowerCase();return c==='cc0'||c==='cc-by'}
// the credit: Photo: <creator> · iNaturalist (the observation) · CC BY 4.0 (its deed) - iNaturalist's codes are its 4.0 deeds (CC0 1.0)
function cred(ph,who,obs){var c=String(ph.license_code||'').toLowerCase(),f=document.createDocumentFragment(),a=function(h,t,r){var e=document.createElement('a');e.href=h;e.textContent=t;e.rel=r||'noopener';return e},T=function(t){f.appendChild(document.createTextNode(t))};
T('Photo: '+(ph.attribution_name||who||'iNaturalist user')+' · ');f.appendChild(a(obs,'iNaturalist'));T(' · ');
f.appendChild(c==='cc0'?a('https://creativecommons.org/publicdomain/zero/1.0/','CC0 1.0','license noopener'):a('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0','license noopener'));T(' · Resized');return f}
function show(url,credit,via){if(!url||bad(url))return false;var f=document.createElement('figure');f.className='sp-photo';
var i=new Image();i.src=url;i.alt='Photo of '+sci;i.width=500;i.height=333;var c=document.createElement('figcaption');c.appendChild(credit);
f.appendChild(i);f.appendChild(c);nf.replaceWith(f);return true}
J(API+'taxa?per_page=10&is_active=true&q='+encodeURIComponent(sci)).then(function(d){
var t=d&&(d.results||[]).filter(function(x){return (x.name||'').toLowerCase()===sci.toLowerCase()})[0];
return (t?J(API+'observations?photos=true&quality_grade=research&term_id=17&term_value_id=18&order_by=votes&per_page=5&photo_license='+LIC+'&taxon_id='+t.id):Promise.resolve(null)).then(function(o){
// (photos SnakeList took out on purpose - eating, dead or hurt - are never found again: NOSHOW, tools/photo-audit.md)
var NOSHOW={"686444096": 1, "361861740": 1, "469163756": 1, "413023143": 1, "446866738": 1, "59701035": 1, "393889698": 1, "2500021": 1, "3940328": 1, "5663857": 1, "12893774": 1, "14353209": 1, "15174391": 1, "15506653": 1, "15579254": 1, "17630616": 1, "22738427": 1, "30422494": 1, "32428017": 1, "39634857": 1, "43550065": 1, "48535540": 1, "50907365": 1, "57282831": 1, "58367568": 1, "58626490": 1, "63450698": 1, "63623788": 1, "65586345": 1, "72180698": 1, "75319050": 1, "75460313": 1, "76499495": 1, "78138111": 1, "78320721": 1, "82874579": 1, "91777896": 1, "92823438": 1, "93217880": 1, "99076454": 1, "102008207": 1, "102013840": 1, "102416341": 1, "104733233": 1, "108004209": 1, "108380661": 1, "111995833": 1, "113593960": 1, "116873929": 1, "124330186": 1, "132961836": 1, "140657095": 1, "141104787": 1, "147843330": 1, "152500405": 1, "156516382": 1, "158587866": 1, "159032407": 1, "161417360": 1, "166300195": 1, "169375816": 1, "171759354": 1, "180846746": 1, "181996066": 1, "189814790": 1, "199048050": 1, "199332026": 1, "205570775": 1, "209822028": 1, "214515881": 1, "230128492": 1, "235065815": 1, "235741752": 1, "238631114": 1, "244225558": 1, "244286056": 1, "246258085": 1, "252237198": 1, "258362561": 1, "261272801": 1, "261686695": 1, "262459432": 1, "263306130": 1, "263311619": 1, "271864184": 1, "285564953": 1, "288830993": 1, "292873906": 1, "296712758": 1, "299751905": 1, "306237139": 1, "315805120": 1, "318759653": 1, "319120983": 1, "322136687": 1, "322956673": 1, "323206572": 1, "325793722": 1, "327344592": 1, "330037609": 1, "331603035": 1, "340554508": 1, "341006343": 1, "343059921": 1, "345807677": 1, "350251401": 1, "362542529": 1, "368196842": 1, "374089566": 1, "376711168": 1, "379279365": 1, "383631360": 1, "392685106": 1, "395656095": 1, "395682968": 1, "397835094": 1, "398020641": 1, "399119664": 1, "403481924": 1, "403651426": 1, "406102816": 1, "412158001": 1, "415009859": 1, "415147067": 1, "415200594": 1, "416803214": 1, "416928767": 1, "433395259": 1, "435429882": 1, "442658671": 1, "443191300": 1, "443527039": 1, "445290286": 1, "446286084": 1, "446563406": 1, "451654051": 1, "452668550": 1, "454683289": 1, "457515605": 1, "457894537": 1, "462634705": 1, "465618093": 1, "466393257": 1, "467127622": 1, "468324959": 1, "476634131": 1, "481528973": 1, "484161957": 1, "486676547": 1, "502398341": 1, "502690058": 1, "507234848": 1, "507423766": 1, "508749601": 1, "511271012": 1, "516567716": 1, "521031390": 1, "521161058": 1, "524050868": 1, "524562980": 1, "538614746": 1, "559670341": 1, "562441620": 1, "569682807": 1, "577370265": 1, "577828410": 1, "581588224": 1, "590119305": 1, "591863104": 1, "592185495": 1, "592674264": 1, "596955894": 1, "602420565": 1, "605144102": 1, "613439189": 1, "627646154": 1, "632338163": 1, "635372007": 1, "636572659": 1, "637800269": 1, "641313886": 1, "655827225": 1, "674843960": 1, "677889602": 1, "678510907": 1, "679868545": 1, "683426038": 1, "693364860": 1, "696988952": 1, "702439178": 1, "705119976": 1, "710893141": 1, "715095978": 1, "716066142": 1, "720988555": 1, "743123790": 1, "744065381": 1, "747454547": 1, "747646848": 1, "752928394": 1, "756280123": 1, "767380427": 1, "768913944": 1, "773556847": 1, "776989248": 1};var r=o&&(o.results||[]).filter(function(x){return x.photos&&x.photos[0]&&okLic(x.photos[0].license_code)&&!NOSHOW[x.photos[0].id]})[0];
if(r&&show(r.photos[0].url.replace('/square.','/medium.'),cred(r.photos[0],r.user&&(r.user.name||r.user.login),r.uri||'https://www.inaturalist.org/observations/'+r.id),'iNaturalist'))return true;
// photo pass (Nov 2026): no fallback to iNaturalist's species photo or Wikipedia's picture - for rare species those were
// often a dead or preserved (museum) snake; an honest "no photo" is better than a dead snake
return false})}).catch(function(){})}
var main=document.querySelector('.sp-main[data-sci]'),w=document.getElementById('sp-wiki');
if(main&&w){fetch('https://en.wikipedia.org/api/rest_v1/page/summary/'+encodeURIComponent(main.dataset.sci.replace(/ /g,'_'))).then(function(r){return r.ok?r.json():null}).then(function(d){
if(!d||!d.extract||d.type==='disambiguation')return;
// a redirect can lead to another species' article (an old name now part of it): only show text that names this species
var ep=main.dataset.sci.split(' ')[1];if(ep&&d.extract.toLowerCase().indexOf(ep.toLowerCase())<0)return;var p=document.createElement('p');p.textContent=d.extract;w.appendChild(p);
var s=document.createElement('p');s.className='src';s.innerHTML='From <a href="'+d.content_urls.desktop.page+'" rel="noopener" target="_blank">Wikipedia</a> (CC BY-SA)';w.appendChild(s)}).catch(function(){})}
})();// a numbered citation, or a link to a place inside closed details (references, states): open it first
function opn(h){var t=h&&h.charAt(0)==='#'&&document.getElementById(h.slice(1));if(!t)return;for(var e=t.parentNode;e&&e!==document;e=e.parentNode)if(e.tagName==='DETAILS')e.open=true}
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="#"]');if(a)opn(a.getAttribute('href'))});opn(location.hash);

(function(){var b=document.querySelector('.sp-realbtn'),m=document.querySelector('.sp-main[data-sci]');if(!b||!m)return;
var sci=m.dataset.sci,sid=m.dataset.id,name=(document.querySelector('h1')||{}).textContent||sci,dlg=null,me=document.currentScript&&document.currentScript.src||location.href;
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function lic(c){c=String(c||'').toLowerCase();return c==='cc0'?'CC0':c.replace(/^cc-/,'CC ').toUpperCase()}
function size(){var lo=+m.dataset.lenlo,hi=+m.dataset.lenhi;if(!hi)return null;var W=340,P=1.7,s=Math.min((W-40)/(hi+0.55),74),NS='http://www.w3.org/2000/svg',ph=P*s,H=Math.max(ph+46,128),g=H-26;
var svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');
svg.setAttribute('aria-label',name+': about '+rng(lo,hi)+' long, next to a person 1.70 m tall');
function a(t,o,p){var e=document.createElementNS(NS,t);for(var k in o)e.setAttribute(k,o[k]);(p||svg).appendChild(e);return e}
var px=14+0.2*s,hr=Math.max(3,0.11*s),x0=px+0.2*s+18,th=Math.max(5,Math.min(12,0.06*s)),y=g-th/2-1;
a('line',{x1:6,y1:g,x2:W-6,y2:g,'class':'gr'});
a('circle',{cx:px,cy:g-ph+hr,r:hr,'class':'pp'});a('path',{d:'M'+(px-0.2*s)+' '+g+'L'+(px-0.13*s)+' '+(g-ph*0.52)+'L'+(px-0.2*s)+' '+(g-ph*0.82)+'Q'+px+' '+(g-ph*0.9)+' '+(px+0.2*s)+' '+(g-ph*0.82)+'L'+(px+0.13*s)+' '+(g-ph*0.52)+'L'+(px+0.2*s)+' '+g+'Z','class':'pp'});
var t=a('text',{x:px,y:g+16,'text-anchor':'middle'});t.textContent='1.70 m';
var st=[0.1,0.25,0.5,1,2].filter(function(v){return v*s>=34})[0]||2;
for(var v=0;v<=hi+1e-9;v+=st){a('line',{x1:x0+v*s,y1:g,x2:x0+v*s,y2:g+4,'class':'gr'});var tk=a('text',{x:x0+v*s,y:g+16,'text-anchor':'middle','class':'tk'});tk.textContent=v?fmt(v):'0'}
function body(L,c){var hl=Math.min(th*1.7,L/3),tl=Math.min(L*0.35,th*6),h=th/2;if(L<th*2)return a('rect',{x:x0,y:y-h,width:Math.max(L,1),height:th,rx:h,'class':c});
return a('path',{d:'M'+x0+' '+y+'L'+(x0+tl)+' '+(y-h)+'L'+(x0+L-hl)+' '+(y-h)+'C'+(x0+L-hl*0.4)+' '+(y-h*1.5)+' '+(x0+L)+' '+(y-h)+' '+(x0+L)+' '+y+'C'+(x0+L)+' '+(y+h)+' '+(x0+L-hl*0.4)+' '+(y+h*1.5)+' '+(x0+L-hl)+' '+(y+h)+'L'+(x0+tl)+' '+(y+h)+'Z','class':c})}
if(hi>lo)body(hi*s,'sn2');body(lo*s,'sn');if(lo*s>=th*2)a('circle',{cx:x0+lo*s-Math.min(th*1.7,lo*s/3)*0.45,cy:y-th*0.18,r:Math.max(1,th*0.13),'class':'eye'});
var t2=a('text',{x:Math.min(Math.max(x0+hi*s/2,x0+30),W-50),y:y-th/2-7,'text-anchor':'middle','class':'ln'});t2.textContent=rng(lo,hi);
return svg}
function photo3d(){var pf=document.querySelector('.sp-photo img'),pc=document.querySelector('.sp-photo figcaption');if(!pf)return null;var fb=pf.getAttribute('data-fb');return{src:pf.currentSrc||pf.src,fb:fb?new URL(fb,location.href).href:'',alt:pf.alt,credit:pc?pc.innerHTML:''}}
function fmt(v){return v<1?Math.round(v*100)+' cm':(Math.round(v*100)/100)+' m'}
function rng(lo,hi){if(lo===hi)return fmt(hi);if(lo>=1)return (Math.round(lo*100)/100)+'–'+fmt(hi);if(hi<1)return Math.round(lo*100)+'–'+fmt(hi);return fmt(lo)+'–'+fmt(hi)}
// the model profiles and the viewer code are fetched only when the viewer is opened
var models=null,modP=null,viewer=null,tabs,p3d,pph,host,about,note,stat,grid,got=0,busy=0,toTop=0;
function getModels(){if(models)return Promise.resolve(models);return fetch(new URL('3d/models.json',me).href).then(function(r){if(!r.ok)throw new Error('models '+r.status);return r.json()}).then(function(d){models=d;return d})}
var tries=0;function getViewer(){if(!modP){var imp,q=tries++?'?r='+tries:'';try{imp=new Function('u','return import(u)')}catch(e){return Promise.reject(e)}
modP=Promise.all([imp(new URL('3d/three.module.min.js'+q,me).href),imp(new URL('3d/viewer.js'+q,me).href)]).then(function(r){r[1].useThree(r[0]);return r[1]}).catch(function(e){modP=null;throw e})}return modP}
function gl(){try{var c=document.createElement('canvas');return !!(window.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')))}catch(e){return false}}
function open(){if(!dlg)build();if(dlg.showModal){if(!dlg.open)dlg.showModal()}else dlg.setAttribute('open','');document.documentElement.style.overflow='hidden';document.body.style.overflow='hidden';start()}
function close(){if(dlg.close)dlg.close();else{dlg.removeAttribute('open');closed()}}
function closed(){document.documentElement.style.overflow='';document.body.style.overflow='';if(viewer){viewer.dispose();viewer=null}busy=0;
if(toTop){toTop=0;try{b.focus({preventScroll:true})}catch(e){}window.scrollTo(0,0)}else b.focus();if(location.hash==='#real')history.replaceState(null,'',location.pathname+location.search)}
// the 3D tab is folded away, not hidden (display:none), while Information shows: the viewer keeps its size, so
// nothing resizes or refits the camera, and the snake is seen from the same angle and zoom on coming back
function pick(which){var is3=which==='3d';tabs[0].setAttribute('aria-selected',is3);tabs[1].setAttribute('aria-selected',!is3);tabs[0].tabIndex=is3?0:-1;tabs[1].tabIndex=is3?-1:0;
p3d.classList.toggle('sp-rl-off',!is3);if(is3)p3d.removeAttribute('aria-hidden');else p3d.setAttribute('aria-hidden','true');if('inert' in p3d)p3d.inert=!is3;pph.hidden=is3;if(!is3)load()}
function msg(t,retry,photos){host.innerHTML='';var d=el('div','sp3d-msg');d.setAttribute('role','alert');d.appendChild(el('p','',t));if(retry){var r=el('button','sp-btn sp-btn2','Retry');r.type='button';r.addEventListener('click',start);d.appendChild(r)}
if(photos){var q=el('button','sp-btn sp-btn2','See information instead');q.type='button';q.addEventListener('click',function(){pick('ph');tabs[1].focus()});d.appendChild(q)}host.appendChild(d)}
function start(){if(viewer||busy)return;busy=1;host.innerHTML='';var ld=el('div','sp3d-msg sp3d-loading');ld.setAttribute('role','status');ld.appendChild(el('span','sp3d-spin'));ld.appendChild(el('p','','Loading\u2026'));host.appendChild(ld);
getModels().then(function(d){var p=d&&d.species&&d.species[sid];
if(!p){busy=0;nomodel();return}
fillAbout(p);
if(!gl()){busy=0;msg('This browser or device cannot show 3D graphics (WebGL is turned off or not supported), so the 3D model cannot be shown. The information about it is still there.',false,true);return}
return getViewer().then(function(mod){if(!dlg.open&&!dlg.hasAttribute('open')){busy=0;return}host.innerHTML='';
try{viewer=mod.mount(host,{profile:p,id:sid,name:name,testing:!!window.SL_3D_TEST,head:document.getElementById('sp-rl-h'),photo:photo3d,mapUrl:location.pathname+'?embed=map',len:{lo:+m.dataset.lenlo||0,hi:+m.dataset.lenhi||0,txt:m.dataset.lentxt||'',src:m.dataset.lensrc||''}});anat()}catch(e){viewer=null;busy=0;msg(e&&e.message==='webgl'?'The 3D view could not start on this device (WebGL is not available). The information about it is still there.':'The 3D view could not start.',true,true);return}busy=0})})
.catch(function(){busy=0;msg(navigator.onLine===false?'You seem to be offline, and the 3D viewer has not been downloaded yet.':'The 3D viewer could not be loaded just now.',true,true)})}
function nomodel(){tabs[0].parentNode.hidden=true;p3d.hidden=true;pph.hidden=false;note.hidden=false;load()}
function fillAbout(p){if(about.dataset.done)return;about.dataset.done=1;var s=el('summary','','About this model and its sources');about.appendChild(s);
if(p.auto){var x=p.auto.x||'';about.appendChild(el('p','',x.indexOf('f')>=0?'A reconstruction of how this fossil snake may have looked alive: built like its closest living relatives (body, head, scales, colours and markings), at the size estimated from its fossil bones. Fossils keep no colour, so the colours are those of its living relatives.':'A model generated by SnakeList: the body shape, head and scales of its family, '+(x.indexOf('l')>=0?'a typical size for its group, ':'its recorded size, ')+(x.indexOf('g')>=0?'and colours that are a guess for its group (SnakeList has no photo of it yet).':'and colours and markings taken from its SnakeList photo and its name.')+' It is not a scan of a real snake, and individual snakes vary.'));return}
about.appendChild(el('p','','A reconstruction built by SnakeList from the sources below: body proportions, head shape, scale rows and keels, colours and markings of a typical adult. It is not a scan of a real snake, and individual snakes vary.'));
if(p.scene&&p.scene.basis)about.appendChild(el('p','','Surroundings: '+p.scene.basis));var ul=el('ul');(p.refs||[]).forEach(function(r){var li=el('li'),a=el('a','',r.t);a.href=r.acct?'#sources':r.u;if(!r.acct){a.rel='noopener';a.target='_blank'}else a.addEventListener('click',close);li.appendChild(a);ul.appendChild(li)});about.appendChild(ul)}
function build(){var D={};try{var dn=document.querySelector('.sp-info-data');if(dn)D=JSON.parse(dn.textContent)||{}}catch(e){D={}}
dlg=el('dialog','sp-rl');dlg.setAttribute('aria-labelledby','sp-rl-h');var inn=el('div','sp-rl-in'),hd=el('div','sp-rl-hd'),h=el('h2','','');h.appendChild(el('span','sp-rl-nm',name));if(D.sci&&D.sci!==name){h.appendChild(document.createTextNode(' '));h.appendChild(el('i','sp-rl-sci',D.sci))}h.id='sp-rl-h';
var x=el('button','sp-rl-x','×');x.type='button';x.setAttribute('aria-label','Close');x.addEventListener('click',close);hd.appendChild(h);hd.appendChild(x);inn.appendChild(hd);
var tl=el('div','sp-rl-tabs');tl.setAttribute('role','tablist');tl.setAttribute('aria-label','View');tabs=[el('button','sp-rl-tab','3D model'),el('button','sp-rl-tab','Information')];
tabs.forEach(function(t,i){t.type='button';t.setAttribute('role','tab');t.id='sp-rl-t'+i;t.setAttribute('aria-controls','sp-rl-p'+i);t.addEventListener('click',function(){pick(i?'ph':'3d')});
t.addEventListener('keydown',function(e){if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();var j=1-i;pick(j?'ph':'3d');tabs[j].focus()}});tl.appendChild(t)});inn.appendChild(tl);
p3d=el('section','sp-rl-p');p3d.id='sp-rl-p0';p3d.setAttribute('role','tabpanel');p3d.setAttribute('aria-labelledby','sp-rl-t0');host=el('div','sp3d-host');p3d.appendChild(host);about=el('details','sp3d-about');p3d.appendChild(about);inn.appendChild(p3d);
pph=el('section','sp-rl-p');pph.id='sp-rl-p1';pph.setAttribute('role','tabpanel');pph.setAttribute('aria-labelledby','sp-rl-t1');pph.hidden=true;
note=el('p','sp3d-none','No accurate 3D model of this snake exists yet. SnakeList only shows a 3D model when it can be built from reliable descriptions and photos of the species, so here is what SnakeList knows about it instead.');note.hidden=true;pph.appendChild(note);
var top=el('div','sp-rl-top'),c2=el('div','sp-rl-sum');
var pf=document.querySelector('.sp-photo img'),pc=document.querySelector('.sp-photo figcaption');if(pf){var f0=el('figure','sp-rl-own'),im=new Image();im.src=pf.getAttribute('data-fb')||pf.src;im.alt=pf.alt;im.width=540;im.height=360;f0.appendChild(im);if(pc)f0.appendChild(pc.cloneNode(true));top.appendChild(f0)}else top.className+=' sp-rl-top1';
top.appendChild(c2);pph.appendChild(top);info(c2,top,pph,D);
var fb=el('div','sp-rl-fullrow'),fu=el('button','sp-btn sp-rl-full','Read the full page about '+(D.sci?'the ':'')+name);fu.type='button';fu.addEventListener('click',function(){toTop=1;close()});fb.appendChild(fu);
fb.appendChild(el('span','sp-note','with every fact’s sources listed.'));pph.appendChild(fb);
inn.appendChild(pph);pick('3d');
dlg.appendChild(inn);document.body.appendChild(dlg);dlg.addEventListener('click',function(e){if(e.target===dlg)close()});dlg.addEventListener('close',closed)}
function load(){}
// the Information tab: only what this page already says (the data block written with the page)
// (the page's data block: desc, quick [[key, label, text]], fun, rec [{t, l?}], recsrc, more [{id, h, p, src}] -
// written by build_species.py; anything without data is simply not there)
function srcs(w,L){if(!L||!L.length)return;var p=el('p','sp-rl-src',L.length>1?'Sources: ':'Source: ');L.forEach(function(s,i){if(i)p.appendChild(document.createTextNode(', '));if(s[1]){var a=el('a','',s[0]);a.href=s[1];a.rel='noopener';a.target='_blank';p.appendChild(a)}else p.appendChild(document.createTextNode(s[0]))});w.appendChild(p)}
function para(x,tag){var p=el(tag||'p');if(x.l)p.appendChild(el('b','',x.l+(/\?$/.test(x.l)?' ':': ')));p.appendChild(document.createTextNode(x.t));return p}
var nMore=0;
function info(w,top,box,D){if(D.desc)w.appendChild(el('p','sp-rl-desc',D.desc));
if(D.limited)w.appendChild(el('p','sp-note','Little is known about this species: only a few published studies describe it.'));
if(D.quick&&D.quick.length){var dl=el('dl','sp-rl-q');D.quick.forEach(function(q){var d=el('div','sp-rl-q-'+q[0]),dd=el('dd','',q[2]);d.appendChild(el('dt','',q[1]));
// the size picture right beside the length it shows (only for a length from a reviewed account)
var sv=q[0]==='len'&&size();if(sv){var f=el('figure','sp-rl-size');f.appendChild(sv);var cap=el('figcaption','sp-note','Drawn stretched out, next to a person 1.70 m tall.'),src=m.dataset.lensrc;
if(src){var s2=src.split('|');cap.appendChild(document.createTextNode(' Length: '));if(s2[1]){var aa=el('a','',s2[0]);aa.href=s2[1];aa.rel='noopener';aa.target='_blank';cap.appendChild(aa)}else cap.appendChild(document.createTextNode(s2[0]));cap.appendChild(document.createTextNode('.'))}
f.appendChild(cap);dd.appendChild(f)}
if(q[3]&&q[3].length&&!sv)srcs(dd,q[3]);d.appendChild(dd);dl.appendChild(d)});w.appendChild(dl)}
if(D.fun&&D.fun.length)w.appendChild(para({l:'Did you know?',t:D.fun[0]},'p')).className='sp-rl-fun';
// How to recognise it: things to check in the photo, or on the model when it is turned around
if(D.rec&&D.rec.length){var s=el('div','sp-rl-rec'),hh=el('h3','','How to recognise it');hh.id='sp-rl-rech';s.appendChild(hh);
s.appendChild(el('p','sp-rl-hint','Look for these in the photo, or on the 3D model as you turn it around.'));var ul=el('ul');D.rec.forEach(function(x){ul.appendChild(para(x,'li'))});s.appendChild(ul);srcs(s,D.recsrc);top.appendChild(s)}
// Habitat, Behaviour, Life cycle, Teeth: closed until tapped
if(D.more&&D.more.length){var mw=el('div','sp-rl-mores');D.more.forEach(function(x){var i=nMore++,sec=el('div','sp-rl-more'),h3=el('h3'),bt=el('button','sp-rl-mb'),body=el('div','sp-rl-mbody');
bt.type='button';bt.id='sp-rl-mb'+i;bt.setAttribute('aria-expanded','false');bt.setAttribute('aria-controls','sp-rl-m'+i);bt.appendChild(el('span','',x.h));h3.appendChild(bt);sec.appendChild(h3);
body.id='sp-rl-m'+i;body.hidden=true;body.setAttribute('role','region');body.setAttribute('aria-labelledby',bt.id);(x.p||[]).forEach(function(y){body.appendChild(para(y))});srcs(body,x.src);sec.appendChild(body);
bt.addEventListener('click',function(){var o=bt.getAttribute('aria-expanded')!=='true';bt.setAttribute('aria-expanded',String(o));body.hidden=!o});mw.appendChild(sec)});box.appendChild(mw)}}
b.addEventListener('click',open);var ab=document.querySelector('.sp-anatbtn'),wantA=0;function anat(){if(!wantA)return;var x=document.querySelector('.sp3d-wrap .sp3d-b[title^="Show the parts"]');if(x){wantA=0;if(x.getAttribute('aria-pressed')!=='true')setTimeout(function(){x.click()},300)}}if(ab)ab.addEventListener('click',function(){wantA=1;open();anat()});if(location.hash==='#real')open();window.addEventListener('hashchange',function(){if(location.hash==='#real')open()})})();

(function(){var T={'3d':{v:480,sel:'.sp-realbtn,.sp-anatbtn,.sp-rl'}},V=719,d=document.documentElement;try{var a=+localStorage.getItem('sl-ver-n');if(a>V)V=a}catch(e){}
Object.keys(T).forEach(function(k){var seen=0;try{seen=localStorage.getItem('sl-new-seen-'+k)}catch(e){}if(V&&V<T[k].v+20&&!seen)d.classList.add('sl-new-'+k);
document.addEventListener('click',function(e){if(!d.classList.contains('sl-new-'+k)||!e.target.closest||!e.target.closest(T[k].sel))return;try{localStorage.setItem('sl-new-seen-'+k,'1')}catch(x){}d.classList.remove('sl-new-'+k)},true)})})();

// Text size (copied from the app by build_species.py)
(function () {
      if (window.SL_TS) return;
      var D = document, de = D.documentElement, KEY = "sl-text-size", on = false, seen = typeof WeakSet == "function" ? new WeakSet() : null, tf = 1;
      var STEPS = [[85, "Extra Small"], [90, "Small"], [100, "Medium"], [115, "Large"], [130, "Extra Large"]];
      function get() { var v = 100; try { v = +(localStorage.getItem(KEY) || 100); } catch (e) {} return STEPS.some(function (s) { return s[0] === v; }) ? v : 100; }
      // v6.98 (perf): measured once - the browser's default text size doesn't change while a page is open, and every measuring
      // made the browser work out the styles of the whole (half-arrived) page again (SL_APPLY_LOOK runs several times as it opens)
      var bb0 = 0;
      function browserBase() { return bb0 || (bb0 = browserBase0()); }
      function browserBase0() {   // the browser's own default text size (its Settings > Appearance > Font size), 16px unless changed
        try { var p = D.createElement("i"); p.style.cssText = "position:absolute;visibility:hidden;font-family:serif;font-size:medium"; (D.body || de).appendChild(p);
          var b = parseFloat(getComputedStyle(p).fontSize); p.parentNode.removeChild(p); return b >= 6 && b <= 72 ? b : 16; } catch (e) { return 16; }
      }
      function fsVal(v) {
        if (!v || v.indexOf("--sl-tf") >= 0) return "";
        var m = /^\s*([\d.]+)px\s*$/.exec(v), n;
        if (m) { n = +m[1]; if (!(n > 0) || n >= 36) return "";
          return n >= 22 ? "calc(" + n + "px * (1 + (var(--sl-tf, 1) - 1) * .5))" : "max(" + Math.min(n, 10) + "px, " + n + "px * var(--sl-tf, 1))"; }
        if (/rem/.test(v) && !/v(w|h|min|max)|%|var\(/.test(v)) return "calc(" + v + " * var(--sl-tfs, 1))";   // rem already follows the browser
        return "";
      }
      function fix(rules) {
        for (var i = 0; i < rules.length; i++) {
          var r = rules[i], s = r.style;
          if (s) {
            var f = s.getPropertyValue("font-size"), nv = f && fsVal(f);
            if (nv) s.setProperty("font-size", nv, s.getPropertyPriority("font-size"));
            // a "font" shorthand with a variable in it (font: 600 18px/1.25 var(--sl-font-display)) keeps its size inside the shorthand
            var sh = !f && s.getPropertyValue("font");
            if (sh && sh.indexOf("var(") >= 0 && sh.indexOf("--sl-tf") < 0) {
              var nsh = sh.replace(/(^|\s)([\d.]+px)(?:\/([\d.]+)px)?(?=[\s\/]|$)/, function (all, sp, sz, lhp) {
                var z = fsVal(sz); return sp + (z || sz) + (lhp ? "/calc(" + lhp + "px * var(--sl-tf, 1))" : ""); });
              if (nsh !== sh) s.setProperty("font", nsh, s.getPropertyPriority("font"));
            }
            var lh = s.getPropertyValue("line-height"), m = lh && /^\s*([\d.]+)px\s*$/.exec(lh);
            if (m && +m[1] > 0 && +m[1] < 60) s.setProperty("line-height", "calc(" + m[1] + "px * var(--sl-tf, 1))", s.getPropertyPriority("line-height"));
            // the design system's text sizes are variables (--ds-fs-ui: 14.5px, --sl-fs-body: 15px ...), used as font: 600 var(--ds-fs-ui) ...
            for (var k = 0; k < s.length; k++) { var pn = s[k];
              if (pn.charAt(0) === "-" && /^--(.*-)?fs(-|$)/.test(pn)) { var cv = fsVal(s.getPropertyValue(pn)); if (cv) s.setProperty(pn, cv, s.getPropertyPriority(pn)); } }
          }
          try { if (r.cssRules && r.cssRules.length) fix(r.cssRules); } catch (e) {}
        }
      }
      function scan() {
        var ss = D.styleSheets;
        for (var i = 0; i < ss.length; i++) {
          var sh = ss[i], rs = null;
          if (seen && seen.has(sh)) continue;
          try { rs = sh.cssRules; } catch (e) { if (seen) seen.add(sh); continue; }   // another site's sheet (fonts): nothing to do
          if (!rs) continue;
          if (seen) seen.add(sh);
          fix(rs);
        }
      }
      function start() {   // from now on every style sheet added later (lazy panels, events, Christmas) is rewritten as it arrives
        if (on) return; on = true; scan();
        if (window.MutationObserver) new MutationObserver(function (ms) {
          for (var i = 0; i < ms.length; i++) { var t = ms[i].target, a = ms[i].addedNodes;
            if (t.nodeName === "STYLE") return scan();
            for (var j = 0; j < a.length; j++) if (a[j].nodeName === "STYLE" || a[j].nodeName === "LINK") return scan(); }
        }).observe(de, { childList: true, subtree: true });
        D.addEventListener("load", function (e) { if (e.target && e.target.nodeName === "LINK") scan(); }, true);
        D.addEventListener("DOMContentLoaded", scan);
        window.addEventListener("load", scan);
      }
      function apply() {
        var v = get(), step = v / 100, base = browserBase();
        tf = Math.max(.7, Math.min(3, step * base / 16));
        de.style.setProperty("--sl-tf", String(+tf.toFixed(4))); de.style.setProperty("--sl-tfs", String(step));
        if (v === 100) de.removeAttribute("data-sl-ts"); else de.setAttribute("data-sl-ts", String(v));
        de.classList.toggle("sl-ts-up", v > 100);   // Large and Extra Large: rows that would scroll sideways wrap instead
        if (Math.abs(tf - 1) > .001) start();
      }
      function name(v) { v = v == null ? get() : +v; for (var i = 0; i < STEPS.length; i++) if (STEPS[i][0] === v) return STEPS[i][1]; return "Medium"; }
      function set(v, o) {
        v = +v; if (!STEPS.some(function (s) { return s[0] === v; })) v = 100;
        try { if (v === 100) localStorage.removeItem(KEY); else localStorage.setItem(KEY, String(v)); } catch (e) {}
        apply();
        try { D.dispatchEvent(new CustomEvent("sl-text-size", { detail: { size: v, fromAccount: !!(o && o.fromAccount) } })); } catch (e) {}
        if (!(o && o.fromAccount)) { try { var C = window.SL_EVENTS && window.SL_EVENTS.cursor; if (C && C.syncTap) C.syncTap(); } catch (e) {} }
        return v;
      }
      window.SL_TS = { get: get, set: set, steps: STEPS, apply: apply, name: name, factor: function () { return tf; } };
      window.addEventListener("storage", function (e) { if (e.key === KEY) apply(); });   // changed in another tab
      apply();
    })();
(function(){if(!document.documentElement.classList.contains('sl-pv-design'))return;[].forEach.call(document.querySelectorAll('#cy-v option[value=hl]'),function(o){o.textContent=o.textContent.replace(/^Harmless/,'Low risk')});var q=document.getElementById('cy-jq');if(q){q.type='search';q.placeholder='Go to another country\u2026'}})();
// v5.78: the button under the mouse gets the class sl-hov (no look of its own any more - each button keeps its own hover). v5.93: the thin
// light mint line that travels once round the border over 1.5 s, then fades (on hover, a tap and keyboard focus) is only on .sl-trace-on.
// One SVG over the whole page, moved with the button - nothing is added inside the buttons, so their own layout, ::before/::after
// and positions stay exactly as they were. Reduced motion: the line just fades in and out where it is, without travelling.
(function () {
  if (window.__slFx || !document.addEventListener) return; window.__slFx = true;
  var SEL = 'button, [role="button"], input[type="button"], input[type="submit"], a[class*="btn"], a.btn, a.chip, .chip, .sp-tags a, .sp-pills a, .sx-chips a';
  var RM = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var svg = null, rect = null, cur = null, anim = null, fade = null, raf = 0, hov = null;
  function looksLikeButton(el) {
    if (!el || el.disabled || el.getAttribute("aria-disabled") === "true") return false;
    var r = el.getBoundingClientRect(); if (r.width < 14 || r.height < 14 || r.width > 640 || r.height > 140) return false;
    var cs = getComputedStyle(el);
    if (/url\(/.test(cs.backgroundImage)) return false; // a photo you can tap, not a button
    var bg = cs.backgroundColor, m = /rgba?\(([^)]+)\)/.exec(bg), a = m ? (m[1].split(",")[3] === undefined ? 1 : parseFloat(m[1].split(",")[3])) : 0;
    var bw = parseFloat(cs.borderTopWidth) || 0;
    return a > 0.04 || (bw > 0 && cs.borderTopStyle !== "none" && !/rgba\([^)]*,\s*0\)/.test(cs.borderTopColor)) || /gradient/.test(cs.backgroundImage);
  }
  function target(e) { var t = e.target; if (!t || !t.closest) return null; var b = t.closest(SEL); return b && looksLikeButton(b) ? b : null; }
  // v5.93: the travelling line is kept only for the choices marked sl-trace-on; buttons marked sl-own-hov keep their own hover colours
  var TRACE = ".sl-trace-on";
  function traceTarget(e) { var t = e.target; if (!t || !t.closest) return null; var b = t.closest(TRACE); return b && !b.disabled ? b : null; }
  function ensure() {
    if (svg && svg.isConnected) return;
    var NS = "http://www.w3.org/2000/svg"; svg = document.createElementNS(NS, "svg"); svg.setAttribute("class", "sl-trace"); svg.setAttribute("aria-hidden", "true");
    rect = document.createElementNS(NS, "rect"); rect.setAttribute("pathLength", "100"); svg.appendChild(rect); document.body.appendChild(svg);
  }
  function place() {
    if (!cur || !cur.isConnected) return false;
    var r = cur.getBoundingClientRect(); if (!r.width) return false;
    var cs = getComputedStyle(cur), rad = parseFloat(cs.borderTopLeftRadius) || 0;
    if (/%/.test(cs.borderTopLeftRadius)) rad = Math.min(r.width, r.height) * parseFloat(cs.borderTopLeftRadius) / 100;
    var w = r.width, h = r.height; rad = Math.min(rad, w / 2, h / 2);
    svg.style.transform = "translate(" + r.left + "px," + r.top + "px)"; svg.setAttribute("width", w); svg.setAttribute("height", h);
    rect.setAttribute("x", 0.8); rect.setAttribute("y", 0.8); rect.setAttribute("width", Math.max(0, w - 1.6)); rect.setAttribute("height", Math.max(0, h - 1.6));
    rect.setAttribute("rx", Math.max(0, rad - 0.8)); rect.setAttribute("ry", Math.max(0, rad - 0.8));
    return true;
  }
  function follow() { raf = 0; if (!cur) return; if (!place()) { stop(); return; } raf = requestAnimationFrame(follow); }
  function stop() { if (anim) anim.cancel(); if (fade) fade.cancel(); anim = fade = null; if (raf) cancelAnimationFrame(raf); raf = 0; cur = null; if (svg) svg.style.opacity = "0"; }
  function trace(el) {
    if (!el.animate) return;
    stop(); ensure(); cur = el; if (!place()) return;
    var still = RM.matches;
    // a bright segment a third of the way round, travelling once round the border
    rect.setAttribute("stroke-dasharray", still ? "100 0" : "34 66");
    if (!still) anim = rect.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -100 }], { duration: 1500, easing: "cubic-bezier(.45,.05,.4,1)", fill: "forwards" });
    fade = svg.animate(still ? [{ opacity: 0 }, { opacity: 0.9, offset: 0.25 }, { opacity: 0.9, offset: 0.6 }, { opacity: 0 }]
      : [{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.72 }, { opacity: 0 }], { duration: still ? 1200 : 1950, easing: "ease-in-out", fill: "forwards" });
    fade.onfinish = function () { if (cur === el) stop(); };
    raf = requestAnimationFrame(follow);
  }
  function setHov(el) {
    if (hov === el) return;
    if (hov) hov.classList.remove("sl-hov", "sl-hov-nb");
    hov = el;
    if (el) { var cs = getComputedStyle(el); el.classList.add("sl-hov"); if (!(parseFloat(cs.borderTopWidth) > 0) || cs.borderTopStyle === "none") el.classList.add("sl-hov-nb"); }
  }
  var canHover = window.matchMedia ? window.matchMedia("(hover: hover)") : { matches: true };
  document.addEventListener("pointerover", function (e) {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    var b = target(e); if (b && b.closest(".sl-own-hov")) b = null;
    var tb = traceTarget(e);
    if (tb !== trHov) { trHov = tb; if (tb) trace(tb); }
    if (b && b === hov) return;
    setHov(b);
  }, true);
  var trHov = null;
  document.addEventListener("pointerout", function (e) {
    var to = e.relatedTarget;
    if (trHov && (!to || !trHov.contains(to))) trHov = null;
    if (!hov) return;
    if (!to || !hov.contains(to)) setHov(null);
  }, true);
  // a tap (phones, tablets): the line runs round the tapped button
  document.addEventListener("pointerdown", function (e) { if (e.pointerType === "mouse") return; var b = traceTarget(e); if (b) trace(b); }, true);
  // the keyboard: the button you Tab to
  document.addEventListener("focusin", function (e) { var t = e.target; try { if (!t.matches || !t.matches(":focus-visible")) return; } catch (x) { return; } var b = t.closest && t.closest(TRACE); if (b) trace(b); }, true);
  // a button that goes away or is replaced (menus closing) never leaves the line or the colours behind
  window.addEventListener("blur", function () { setHov(null); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { setHov(null); stop(); } });
})();
// v5.93: a snake whose common name in SnakeList is Chinese (tools/chinese_names.py lists them) gets a small
// "Translate to <your language>" button at the top right of its name - on its card, in the map's lists, in the 3D
// window and on its own page. It shows the English name (Wikidata / English Wikipedia / the genus's English name,
// worked out once, offline); with SnakeList in another language, Google Translate (the Language button) turns that into
// your language. Then the button says "Translate back". The names are found with a CSS animation (no page-wide watching).
(function () {
  if (window.__slZh || !document.addEventListener) return; window.__slZh = true;
  var ZH = {"opisthotropis-hungtai": {"zh": "\u5f20\u6c0f\u540e\u68f1\u86c7", "en": "Hung-ta Chang's Mountain Keelback"}}; // zh-names (tools/chinese_names.py)
  var ids = Object.keys(ZH); if (!ids.length) return;
  function lang() { var l = ""; try { l = localStorage.getItem("sl-lang") || ""; } catch (e) {} if (!l || l === "auto") l = (navigator.language || "en"); return String(l).toLowerCase().split(/[-_]/)[0] || "en"; }
  function langName(c) { try { var n = new Intl.DisplayNames(["en"], { type: "language" }).of(c); if (n && n.toLowerCase() !== c) return n; } catch (e) {} return "English"; }
  var sel = [];
  ids.forEach(function (id) { sel.push('.card[data-id="' + id + '"] .card-name', '[data-sp="' + id + '"] > b', '.sl3d-ov[data-sp-id="' + id + '"] .sl3d-name', '.sp-main[data-id="' + id + '"] h1'); });
  var st = document.createElement("style");
  st.textContent = "@keyframes slZhIn{from{outline-color:transparent}to{outline-color:transparent}}" + sel.join(",") + "{animation:slZhIn 1ms}" +
    ".sl-tr{display:inline-flex;align-items:center;vertical-align:super;margin-left:6px;padding:2px 7px;border-radius:999px;border:1px solid rgba(88,179,81,.55);" +
    "background:rgba(88,179,81,.12);color:inherit;font:600 10px/1.3 Inter,system-ui,sans-serif;letter-spacing:.01em;white-space:nowrap;cursor:pointer;-webkit-text-fill-color:currentColor;font-style:normal}" +
    ".sl-tr:hover{background:rgba(88,179,81,.28)}h1 .sl-tr{font-size:12px;padding:3px 9px;vertical-align:top;margin:6px 0 0 10px}" +
    ".card-name .sl-tr{position:relative;top:-1px}";
  (document.head || document.documentElement).appendChild(st);
  function idOf(el) { var h = el.closest("[data-id],[data-sp],[data-sp-id]"); return h ? (h.getAttribute("data-sp-id") || h.getAttribute("data-id") || h.getAttribute("data-sp")) : ""; }
  function textNode(el, s) { var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n; while ((n = w.nextNode())) if (n.nodeValue.indexOf(s) >= 0 && !(n.parentNode.closest && n.parentNode.closest(".sl-tr"))) return n; return null; }
  function label(b) { b.textContent = b.getAttribute("data-on") === "1" ? "Translate back" : "Translate to " + langName(lang()); }
  function decorate(el) {
    if (!el || el.querySelector(".sl-tr") || (el.nextElementSibling && el.nextElementSibling.classList.contains("sl-tr"))) return;
    var id = idOf(el), d = ZH[id]; if (!d || lang() === "zh" || el.textContent.indexOf(d.zh) < 0) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "sl-tr sl-own-hov"; b.setAttribute("data-zh", id); label(b);
    // in the 3D window the name is a link: the button goes just after it
    if (el.tagName === "A") el.parentNode.insertBefore(b, el.nextSibling); else el.appendChild(b);
  }
  document.addEventListener("animationstart", function (e) { if (e.animationName === "slZhIn") decorate(e.target); }, true);
  function flip(b) {
    var d = ZH[b.getAttribute("data-zh")]; if (!d) return;
    var host = b.previousElementSibling && b.previousElementSibling.classList.contains("sl3d-name") ? b.previousElementSibling : b.parentNode;
    var on = b.getAttribute("data-on") !== "1", from = on ? d.zh : d.en, to = on ? d.en : d.zh, n = textNode(host, from);
    if (n) n.nodeValue = n.nodeValue.replace(from, to);
    b.setAttribute("data-on", on ? "1" : "0"); label(b);
    b.setAttribute("aria-label", on ? "Show the Chinese name again" : "Translate the Chinese name");
  }
  // capture, so the card / the map row / the 3D link under it never opens as well
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest(".sl-tr"); if (!b) return; e.preventDefault(); e.stopPropagation(); flip(b); }, true);
  ["pointerdown", "mousedown", "touchstart"].forEach(function (t) { document.addEventListener(t, function (e) { if (e.target.closest && e.target.closest(".sl-tr")) e.stopPropagation(); }, { capture: true, passive: true }); });
})();

// v5.93: the Report button (the same as the app's): a short form that opens a pre-filled email to the creator
(function(){if(!document.querySelector||document.querySelector('.sl-report,#report-btn'))return;
var nav=document.querySelector('header.sl-top nav, header.site-top nav');if(!nav)return;
var INBOX='eduardo.fpb.brandao@gmail.com',kind='Bug';
var b=document.createElement('button');b.type='button';b.className='sl-report';b.setAttribute('aria-label','Report a bug or suggest an idea');b.title='Report a bug or suggest an idea';
b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4"/><path d="M12 14h.01"/></svg>';
nav.parentNode.insertBefore(b,nav.nextSibling); // layout-p28: next to the nav in the header row (was inside the nav, then placed over it)
var s=document.createElement('div');s.className='sl-rep-sheet';s.setAttribute('role','dialog');s.setAttribute('aria-modal','true');s.setAttribute('aria-label','Report a bug or suggest an idea');
s.innerHTML='<div class="sl-rep-card"><h2>Help make SnakeList better</h2><p>Found a bug, have an idea, or anything else? It goes straight to the SnakeList creator.</p>'+
'<div class="sl-rep-kinds"><button type="button" class="on" data-kind="Bug">&#128027; Something’s broken</button><button type="button" data-kind="Idea">&#128161; An idea to make it better</button><button type="button" data-kind="Other">&#128172; Other</button></div>'+
'<textarea rows="5" placeholder="What happened, or what would you change?" aria-label="Your message"></textarea><p class="sl-rep-note" aria-live="polite"></p>'+
'<div class="sl-rep-acts"><button type="button" class="no">Cancel</button><button type="button" class="go">Send</button></div></div>';
document.body.appendChild(s);var t=s.querySelector('textarea'),n=s.querySelector('.sl-rep-note');
var h2=s.querySelector('h2'),p1=s.querySelector('.sl-rep-card>p'),H0=h2.textContent,P0=p1.textContent,K=s.querySelector('.sl-rep-kinds');
function open(){s.classList.add('open');n.textContent='';setTimeout(function(){t.focus()},30)}function close(){s.classList.remove('open');h2.textContent=H0;p1.textContent=P0;K.hidden=false;if(kind==='Photo')kind='Bug';try{b.focus()}catch(e){}}
// v6.79 (Eduardo, 8 Dec): a species with no photo has "Have a photo? Send it to SnakeList" - the same form, filled in for that snake
window.SL_PAGE_REPORT=function(k,txt,title,sub){kind=k||'Other';K.hidden=kind==='Photo';[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(y){y.classList.toggle('on',y.getAttribute('data-kind')===kind)});
if(title)h2.textContent=title;if(sub)p1.textContent=sub;open();t.value=txt||''};
document.addEventListener('click',function(e){var x=e.target.closest&&e.target.closest('.fg-sendph');if(!x)return;var nm=x.getAttribute('data-name')||'this snake';
window.SL_PAGE_REPORT('Photo','I have a photo of '+nm+' that SnakeList could use.\n\nWhere and when I took it: \nI took this photo myself, or I have the right to share it (yes / no): \nName to credit with the photo: \n\n(Attach the photo to the email that opens.)',
'Send a photo to SnakeList','SnakeList has no photo of '+nm+' yet. Write a few words, press Send, then attach your photo to the email - it goes to the SnakeList creator, who checks every photo before using it.')});
b.addEventListener('click',open);s.querySelector('.no').addEventListener('click',close);s.addEventListener('click',function(e){if(e.target===s)close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&s.classList.contains('open'))close()});
[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(x){x.addEventListener('click',function(){kind=x.getAttribute('data-kind');[].forEach.call(s.querySelectorAll('.sl-rep-kinds button'),function(y){y.classList.toggle('on',y===x)})})});
s.querySelector('.go').addEventListener('click',function(){var m=t.value.trim();if(!m){n.textContent='Write a few words first.';t.focus();return}
var subj='SnakeList '+(kind==='Bug'?'bug report':kind==='Idea'?'idea':kind==='Photo'?'photo':'message')+': '+m.split('\n')[0].slice(0,60);
var body=m+'\n\n---\nType: '+kind+'\nPage: '+location.href+'\nScreen: '+innerWidth+'x'+innerHeight+'\nBrowser: '+navigator.userAgent;
var mail='mailto:'+INBOX+'?subject='+encodeURIComponent(subj)+'&body='+encodeURIComponent(body);try{window.open(mail,'_blank')}catch(e){}
n.innerHTML='Your email app should open with it ready to send. If it didn’t, <a href="'+mail+'" target="_blank" rel="noopener">tap here to send it</a>.'})})();
(function(){var on=!!window.SL_XMAS_FORCE,K="sl-xmas-preview",L=location,XL=[1796083200000,1799280000000],S=null,LS=null,off=false;try{S=window.sessionStorage;LS=window.localStorage;var m=/[?&](?:christmas(?:=([^&#]*))?|theme=christmas)(?=[&#]|$)/.exec(L.search);
if(m){if(m[1]==="off"||m[1]==="0")S.setItem(K,"0");else S.setItem(K,"1");var u=new URL(L.href);u.searchParams.delete("christmas");if(u.searchParams.get("theme")==="christmas")u.searchParams.delete("theme");history.replaceState(history.state,"",u.pathname+u.search+u.hash)}
off=S.getItem(K)==="0";on=on||S.getItem(K)==="1"}catch(e){}
function zo(z,t){try{var o={};new Intl.DateTimeFormat("en-US",{timeZone:z,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric"}).formatToParts(new Date(t)).forEach(function(p){o[p.type]=+p.value});return Date.UTC(o.year,o.month-1,o.day,o.hour%24,o.minute,o.second)-Math.floor(t/1e3)*1e3}catch(e){return-new Date(t).getTimezoneOffset()*6e4}}
function wall(w){if(!w)return w;var z="";try{z=LS&&LS.getItem("sl-tz")||"";if(z)new Intl.DateTimeFormat("en",{timeZone:z})}catch(e){z=""}try{z=z||Intl.DateTimeFormat().resolvedOptions().timeZone||""}catch(e){}
if(!z)return w+new Date(w).getTimezoneOffset()*6e4;var a=zo(z,w),t=w-a,b=zo(z,t);if(b!==a)t=w-b;return Math.max(t,w-504e5)}
function inWin(t){return!!XL&&t>=wall(XL[0])&&t<wall(XL[1])}
function guess(){try{var k=+(LS&&LS.getItem("sl-ev-skew"))||0,t=Date.now()+k,v=+(S&&S.getItem("sl-xmas-veto"))||0;return inWin(t)&&!(v&&t<v)}catch(e){return false}}
var d=document,h=d.documentElement,root=new URL("../",document.currentScript&&document.currentScript.src||L.href).href,kind=(L.href.indexOf(root+"species/")===0?"xm-sp":"xm-site");
function load(live,early){if(window.XM)return;window.XM={root:root+"christmas/",kind:kind,forced:!!window.SL_XMAS_FORCE,live:!!live,auto:!!live&&!on};h.classList.add("xm",kind);
var p=d.head||h,c=root+"christmas/xmas.css",j=root+"christmas/xmas.js",cs=d.currentScript;
if(early&&d.readyState==="loading"&&cs&&!cs.src){d.write('<link rel="stylesheet" href="'+c+'"><script src="'+j+'"><\/script>');return}
var l=d.createElement("link");l.rel="stylesheet";l.href=c;p.appendChild(l);var s=d.createElement("script");s.src=j;p.appendChild(s)}
// for events/core.js: t = the server's time; true when the decorations are (now) on for this page
window.SL_XMAS_LIVE=function(t){if(window.XM)return true;if(off||!inWin(t))return false;try{load(true,false)}catch(e){}return!!window.XM};
window.SL_XMAS_WINDOW=XL;window.SL_XMAS_OFF=off;
try{var g=!off&&guess();if(on||g)load(g,true)}catch(e){}})();

/* D23B-LANG / D23B-LANGKEEP (lang-p23, 23 Dec 2026). The language picked in SnakeList, on every other page too.
   Eduardo: "A visitor should be able to switch from English to Portuguese, open a species, refresh the page, and continue browsing
   without anything breaking." The app (snakelist-synced.html, the language menu) keeps the choice in ONE place: localStorage
   "sl-lang" (no key = English). This script - copied into species/sl-fx.js, sp.js and country.js by build_species.py and written
   on its own as species/sl-lang.js for the pages that load none of them (404, All about snakes, Christmas, Donate) - reads it on
   every page and has Google Translate show the page in that language, exactly as the app does. It never changes the language
   itself (only the menu in the app does), and with English (no key) it does nothing but tidy a stale googtrans cookie.
   Scientific names (and the SnakeList name) are marked translate="no" on every page, in every language, so neither Google
   Translate nor a browser's own translator can rewrite them - names on screen never feed a link (D23B-404). */
(function () {
  if (window.__slLangPages) return; window.__slLangPages = 1;
  if (window.SL_LANG && window.SL_LANG.menu) return; // the app has its own (the language menu)
  var D = document, L = null;
  try { L = localStorage.getItem("sl-lang"); } catch (e) {}
  if (L === "auto" || L === "en") L = null;
  if (L && !/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})?$/.test(L)) L = null;
  // scientific names: <i> holding a genus / binomial / trinomial, the pages' own scientific-name classes
  var SCI = /^\s*[A-Z][a-z]+(\s+(\(?[a-z][a-z-]+\)?|[a-z]+\.))?(\s+[a-z][a-z-]+){0,2}\s*$/;
  var SEL = ".sci, .sp-sci, .fg-rn, .sg-sci, .sg2-sci, .card-sci, .cy-sci, .sl-sci, [lang=la], .sl-wordmark, .sl-brand";
  function mark(el) { if (el.getAttribute("translate") !== "no") { el.setAttribute("translate", "no"); el.classList.add("notranslate"); } }
  function keepIn(root) {
    if (!root || root.nodeType !== 1) return;
    if ((root.tagName === "I" || root.tagName === "EM") && SCI.test(root.textContent)) mark(root);
    else if (root.matches && root.matches(SEL)) mark(root);
    var a = root.querySelectorAll("i, em"), i;
    for (i = 0; i < a.length; i++) if (SCI.test(a[i].textContent)) mark(a[i]);
    a = root.querySelectorAll(SEL); for (i = 0; i < a.length; i++) mark(a[i]);
  }
  function setCookie(v) {
    var host = location.hostname, parts = host.split("."), dom = parts.length > 1 && !/^[\d.]+$/.test(host) ? "." + parts.slice(-2).join(".") : "";
    var exp = v ? "" : "; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    D.cookie = "googtrans=" + (v || "") + "; path=/" + exp;
    if (dom) D.cookie = "googtrans=" + (v || "") + "; path=/; domain=" + dom + exp;
  }
  function apply(tries) {
    var sel = D.querySelector("#gt-host select.goog-te-combo, select.goog-te-combo");
    if (!sel || sel.options.length < 2) { if ((tries || 0) < 60) setTimeout(function () { apply((tries || 0) + 1); }, 250); return; }
    if (sel.value !== L) { sel.value = L; sel.dispatchEvent(new Event("change")); }
    if ((tries || 0) < 100) setTimeout(function () { if (!/\btranslated-/.test(D.documentElement.className)) apply(100 + (tries || 0)); }, 2500);
  }
  function start() {
    keepIn(D.body);
    if (window.MutationObserver) {
      var q = [], t = 0;
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; if (n.nodeType === 1 && n.tagName !== "FONT") q.push(n); }
        if (q.length && !t) t = setTimeout(function () { var x = q; q = []; t = 0; x.forEach(keepIn); }, 0);
      }).observe(D.body, { childList: true, subtree: true });
    }
    if (!L) { if (/(^|;\s*)googtrans=/.test(D.cookie)) setCookie(null); return; }
    if (window.claude && window.claude.use) return; // (the claude.ai copy can't load Google Translate)
    D.documentElement.setAttribute("data-sl-lang", L);
    var st = D.createElement("style");
    st.textContent = "body>.skiptranslate,iframe.skiptranslate,.goog-te-banner-frame,#goog-gt-tt,.goog-te-balloon-frame,.VIpgJd-ZVi9od-ORHb-OEVmcd,.VIpgJd-ZVi9od-aZ2wEe-wOHMyf{display:none!important}" +
      "body{top:0!important}font[style]{background:none!important;box-shadow:none!important}#gt-host{position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden}";
    D.head.appendChild(st);
    setCookie("/en/" + L);
    var host = D.getElementById("gt-host") || D.body.appendChild(Object.assign(D.createElement("div"), { id: "gt-host" }));
    window.slGTInit = function () { try { new google.translate.TranslateElement({ pageLanguage: "en", autoDisplay: false }, "gt-host"); } catch (e) {} apply(0); };
    var sc = D.createElement("script"); sc.src = "https://translate.google.com/translate_a/element.js?cb=slGTInit"; sc.async = true; D.head.appendChild(sc);
  }
  if (D.body) start(); else D.addEventListener("DOMContentLoaded", start);
})();

(function () { if (document.getElementById('sl-lang-p23-css')) return; var s = document.createElement('style'); s.id = 'sl-lang-p23-css'; s.textContent = "#grid .card-bottom .map-btn, #grid .card-bottom .seen-btn { overflow: hidden; }\n#grid .card-bottom .seen-btn { grid-template-columns: minmax(0, 1fr); }\n#grid .card-bottom .seen-btn > .lbl-mark, #grid .card-bottom .seen-btn > .lbl-seen { min-width: 0; max-width: 100%; justify-self: stretch; overflow: hidden; justify-content: safe center; }\n.sl-ll-t { display: block; min-width: 0; max-width: 100%; overflow: hidden; white-space: nowrap; }\n.sl-ll-fade { justify-content: flex-start !important; text-align: start;\n  -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 1.5em), transparent calc(100% - 2px)); mask-image: linear-gradient(to right, #000 calc(100% - 1.5em), transparent calc(100% - 2px)); }\n\nhtml.translated-rtl .sl-ll-t, html.translated-rtl .sl-ll-fade, html.translated-rtl #grid .card-bottom .seen-btn > span { direction: rtl; }\nhtml.translated-rtl .sl-ll-fade, [dir=\"rtl\"] .sl-ll-fade {\n  -webkit-mask-image: linear-gradient(to left, #000 calc(100% - 1.5em), transparent calc(100% - 2px)); mask-image: linear-gradient(to left, #000 calc(100% - 1.5em), transparent calc(100% - 2px)); }"; (document.head || document.documentElement).appendChild(s); })();
(function () {
  if (window.__slFit) return; window.__slFit = 1;
  var D = document, W = window;
  // compact one-line controls: the card's See more info / Mark seen (app); the species pages' card buttons
  var SEL = "#grid .card-bottom .map-btn, #grid .card-bottom .seen-btn > .lbl-mark, #grid .card-bottom .seen-btn > .lbl-seen, .sl-cb";
  function plain(el) { var cs = getComputedStyle(el); return cs.backgroundImage === "none" && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) && !parseFloat(cs.borderLeftWidth) && !parseFloat(cs.borderRightWidth); }
  function fit(el) {
    if (!el.isConnected || !el.offsetWidth) return;
    var tgt = el.classList.contains("sl-ll-t") ? el : el.querySelector(":scope > .sl-ll-t") || el;
    var over = tgt.scrollWidth - tgt.clientWidth > 1;
    if (over && tgt === el && !plain(el)) {
      // a button with its own border/background: the words go in a span, so only they fade (never the button's edge)
      var sp = D.createElement("span"); sp.className = "sl-ll-t";
      [].slice.call(el.childNodes).forEach(function (n) { if (n.nodeType === 3 || (n.nodeType === 1 && !/^(svg|img|i)$/i.test(n.tagName) && !(n.classList && n.classList.contains("ic")))) sp.appendChild(n); });
      el.appendChild(sp); tgt = sp; over = tgt.scrollWidth - tgt.clientWidth > 1;
    }
    if (tgt.classList.contains("sl-ll-fade") !== over) tgt.classList.toggle("sl-ll-fade", over);
  }
  var t = 0;
  function all() { t = 0; var a = D.querySelectorAll(SEL); for (var i = 0; i < a.length; i++) fit(a[i]); }
  function soon(ms) { if (!t) t = setTimeout(all, ms || 250); }
  W.SL_FIT_LABELS = all;
  W.addEventListener("resize", function () { soon(200); });
  D.addEventListener("sl-lang-changed", function () { soon(1500); });
  if (W.MutationObserver) {
    // while a translation is on, its words arrive bit by bit: checked again once they settle (only then - nothing to do in English)
    var on = function () { return /\btranslated-/.test(D.documentElement.className); };
    new MutationObserver(function () { if (on()) soon(600); }).observe(D.documentElement, { attributes: true, attributeFilter: ["class"] });
    var go = function () { new MutationObserver(function (ms) {
      if (!on()) return;
      for (var i = 0; i < ms.length; i++) { var n = ms[i].target; if (n.nodeType !== 1) n = n.parentNode; if (n && n.closest && n.closest(".card-bottom, .sl-cb")) { soon(500); return; } }
    }).observe(D.body, { childList: true, subtree: true, characterData: true }); };
    if (D.body) go(); else D.addEventListener("DOMContentLoaded", go);
  }
  if (D.readyState === "complete") soon(800); else W.addEventListener("load", function () { soon(800); });
})();

// D25-QA-04 (qa-p25): the phone's top strip (<meta name="theme-color">: the status / address bar on Android, the title bar of the
// installed app) was always dark forest green (#1F5A3A / #173D2C), even on a light page - Eduardo: Install page "light must be
// fully light, dark fully dark, including the top strip on mobile". It now takes the colour at the top of the page (the header's
// own background, else the page's) for the theme in use (the app's saved choice on <html data-theme>, else the device), and
// follows a theme change. build_species.py copies this part into sp.js, country.js, sl-fx.js and sl-lang.js for the other pages.
(function () {
  if (window.SL_STRIP) return; window.SL_STRIP = 1;
  var D = document, de = D.documentElement, mq = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null, t = 0;
  function dark() { var v = de.getAttribute("data-theme") || de.getAttribute("data-sl-theme"); return v === "dark" || v === "light" ? v === "dark" : !!(mq && mq.matches); }
  function solid(e) { if (!e || !e.offsetWidth) return ""; var m = (getComputedStyle(e).backgroundColor || "").match(/[\d.]+/g); if (!m || m.length < 3 || (m.length > 3 && +m[3] < 0.5)) return "";
    return "#" + m.slice(0, 3).map(function (x) { return ("0" + Math.round(+x).toString(16)).slice(-2); }).join(""); }
  function paint() {
    t = 0; if (!D.head || !D.body) return;
    var m = D.querySelector('meta[name="theme-color"]');
    if (!m) { m = D.createElement("meta"); m.name = "theme-color"; D.head.appendChild(m); }
    if (D.body.classList.contains("sl-creator-look")) return; // (the creator's own gold strip, SL_setCreator)
    var c = solid(D.querySelector("body > header, .site-wrap > header, header.sp-top, header.sl-top")) || solid(D.body) || solid(de) || (dark() ? "#102a20" : "#f5f5ee");
    m.dataset.orig = c; if (m.content !== c) m.content = c;
  }
  function soon(ms) { clearTimeout(t); t = setTimeout(paint, ms || 60); }
  if (window.MutationObserver) new MutationObserver(function () { soon(60); soon(450); }).observe(de, { attributes: true, attributeFilter: ["data-theme", "data-sl-theme", "class"] });
  if (mq) { if (mq.addEventListener) mq.addEventListener("change", function () { soon(450); }); else if (mq.addListener) mq.addListener(function () { soon(450); }); }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", function () { paint(); soon(900); }); else { paint(); soon(900); }
  window.addEventListener("load", function () { soon(300); });
})();
(function(){function go(){var n=document.querySelector('header.site-top nav, header.as-top nav'),a=n&&n.querySelector('a[aria-current]');if(a&&n.scrollWidth>n.clientWidth+1){var x=a.offsetLeft-n.offsetLeft+a.offsetWidth-n.clientWidth+26;if(x>0)n.scrollLeft=x;}}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();

(function(){function paint(){var st=null;try{st=JSON.parse(localStorage.getItem('sl-web-state')||'null')}catch(e){}st=st||{};
var D={},W={};(st.done||[]).forEach(function(i){D[i]=1});(st.wish||[]).forEach(function(i){W[i]=1});
[].forEach.call(document.querySelectorAll('.sl-cb-seen[data-sp]'),function(b){var on=!!D[b.getAttribute('data-sp')];b.classList.toggle('is-on',on);b.setAttribute('aria-label',on?'Seen - open it in SnakeList':'Mark Seen in SnakeList')});
[].forEach.call(document.querySelectorAll('.sl-cb-want[data-sp]'),function(b){var on=!!W[b.getAttribute('data-sp')];b.classList.toggle('is-on',on)})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint);else paint();
window.addEventListener('storage',function(e){if(e.key==='sl-web-state')paint()});window.addEventListener('pageshow',paint)})();
// v7.04 ui (copied from the app by build_species.py)
(function () {
  var mq = window.matchMedia && matchMedia("(hover: none)"); if (!mq || !mq.matches) return;
  var LOOK = /^(border|outline|box-shadow|background|color$|text-decoration|text-shadow|filter$|-webkit-text-stroke)/;
  var done = typeof WeakSet === "function" ? new WeakSet() : null, n = -1;
  function rules(list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.cssRules && !r.selectorText) { if (!(r.media && /\(hover:\s*hover\)/.test(r.media.mediaText))) rules(r.cssRules); continue; }
      if (!r.selectorText || r.selectorText.indexOf(":hover") < 0 || r.selectorText.indexOf(":focus-visible") >= 0 || !r.style) continue; // (a keyboard's ring is kept)
      // P18 (buttons): a rule that lists hover AND non-hover selectors ("x[aria-pressed=true], x[aria-pressed=true]:hover") lost its
      // look for the non-hover ones too - on phones and iPads the map's selected "Plain" segment (and other selected/on states
      // written that way) had no fill, dark words on dark green. Such a rule is split: the non-hover selectors keep the whole
      // rule; the hover ones get a copy without the look (what a hover does besides its look - showing a menu - is kept)
      // (":focus" / ":active" parts are treated like hover ones - stripped as before - so a tap never leaves a ring)
      var parts = split(r.selectorText), hov = parts.filter(function (x) { return /:hover|:focus|:active/.test(x); });
      if (hov.length && hov.length < parts.length) {
        var keep = [], host = r.parentRule || r.parentStyleSheet;
        for (var k2 = 0; k2 < r.style.length; k2++) { var p2 = r.style[k2]; if (!LOOK.test(p2)) keep.push(p2 + ": " + r.style.getPropertyValue(p2) + (r.style.getPropertyPriority(p2) ? " !important" : "")); }
        r.selectorText = parts.filter(function (x) { return !/:hover|:focus|:active/.test(x); }).join(", ");
        if (keep.length && host && host.insertRule) { try { host.insertRule(hov.join(", ") + " { " + keep.join("; ") + " }", i + 1); i++; } catch (e) {} }
        continue;
      }
      for (var k = r.style.length - 1; k >= 0; k--) { var pr = r.style[k]; if (LOOK.test(pr)) r.style.removeProperty(pr); }
    }
  }
  // a selector list split at its top-level commas (not the ones inside :is(), :not()...)
  function split(t) { var out = [], d = 0, a = 0; for (var i = 0; i < t.length; i++) { var c = t.charAt(i); if (c === "(" || c === "[") d++; else if (c === ")" || c === "]") d--; else if (c === "," && !d) { out.push(t.slice(a, i).trim()); a = i + 1; } } out.push(t.slice(a).trim()); return out; }
  function scan() {
    var S = document.styleSheets; if (S.length === n) return; n = S.length;
    for (var i = 0; i < S.length; i++) { var sh = S[i]; if (done && done.has(sh)) continue; var L = null; try { L = sh.cssRules; } catch (e) { if (done) done.add(sh); continue; } if (!L) continue; rules(L); if (done) done.add(sh); }
  }
  scan(); if (document.readyState !== "complete") window.addEventListener("load", function () { n = -1; scan(); });
  document.addEventListener("touchstart", scan, { passive: true, capture: true });
  window.SL_NOHOVER_SCAN = function () { n = -1; scan(); };
})();

(function(){var K='sl-web-state',FK='sl-favs',MK='sl-follow-meta';
function rd(k){try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}}
function wr(k,v){localStorage.setItem(k,JSON.stringify(v))}
var CAN=false;try{localStorage.setItem('sl-sx-t','1');localStorage.removeItem('sl-sx-t');CAN=true}catch(e){}
function S(){var st=rd(K);if(!st||typeof st!=='object'||Array.isArray(st))st={};['done','wish','follow'].forEach(function(k){if(!Array.isArray(st[k]))st[k]=[]});if(!st.notes||typeof st.notes!=='object')st.notes={};return st}
function favs(){var f=rd(FK);return Array.isArray(f)?f:[]}
function has(a,id){return a.indexOf(id)>=0}
function state(id){var st=S(),m=rd(MK)||{};return{seen:has(st.done,id),want:has(st.wish,id),follow:has(st.follow,id),fav:has(favs(),id)||!!(m[id]&&m[id].fav),note:!!st.notes[id]}}
function setList(id,key,on){var st=S(),a=st[key].filter(function(x){return x!==id});if(on)a.push(id);st[key]=a;wr(K,st)}
function setFav(id,on){var f=favs().filter(function(x){return x!==id});if(on)f.push(id);wr(FK,f);
if(!on){var m=rd(MK);if(m&&m[id]&&m[id].fav){delete m[id].fav;wr(MK,m)}}}
function setFollow(id,on){setList(id,'follow',on);if(on){var m=rd(MK);if(!m||typeof m!=='object')m={};if(!m[id]||!m[id].since){var t=new Date().toISOString();m[id]=Object.assign(m[id]||{},{since:t,last:t})}wr(MK,m)}}
var LAB={seen:['Mark Seen','Seen'],want:['Want to see','On your Want to see list'],fav:['Favourite','Favourite'],follow:['Follow','Following']};
function paint(){[].forEach.call(document.querySelectorAll('.sx-act[data-sp],.sl-cb-want[data-sp],.sl-cb-seen[data-sp]'),function(b){var id=b.getAttribute('data-sp'),k=b.getAttribute('data-act')||(b.classList.contains('sl-cb-want')?'want':'seen'),on=!!state(id)[k];
b.classList.toggle('is-on',on);if(CAN){b.setAttribute('role','button');b.setAttribute('aria-pressed',String(on))}});
[].forEach.call(document.querySelectorAll('.sx-yours[data-sp]'),function(y){var s=state(y.getAttribute('data-sp')),p=y.querySelector('.sx-ystate'),L=[];if(!p)return;
if(s.seen)L.push('✓ Seen'+(s.note?' (with your sightings)':''));if(s.want)L.push('★ Want to see');if(s.fav)L.push('♥ Favourite');if(s.follow)L.push('Following');
p.textContent=L.length?'On your SnakeList on this device: '+L.join(' · ')+'.':'Not on any of your lists on this device yet.'})}
var say=null,undoT=0;
function tell(box,msg,undo){var p=box&&box.querySelector('.sx-say');if(!p){p=document.querySelector('.sx-acts .sx-say')}if(!p)return;clearTimeout(undoT);p.textContent=msg+' ';
if(undo){var u=document.createElement('button');u.type='button';u.className='sx-undo';u.textContent='Undo';u.addEventListener('click',function(){undo();p.textContent='Undone.';paint()});p.appendChild(u)}
p.classList.add('on');undoT=setTimeout(function(){p.textContent='';p.classList.remove('on')},7000)}
function nm(){var h=document.querySelector('h1');return h?h.textContent.replace(/^\s+|\s+$/g,''):'This snake'}
function act(b){var id=b.getAttribute('data-sp'),k=b.getAttribute('data-act')||(b.classList.contains('sl-cb-want')?'want':'seen'),s=state(id),box=b.closest('.sx-acts')||document.querySelector('.sx-acts');
try{
if(k==='seen'){if(s.seen&&s.note){tell(box,'You have logged sightings of it, so it is unmarked in SnakeList itself, which asks what to keep.');var a=document.createElement('a');a.href='../?sp='+encodeURIComponent(id);a.textContent='Open it in SnakeList';box&&box.querySelector('.sx-say')&&box.querySelector('.sx-say').appendChild(a);return}
setList(id,'done',!s.seen);tell(box,s.seen?nm()+' is no longer marked as seen.':nm()+' is marked as seen. Add where and when with Add sighting.',function(){setList(id,'done',s.seen)})}
else if(k==='want'){setList(id,'wish',!s.want);tell(box,s.want?'Taken off your Want to see list.':'Added to your Want to see list.',function(){setList(id,'wish',s.want)})}
else if(k==='fav'){setFav(id,!s.fav);tell(box,s.fav?'Taken out of your favourites.':nm()+' is one of your favourites.',function(){setFav(id,s.fav)})}
else if(k==='follow'){setFollow(id,!s.follow);tell(box,s.follow?'You no longer follow it.':'You follow '+nm()+'. Its news shows in SnakeList’s Following tab.',function(){setFollow(id,s.follow)})}
}catch(e){location.href=b.href;return}paint()}
document.addEventListener('click',function(e){if(!CAN||e.ctrlKey||e.metaKey||e.shiftKey||e.button>0)return;var b=e.target.closest&&e.target.closest('.sx-act[data-sp],.fg-want[data-sp]');if(!b)return;e.preventDefault();act(b)});
document.addEventListener('keydown',function(e){if(!CAN||e.key!==' ')return;var b=e.target.closest&&e.target.closest('.sx-act[data-sp],.fg-want[data-sp]');if(!b)return;e.preventDefault();act(b)});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint);else paint();
window.addEventListener('storage',function(e){if(!e.key||e.key===K||e.key===FK||e.key===MK)paint()});window.addEventListener('pageshow',paint);
// the video: fetched only when Play is pressed (never plays by itself), sound off at first, with the browser's own controls
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.sx-vplay');if(!b)return;var L=[];try{L=JSON.parse(b.getAttribute('data-src')||'[]')}catch(x){}
var v=document.createElement('video');v.controls=true;v.muted=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';var im=b.querySelector('img');if(im)v.poster=im.currentSrc||im.src;
L.forEach(function(x){var s=document.createElement('source');s.src=x[0];s.type=x[1];v.appendChild(s)});v.setAttribute('aria-label',b.getAttribute('aria-label').replace(/^Play the video/,'Video'));
var pg=b.getAttribute('data-page');function fail(){if(!v.parentNode)return;var q=document.createElement('p');q.className='sx-vfail';q.innerHTML='This video could not be played here. ';var a=document.createElement('a');a.href=pg;a.rel='noopener';a.textContent='Watch it on Wikimedia Commons';q.appendChild(a);v.replaceWith(q)}
var ss=v.querySelectorAll('source');if(ss.length)ss[ss.length-1].addEventListener('error',fail);v.addEventListener('error',fail);
b.replaceWith(v);var p=v.play();if(p&&p.catch)p.catch(function(){});try{v.focus()}catch(x){}});
document.addEventListener('error',function(e){var t=e.target;if(t&&t.tagName==='IMG'&&t.closest&&t.closest('.sx-vplay'))t.remove()},true);[].forEach.call(document.querySelectorAll('.sx-vplay img'),function(i){if(i.complete&&!i.naturalWidth)i.remove()});
})();

(function () { try { if (localStorage.getItem("sl-present") === "1") { var s = document.createElement("style"); s.textContent = "#slc-bar{display:none!important}"; (document.head || document.documentElement).appendChild(s); } } catch (e) {} })();

// ==== gallery-p24 (24 Dec 2026, Eduardo: "Snakelist should let you see more than one photo.") - species page photo gallery ====
// Copied into species/sp.js by build_species.py. The page carries its extra photos in #g24-data (from species-photos/gallery.json,
// written by tools/gallery_photos.py: iNaturalist, research grade, CC0 / CC BY, annotated Alive, matched by taxon id) and an
// empty thumbnail row (.g24-strip, its height kept so nothing jumps). With two or more photos the hero photo becomes a gallery:
// left / right arrows (always shown on touch screens, brighter when pointed at), "Photo 1 of 8", a swipe that follows the finger
// (vertical scrolling and pinch-zoom stay the browser's), arrow keys while the gallery has focus, and a tap on the photo opens it
// full screen (zoom, arrows, counter, credit, licence, source, See more info, Explore in 3D). Only the photo on screen and its
// neighbours are fetched (iNaturalist's 500 px copy; 1024 px full screen; the original only when zoomed in).
(function () {
  var dj = document.getElementById('g24-data'), fig = document.querySelector('.sp-head .sp-photo.fg-ph');
  if (!dj || !fig) return;
  var G; try { G = JSON.parse(dj.textContent); } catch (e) { return; }
  var im0 = fig.querySelector('img'), cap = fig.querySelector('figcaption');
  if (!im0 || !cap || !G || !G.x) return;
  var D = document, OD = 'https://inaturalist-open-data.s3.amazonaws.com/photos/';
  var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function U(r, s) { return (r[9] ? 'https://' + r[9] + '/photos/' : OD) + r[0] + '/' + s + '.' + r[1]; }
  function el(t, c, h) { var e = D.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var SVG = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
  var LEFT = SVG('M15 18l-6-6 6-6'), RIGHT = SVG('M9 18l6-6-6-6');
  // Photo: <photographer> · iNaturalist (the photo's page) · CC BY 4.0 / CC0 1.0 (the deed) · what SnakeList changed
  function credit(r, mods) {
    var lic = r[5] ? ['https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'] : ['https://creativecommons.org/publicdomain/zero/1.0/', 'CC0 1.0'];
    return 'Photo: ' + esc(r[4] || 'iNaturalist user') + ' &middot; <a href="https://www.inaturalist.org/photos/' + r[0] + '" rel="noopener">iNaturalist</a> &middot; <a href="' + lic[0] + '" rel="license noopener">' + lic[1] + '</a> &middot; ' + (mods || 'Resized');
  }
  // what iNaturalist itself records about the photo's snake (life stage, sex, subspecies) - never guessed
  function tags(r) { var t = (r && r[7] || []).slice(); if (r && r[8]) t.push('Subspecies ' + r[8]); return t; }
  var name = G.name || '', sci = G.sci || '';
  var P = [{ hero: 1, r: G.lead ? G.x[0] : null, cap: cap.innerHTML, src: im0.currentSrc || im0.src }];
  G.x.slice(G.lead ? 1 : 0).forEach(function (r) { P.push({ r: r }); });
  var N = P.length;
  if (N < 2) return; // one photo: the page stays exactly as it was (no arrows, no counter)
  fig.classList.add('g24');
  // ---- the gallery on the page ----
  var vp = el('div', 'g24-vp'), tr = el('div', 'g24-track');
  vp.tabIndex = 0; vp.setAttribute('role', 'region'); vp.setAttribute('aria-roledescription', 'carousel');
  vp.setAttribute('aria-label', 'Photos of ' + name + ': ' + N + ' photos. Use the left and right arrow keys to move between them.');
  im0.parentNode.insertBefore(vp, im0); vp.appendChild(tr);
  P.forEach(function (p, i) {
    var s = el('div', 'g24-sl' + (i ? ' g24-x' : ''));
    s.setAttribute('role', 'group'); s.setAttribute('aria-roledescription', 'slide'); s.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + N);
    if (i === 0) s.appendChild(im0);
    else {
      var bg = el('span', 'g24-bg'), im = new Image(); bg.setAttribute('aria-hidden', 'true');
      im.alt = 'Photo ' + (i + 1) + ' of ' + N + ': ' + name + (sci && sci !== name ? ' (' + sci + ')' : '') + (tags(p.r).length ? ', ' + tags(p.r).join(', ').toLowerCase() : '');
      im.decoding = 'async'; im.draggable = false; im.width = p.r[2]; im.height = p.r[3];
      s.appendChild(bg); s.appendChild(im); p.img = im; p.bg = bg; s.setAttribute('aria-hidden', 'true');
    }
    p.sl = s; tr.appendChild(s);
  });
  var prev = el('button', 'g24-nav g24-prev', LEFT), next = el('button', 'g24-nav g24-next', RIGHT);
  prev.type = next.type = 'button'; prev.setAttribute('aria-label', 'Previous photo'); next.setAttribute('aria-label', 'Next photo');
  var count = el('p', 'g24-count'); count.setAttribute('aria-live', 'polite');
  vp.appendChild(prev); vp.appendChild(next); vp.appendChild(count);
  var pbg = fig.querySelector('.p18-bg'); if (pbg) P[0].sl.insertBefore(pbg, im0); // (a small built-in photo's soft blurred copy moves with it)
  // the thumbnails (the row is in the page already, so its space is kept from the start)
  var strip = D.querySelector('.g24-strip'), TH = [];
  if (strip) {
    strip.innerHTML = '';
    strip.removeAttribute('aria-hidden'); strip.setAttribute('role', 'group'); strip.setAttribute('aria-label', 'Choose a photo of ' + name);
    P.forEach(function (p, i) {
      var b = el('button', 'g24-th'), t = new Image(); b.type = 'button'; b.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + N);
      t.alt = ''; t.width = 56; t.height = 56; t.loading = 'lazy'; t.decoding = 'async'; t.draggable = false;
      t.src = p.hero ? (im0.getAttribute('data-fb') || p.src) : U(p.r, 'square');
      t.onerror = function () { b.classList.add('g24-th-err'); t.removeAttribute('src'); };
      b.appendChild(t); b.addEventListener('click', function () { go(i); }); strip.appendChild(b); TH.push(b);
    });
    // "View all photos" (Eduardo, 24 Dec): every photo of this snake at once, in a grid (also on phones, where the thumbnails hide)
    var va = el('button', 'g24-all-btn', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg><span>View all ' + N + ' photos</span>');
    va.type = 'button'; va.setAttribute('aria-haspopup', 'dialog'); va.addEventListener('click', function () { openAll(); }); strip.appendChild(va);
  }
  // only the photo on screen and its neighbours are fetched
  function want(i) {
    var p = P[i]; if (!p || p.hero || p.req) return; p.req = 1;
    p.sl.classList.add('g24-ld');
    p.img.onload = function () { p.sl.classList.remove('g24-ld'); p.bg.style.backgroundImage = 'url("' + (p.img.currentSrc || p.img.src) + '")'; };
    p.img.onerror = function () { p.sl.classList.remove('g24-ld'); p.sl.classList.add('g24-err');
      if (!p.sl.querySelector('.g24-errm')) p.sl.appendChild(el('p', 'g24-errm', 'This photo could not be loaded right now. <a href="https://www.inaturalist.org/photos/' + p.r[0] + '" rel="noopener">See it on iNaturalist</a>')); };
    p.img.sizes = '(min-width:900px) 640px, 100vw';
    p.img.srcset = U(p.r, 'medium') + ' 500w, ' + U(p.r, 'large') + ' 1024w';
    p.img.src = U(p.r, 'medium');
  }
  var cur = 0;
  function label(i) { var t = tags(P[i].r); return 'Photo ' + (i + 1) + ' of ' + N + (t.length ? ' \u00b7 ' + t.join(' \u00b7 ') : ''); }
  function go(i, quiet) {
    i = Math.max(0, Math.min(N - 1, i));
    var moved = i !== cur; cur = i;
    tr.style.transition = quiet || RM ? 'none' : '';
    tr.style.transform = 'translate3d(' + (-100 * i) + '%,0,0)';
    P.forEach(function (p, k) { if (k === i) p.sl.removeAttribute('aria-hidden'); else p.sl.setAttribute('aria-hidden', 'true'); });
    want(i); want(i + 1); want(i - 1);
    cap.innerHTML = i === 0 ? P[0].cap : credit(P[i].r);
    count.textContent = label(i);
    prev.disabled = i === 0; next.disabled = i === N - 1;
    TH.forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    if (strip && TH[i]) { var b = TH[i], l = b.offsetLeft - strip.offsetLeft, r = l + b.offsetWidth; if (l < strip.scrollLeft) strip.scrollLeft = l - 8; else if (r > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = r - strip.clientWidth + 8; }
    return moved;
  }
  prev.addEventListener('click', function (e) { e.stopPropagation(); go(cur - 1); });
  next.addEventListener('click', function (e) { e.stopPropagation(); go(cur + 1); });
  vp.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(cur + (e.key === 'ArrowLeft' ? -1 : 1)); }
    else if ((e.key === 'Enter' || e.key === ' ') && e.target === vp) { e.preventDefault(); openViewer(cur); }
  });
  if (strip) strip.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(cur + (e.key === 'ArrowLeft' ? -1 : 1)); if (TH[cur]) TH[cur].focus({ preventScroll: true }); }
  });
  // swipe: the photos follow the finger sideways; a flick or more than a fifth of the width moves on (two fingers = the browser's zoom)
  var sw = null, dragged = false;
  vp.addEventListener('pointerdown', function (e) {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0) || e.target.closest('.g24-nav')) { sw = null; return; }
    sw = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId, on: false, w: vp.clientWidth };
    dragged = false;
  });
  vp.addEventListener('pointermove', function (e) {
    if (!sw || e.pointerId !== sw.id) return;
    var dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) { if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.2) { sw.on = true; try { vp.setPointerCapture(e.pointerId); } catch (_) {} } else if (Math.abs(dy) > 10) { sw = null; return; } else return; }
    dragged = true;
    var edge = (cur === 0 && dx > 0) || (cur === N - 1 && dx < 0) ? 0.3 : 1; // a soft stop at the first and last photo
    tr.style.transition = 'none'; tr.style.transform = 'translate3d(calc(' + (-100 * cur) + '% + ' + (dx * edge) + 'px),0,0)';
  });
  function swEnd(e) {
    if (!sw || e.pointerId !== sw.id) return;
    var s = sw; sw = null; if (!s.on) return;
    var dx = e.clientX - s.x, v = Math.abs(dx) / Math.max(1, e.timeStamp - s.t);
    var to = cur; if (e.type === 'pointerup' && (Math.abs(dx) > s.w * 0.2 || (v > 0.45 && Math.abs(dx) > 30))) to = cur + (dx < 0 ? 1 : -1);
    tr.style.transition = ''; go(to);
    setTimeout(function () { dragged = false; }, 50);
  }
  vp.addEventListener('pointerup', swEnd); vp.addEventListener('pointercancel', swEnd);
  vp.addEventListener('dragstart', function (e) { e.preventDefault(); });
  // a tap / click on the photo: full screen (in the capture phase, so the page's single-photo viewer does not open as well)
  vp.addEventListener('click', function (e) { if (e.target.closest('.g24-nav')) return; e.stopPropagation(); e.preventDefault(); if (dragged) { dragged = false; return; } openViewer(cur); }, true);
  im0.style.cursor = 'zoom-in';
  go(0, true);

  // ---- full screen ----
  function openViewer(start) {
    var i = start, op = D.activeElement;
    var o = el('div', 'sp-lb g24-lb'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    var fr = el('div', 'sp-lb-f g24-lbf'), big = new Image(); big.draggable = false; fr.appendChild(big);
    var ld = el('span', 'g24-spin'); ld.setAttribute('aria-hidden', 'true'); fr.appendChild(ld);
    var lp = el('button', 'g24-nav g24-lnav g24-prev', LEFT), ln = el('button', 'g24-nav g24-lnav g24-next', RIGHT);
    lp.type = ln.type = 'button'; lp.setAttribute('aria-label', 'Previous photo'); ln.setAttribute('aria-label', 'Next photo');
    var zb = el('div', 'sp-lb-z', '<button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="out" aria-label="Zoom out">&minus;</button><button type="button" data-z="0" aria-label="Fit the photo">&#8635;</button>');
    var cp = el('div', 'g24-lbc'), nm = el('p', 'g24-lbn'), ct = el('p', 'g24-lbk'), cr = el('p', 'g24-lbcr'), acts = el('div', 'g24-lba');
    nm.innerHTML = '<b>' + esc(name) + '</b>' + (sci && sci !== name ? ' <i>' + esc(sci) + '</i>' : ''); ct.setAttribute('aria-live', 'polite');
    var more = el('a', 'g24-btn g24-more', 'See more info'); more.href = '#h-qf';
    more.addEventListener('click', function (e) { e.preventDefault(); close(); var q = D.getElementById('h-qf') || D.querySelector('.fg-lead'); if (q) q.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' }); });
    acts.appendChild(more);
    var rb = D.querySelector('.sp-realbtn');
    if (rb) { var b3 = el('button', 'g24-btn g24-3d', 'Explore in 3D'); b3.type = 'button'; b3.addEventListener('click', function () { close(); rb.click(); }); acts.appendChild(b3); }
    cp.appendChild(nm); cp.appendChild(ct); cp.appendChild(cr); cp.appendChild(acts);
    var hint = el('p', 'sp-lb-h', 'Pinch, scroll or double-tap to zoom &middot; swipe or use the arrows for the next photo');
    var x = el('button', 'sp-lb-x', '&times;'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    o.appendChild(fr); o.appendChild(zb); o.appendChild(cp); o.appendChild(hint); o.appendChild(lp); o.appendChild(ln); o.appendChild(x);
    D.body.appendChild(o); D.documentElement.classList.add('g24-lock');
    try { x.focus({ preventScroll: true }); } catch (e) {}
    var Z = { k: 1, x: 0, y: 0 }, PT = {}, last = null, pin = null, moved = false, tap = 0, full = '';
    function ap(an) { var w = fr.clientWidth, h = fr.clientHeight, mx = (Z.k - 1) * w / 2, my = (Z.k - 1) * h / 2; Z.x = Math.max(-mx, Math.min(mx, Z.x)); Z.y = Math.max(-my, Math.min(my, Z.y));
      big.style.transition = an ? 'transform .18s ease-out' : 'none'; big.style.transform = 'translate(' + Z.x + 'px,' + Z.y + 'px) scale(' + Z.k + ')'; fr.classList.toggle('zoomed', Z.k > 1.01);
      if (Z.k >= 1.6 && full) { var u = full; full = ''; var O = new Image(); O.onload = function () { if (O.dataset.i == i) big.src = O.src; }; O.dataset.i = i; O.src = u; } }
    function zt(k, cx, cy, an) { k = Math.max(1, Math.min(6, k)); var w = fr.clientWidth, h = fr.clientHeight, ox = cx - w / 2, oy = cy - h / 2; Z.x = ox - (ox - Z.x) * k / Z.k; Z.y = oy - (oy - Z.y) * k / Z.k; Z.k = k; ap(an); }
    function z0(an) { Z.k = 1; Z.x = 0; Z.y = 0; ap(an); }
    function show(j, dir) {
      j = Math.max(0, Math.min(N - 1, j)); i = j; var p = P[j];
      z0(false);
      var w = p.hero ? (im0.naturalWidth || 3) : p.r[2], h = p.hero ? (im0.naturalHeight || 2) : p.r[3];
      fr.style.setProperty('--ar', (w / h).toFixed(4));
      fr.classList.remove('g24-in-l', 'g24-in-r'); if (dir && !RM) { void fr.offsetWidth; fr.classList.add(dir < 0 ? 'g24-in-l' : 'g24-in-r'); }
      big.alt = p.hero ? im0.alt : (p.img && p.img.alt) || name;
      var s0, L, O;
      if (p.hero) { s0 = p.src; L = /\/medium\./.test(s0) ? s0.replace('/medium.', '/large.') : ''; O = L ? s0.replace('/medium.', '/original.') : ''; }
      else { s0 = U(p.r, 'medium'); L = U(p.r, 'large'); O = U(p.r, 'original'); }
      big.onerror = function () { if (big.src !== s0 && s0) big.src = s0; };
      big.src = s0; full = O;
      if (L) { fr.classList.add('g24-ldg'); var Li = new Image(); Li.onload = function () { if (i === j) { big.src = L; fr.classList.remove('g24-ldg'); } }; Li.onerror = function () { if (i === j) fr.classList.remove('g24-ldg'); }; Li.src = L; }
      else fr.classList.remove('g24-ldg');
      // the neighbours' large copies come next, so the arrows feel instant
      [j - 1, j + 1].forEach(function (k) { var q = P[k]; if (q && !q.hero && !q.pre) { q.pre = 1; var n = new Image(); n.src = U(q.r, 'large'); } });
      ct.textContent = label(j);
      cr.innerHTML = j === 0 ? P[0].cap : credit(p.r);
      lp.disabled = j === 0; ln.disabled = j === N - 1;
      o.setAttribute('aria-label', label(j) + ': ' + name);
    }
    fr.addEventListener('pointerdown', function (e) { try { fr.setPointerCapture(e.pointerId); } catch (_) {} PT[e.pointerId] = [e.clientX, e.clientY, e.timeStamp]; moved = false; var ids = Object.keys(PT);
      if (ids.length === 2) { var a = PT[ids[0]], b = PT[ids[1]]; pin = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: Z.k }; } last = [e.clientX, e.clientY]; if (ids.length === 1) fr._sw = { x: e.clientX, y: e.clientY, t: e.timeStamp, k: Z.k }; else fr._sw = null; });
    fr.addEventListener('pointermove', function (e) { if (!PT[e.pointerId]) return; PT[e.pointerId] = [e.clientX, e.clientY]; var ids = Object.keys(PT), r = fr.getBoundingClientRect();
      if (ids.length === 2 && pin) { var a = PT[ids[0]], b = PT[ids[1]]; zt(pin.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pin.d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, false); moved = true; fr._sw = null; }
      else if (ids.length === 1 && last && Z.k > 1) { Z.x += e.clientX - last[0]; Z.y += e.clientY - last[1]; ap(false); if (Math.abs(e.clientX - last[0]) + Math.abs(e.clientY - last[1]) > 1) moved = true; }
      else if (ids.length === 1 && fr._sw && Math.abs(e.clientX - fr._sw.x) + Math.abs(e.clientY - fr._sw.y) > 8) moved = true;
      last = [e.clientX, e.clientY]; });
    function up(e) { delete PT[e.pointerId]; if (Object.keys(PT).length < 2) pin = null;
      var s = fr._sw; fr._sw = null;
      if (s && e.type === 'pointerup' && s.k <= 1.01 && Z.k <= 1.01) { var dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (Math.abs(dx) > 50 && Math.abs(dy) < Math.abs(dx) * 0.7 && e.timeStamp - s.t < 800) { show(i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); tap = 0; return; }
        if (Math.abs(dx) + Math.abs(dy) > 10) return; }
      if (!moved && e.type === 'pointerup') { var n = Date.now(), r = fr.getBoundingClientRect();
        if (n - tap < 320) { if (Z.k > 1.01) z0(true); else zt(2.5, e.clientX - r.left, e.clientY - r.top, true); tap = 0; } else tap = n; } }
    fr.addEventListener('pointerup', up); fr.addEventListener('pointercancel', up);
    fr.addEventListener('wheel', function (e) { e.preventDefault(); var r = fr.getBoundingClientRect(); zt(Z.k * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX - r.left, e.clientY - r.top, false); }, { passive: false });
    zb.addEventListener('click', function (e) { var b = e.target.closest('[data-z]'); if (!b) return; var z = b.getAttribute('data-z'); if (z === '0') z0(true); else zt(Z.k * (z === 'in' ? 1.6 : 1 / 1.6), fr.clientWidth / 2, fr.clientHeight / 2, true); });
    lp.addEventListener('click', function (e) { e.stopPropagation(); show(i - 1, -1); });
    ln.addEventListener('click', function (e) { e.stopPropagation(); show(i + 1, 1); });
    function close() { o.remove(); if (!D.querySelector('.g24-all')) D.documentElement.classList.remove('g24-lock'); D.removeEventListener('keydown', k, true); go(i, true); try { (op && op.isConnected && op !== D.body ? op : vp).focus({ preventScroll: true }); } catch (e) {} }
    function k(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key === 'Tab') { var f = [].slice.call(o.querySelectorAll('button:not([disabled]), a[href]')).filter(function (q) { return q.offsetParent !== null; }); if (!f.length) return;
        var n = f.indexOf(D.activeElement); if (e.shiftKey && n <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (n === f.length - 1 || n < 0)) { e.preventDefault(); f[0].focus(); } return; }
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      var zz = function (v) { var q = zb.querySelector('[data-z="' + v + '"]'); if (q) q.click(); };
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { if (Z.k > 1.01) return; e.preventDefault(); e.stopPropagation(); show(i + (e.key === 'ArrowLeft' ? -1 : 1), e.key === 'ArrowLeft' ? -1 : 1); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); zz('in'); } else if (e.key === '-' || e.key === '_') { e.preventDefault(); zz('out'); } else if (e.key === '0') { e.preventDefault(); zz('0'); }
    }
    o.addEventListener('click', function (e) { if (e.target === o || e.target === x || e.target === hint) close(); });
    D.addEventListener('keydown', k, true);
    show(i);
  }
  // ---- View all photos: a grid of every photo, each at its own shape (nothing cropped), grouped by life stage only when
  // iNaturalist's annotations give more than one (Adults / Juveniles); photos without that record are "Life stage not recorded".
  // Colour forms, habitat and close-ups are not recorded by the source, so they are never used as groups. Thumbnails: iNaturalist's
  // 240 px copies, loaded lazily. A photo opens full screen; Esc or Close returns to the page.
  function openAll() {
    var op = D.activeElement, o = el('div', 'g24-all'); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'All ' + N + ' photos of ' + name);
    var pn = el('div', 'g24-all-in'), hd = el('div', 'g24-all-hd');
    hd.innerHTML = '<h2>' + esc(name) + (sci && sci !== name ? ' <i>' + esc(sci) + '</i>' : '') + '</h2><p>' + N + ' photos &middot; tap a photo to see it full screen</p>';
    var x = el('button', 'g24-all-x', '&times;'); x.type = 'button'; x.setAttribute('aria-label', 'Close all photos'); hd.appendChild(x);
    pn.appendChild(hd); o.appendChild(pn);
    var life = function (p) { var t = (p.r && p.r[7]) || []; return t.indexOf('Juvenile') >= 0 ? 'Juveniles' : t.indexOf('Adult') >= 0 ? 'Adults' : ''; };
    var groups = {}, order = ['Adults', 'Juveniles', ''];
    P.forEach(function (p, i) { (groups[life(p)] = groups[life(p)] || []).push(i); });
    var named = order.filter(function (g) { return g && groups[g]; }), split = named.length > 1 || (named.length === 1 && groups['']);
    order.forEach(function (g) {
      if (!groups[g]) return;
      if (split) pn.appendChild(el('h3', 'g24-all-g', esc(g || 'Life stage not recorded') + ' <span>' + groups[g].length + '</span>'));
      var grid = el('div', 'g24-all-grid');
      groups[g].forEach(function (i) {
        var p = P[i], b = el('button', 'g24-all-it'), im = new Image(), w = p.hero ? (im0.naturalWidth || 3) : p.r[2], h = p.hero ? (im0.naturalHeight || 2) : p.r[3];
        b.type = 'button'; b.setAttribute('aria-label', 'Photo ' + (i + 1) + ' of ' + N + ', open full screen');
        im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.draggable = false; im.width = 240; im.height = Math.round(240 * h / w);
        im.src = p.hero ? (im0.getAttribute('data-fb') || p.src) : U(p.r, 'small');
        im.onerror = function () { b.classList.add('g24-all-err'); im.removeAttribute('src'); };
        var t = tags(p.r), who = p.hero ? (cap.textContent.split('\u00b7')[0] || '').replace(/^\s*Photo:\s*/, '').trim() : (p.r[4] || 'iNaturalist user');
        var c = el('span', 'g24-all-c', '<b>Photo ' + (i + 1) + ' of ' + N + '</b>' + (t.length ? ' &middot; ' + esc(t.join(' \u00b7 ')) : '') + '<br>' + esc(who) + (p.hero ? '' : ' &middot; ' + (p.r[5] ? 'CC BY 4.0' : 'CC0 1.0')));
        b.appendChild(im); b.appendChild(c); b.addEventListener('click', function () { openViewer(i); }); grid.appendChild(b);
      });
      pn.appendChild(grid);
    });
    D.body.appendChild(o); D.documentElement.classList.add('g24-lock');
    try { x.focus({ preventScroll: true }); } catch (e) {}
    function close() { o.remove(); D.removeEventListener('keydown', k); if (!D.querySelector('.g24-lb')) D.documentElement.classList.remove('g24-lock'); try { (op && op.isConnected ? op : vp).focus({ preventScroll: true }); } catch (e) {} }
    function k(e) {
      if (D.querySelector('.g24-lb')) return; // (the full-screen photo handles its own keys)
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') { var f = [].slice.call(o.querySelectorAll('button')); var n = f.indexOf(D.activeElement);
        if (e.shiftKey && n <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && (n === f.length - 1 || n < 0)) { e.preventDefault(); f[0].focus(); } }
    }
    x.addEventListener('click', close); o.addEventListener('click', function (e) { if (e.target === o) close(); });
    D.addEventListener('keydown', k);
  }
  window.SL_G24_PAGE = { n: N, state: function () { return { i: cur, n: N, label: count.textContent }; }, go: go, open: openViewer, all: openAll };
})();
// ==== gallery-p24 (end) ====

// ==== sightings-p25 (25 Dec 2026, Eduardo: live iNaturalist sightings still missing) - "Recent sightings on iNaturalist" ====
// Copied into species/sp.js (species pages) and species/country.js (country, state/province and city pages) by build_species.py.
// The page carries an empty section (.p25-obs, built by build_species.py / build_regions.py) that says what it will ask for:
//   data-p25-tid    the species' iNaturalist taxon id (data/inat-taxa.json, exact accepted name), or
//   data-p25-sci    its scientific name when there is no exact taxon (asked by name, then only that exact name or its
//                   subspecies is kept)
//   data-p25-place  an iNaturalist place id (data/inat-places.json), or data-p25-box "swlat,swlng,nelat,nelng" (the region's map
//                   rectangle - the section says it may reach past the border), or data-p25-ll "lat,lng,radius-km" (a city)
// Rules: real public observations only (research grade, iNaturalist API v2), never made up, never cached as if new; ONE request per
// page view, asked only when the section scrolls into view (so a reader who never gets there - and search-engine crawlers, whose
// user agent is also skipped - cost iNaturalist nothing); 15-minute copy in sessionStorage; the app's SL_INAT_BUSY signal is
// raised while asking. Photo shown only when ITS licence is CC0 or CC BY (tools/licence/policy.py), with the photographer's
// credit; every card links to the original observation and names its observer (no SnakeList account is made for anyone).
// Obscured / private positions: no coordinates are ever shown - only iNaturalist's public place text, marked "approximate".
(function () {
  var D = document, W = window;
  if (W.SL_P25_MOUNT) return;
  // mount(section, now): now = ask at once (the app's species sheet, opened by a tap); otherwise when it scrolls into view
  W.SL_P25_MOUNT = function (S, now) {
  if (!S || !S.getAttribute('data-p25')) return;
  if (S.__p25) { S.__p25.cancel(); }
  var body = S.querySelector('.p25-body'), dead = false;
  var API = 'https://api.inaturalist.org/v2/observations', WEB = 'https://www.inaturalist.org/observations';
  var FIELDS = 'id,uri,quality_grade,observed_on,created_at,place_guess,obscured,geoprivacy,taxon_geoprivacy,license_code,' +
    'taxon.id,taxon.name,taxon.rank,taxon.preferred_common_name,taxon.ancestor_ids,user.login,user.name,photos.id,photos.url,photos.license_code,photos.attribution';
  var lang = 'en'; try { lang = (localStorage.getItem('sl-lang') || D.documentElement.lang || 'en').slice(0, 2).toLowerCase(); } catch (e) {}
  var PT = lang === 'pt';
  var T = PT ? {
    wait: 'A carregar observações recentes do iNaturalist…', obs: 'Observado', up: 'carregado', by: 'por', rg: 'Grau de pesquisa',
    approx: 'local aproximado (oculto pelo iNaturalist)', noplace: 'Local não indicado', orig: 'Ver observação original',
    nophoto: 'Foto no iNaturalist', nolic: 'A licença da foto não permite que o SnakeList a mostre', err: 'O iNaturalist está temporariamente indisponível. Nenhuma observação foi inventada ou guardada para a substituir.',
    again: 'Tentar de novo', none: 'Ainda não há observações de grau de pesquisa no iNaturalist para isto.',
    count: function (n, t) { return 'As ' + n + ' observações mais recentes (pela data de observação) de ' + t.toLocaleString('pt-PT') + ' de grau de pesquisa no iNaturalist.'; },
    all: 'Ver todas no iNaturalist', bot: 'As observações recentes carregam quando abre esta secção.', ph: 'Foto'
  } : {
    wait: 'Loading recent observations from iNaturalist…', obs: 'Observed', up: 'uploaded', by: 'by', rg: 'Research Grade',
    approx: 'approximate (obscured by iNaturalist)', noplace: 'Place not given', orig: 'View original observation',
    nophoto: 'Photo on iNaturalist', nolic: 'Its licence does not let SnakeList show it here', err: 'iNaturalist is temporarily unavailable. Nothing old or made up is shown instead.',
    again: 'Try again', none: 'No research-grade observations on iNaturalist yet.',
    count: function (n, t) { return 'The ' + n + ' most recently observed of ' + t.toLocaleString('en-US') + ' research-grade observations on iNaturalist.'; },
    all: 'See them all on iNaturalist', bot: 'Recent observations load when this section is opened.', ph: 'Photo'
  };
  // SnakeList's own Portuguese words here: the page's Google translation (sl-lang) must not translate them a second time
  if (PT) body.setAttribute('translate', 'no');
  var none = S.getAttribute('data-p25-none'); if (none && !PT) T.none = none;
  var CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function licOk(c) { c = String(c || '').toLowerCase(); return c === 'cc0' || c === 'cc-by'; }
  function licLabel(c) { return String(c || '').toLowerCase() === 'cc0' ? 'CC0 1.0' : 'CC BY 4.0'; }
  function deed(c) { return String(c || '').toLowerCase() === 'cc0' ? 'https://creativecommons.org/publicdomain/zero/1.0/' : 'https://creativecommons.org/licenses/by/4.0/'; }
  function credit(att, fb) { var m = /^\(c\)\s*(.+?),\s*(some|no) rights reserved/i.exec(att || ''); return m ? m[1] : (fb || 'iNaturalist user'); }
  function day(iso) {
    if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); if (p.length < 3) return iso;
    try { return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(PT ? 'pt-PT' : 'en-US', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return iso; }
  }
  function local(t) { if (!t) return ''; var d = new Date(t); if (isNaN(d)) return ''; return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var tid = S.getAttribute('data-p25-tid'), sci = S.getAttribute('data-p25-sci'), place = S.getAttribute('data-p25-place'),
    box = S.getAttribute('data-p25-box'), ll = S.getAttribute('data-p25-ll'), N = +(S.getAttribute('data-p25-n') || 8);
  // what is asked (the same words go to iNaturalist's own website for "See them all")
  var q = ['verifiable=true', 'quality_grade=research', 'captive=false'];
  if (tid) q.push('taxon_id=' + tid); else if (sci) q.push('taxon_name=' + encodeURIComponent(sci)); else q.push('taxon_id=85553');
  if (place) q.push('place_id=' + place);
  else if (box) { var b = box.split(','); q.push('swlat=' + b[0], 'swlng=' + b[1], 'nelat=' + b[2], 'nelng=' + b[3]); }
  else if (ll) { var l = ll.split(','); q.push('lat=' + l[0], 'lng=' + l[1], 'radius=' + l[2]); }
  var web = WEB + '?' + q.concat(['order_by=observed_on', 'order=desc']).join('&') + (tid || sci ? '' : '&iconic_taxa=Reptilia');
  var all = S.querySelector('a.p25-all'); if (all) { all.href = web; all.textContent = T.all; }
  var url = API + '?' + q.join('&') + '&order_by=observed_on&order=desc&per_page=' + (sci && !tid ? 30 : N) + '&fields=' + FIELDS;
  var KEY = 'sl-p25:' + url;
  function keep(o) {
    var t = o && o.taxon; if (!t || !t.name) return false;
    if ((t.ancestor_ids || []).indexOf(85553) < 0 && t.id !== 85553) return false; // snakes only (Serpentes)
    if (tid) return t.id === +tid || (t.ancestor_ids || []).indexOf(+tid) >= 0; // that species or one of its subspecies
    if (sci && !tid) { var n = t.name.toLowerCase(), s = sci.toLowerCase(); return n === s || n.indexOf(s + ' ') === 0; }
    return true;
  }
  function card(o) {
    var t = o.taxon || {}, ph = (o.photos || []).filter(function (p) { return p && p.url && licOk(p.license_code); })[0];
    var who = o.user ? (o.user.login || '') : '', whoName = o.user ? (o.user.name || '') : '';
    var approx = !!(o.obscured || (o.geoprivacy && o.geoprivacy !== 'open') || (o.taxon_geoprivacy && o.taxon_geoprivacy !== 'open'));
    var parts = String(o.place_guess || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    // an obscured observation: only the last two parts of the public place text (region, country) - never a precise spot
    var pl = (approx || !licOk(o.license_code)) ? parts.slice(-2).join(', ') : parts.join(', ');
    var link = 'https://www.inaturalist.org/observations/' + o.id, up = local(o.created_at);
    var common = t.preferred_common_name || '', name = common ? common.charAt(0).toUpperCase() + common.slice(1) : t.name;
    var img = ph ? '<a class="p25-ph" href="' + link + '" rel="noopener" target="_blank" aria-label="' + esc(T.orig + ': ' + name) + '"><img src="' + esc(ph.url.replace('/square.', '/small.')) +
      '" alt="' + esc(name + (o.observed_on ? ', ' + day(o.observed_on) : '')) + '" loading="lazy" decoding="async" width="240" height="180"></a>'
      : (o.photos || []).length ? '<a class="p25-ph p25-noph" href="' + link + '" rel="noopener" target="_blank" title="' + esc(T.nolic) + '">' + CAM + '<span>' + esc(T.nophoto) + '</span><span class="p25-sr"> (' + esc(T.nolic) + ')</span></a>' : '';
    return '<li class="p25-card" data-oid="' + o.id + '">' + img + '<div class="p25-b">' +
      '<p class="p25-n">' + esc(name) + '</p>' + (common ? '<p class="p25-sci" translate="no"><i>' + esc(t.name) + '</i></p>' : '') +
      '<p class="p25-m">' + esc(T.obs) + ' ' + esc(day(o.observed_on)) + (up && o.observed_on && up !== o.observed_on ? ' <small>&middot; ' + esc(T.up) + ' ' + esc(day(up)) + '</small>' : '') + '</p>' +
      '<p class="p25-m">' + esc(pl || T.noplace) + (approx ? ' <span class="p25-ap">' + esc(T.approx) + '</span>' : '') + '</p>' +
      '<p class="p25-m">' + esc(T.by) + ' <b translate="no">' + esc(who || whoName || 'iNaturalist user') + '</b> <span class="p25-rg">' + esc(T.rg) + '</span></p>' +
      (ph ? '<p class="p25-cr">' + esc(T.ph) + ': ' + esc(credit(ph.attribution, whoName || who)) + ' &middot; <a href="' + deed(ph.license_code) + '" rel="license noopener" target="_blank">' + licLabel(ph.license_code) + '</a></p>' : '') +
      '<a class="p25-orig" href="' + link + '" rel="noopener" target="_blank">' + esc(T.orig) + '</a></div></li>';
  }
  function show(d) {
    var L = (d.results || []).filter(keep).slice(0, N), tot = d.total_results || 0;
    S.setAttribute('data-p25-state', L.length ? 'ok' : 'empty');
    if (!L.length) { body.innerHTML = '<p class="p25-empty">' + esc(T.none) + '</p>'; return; }
    body.innerHTML = '<p class="p25-count">' + esc(T.count(L.length, sci && !tid ? Math.max(L.length, tot) : tot)) + '</p><ul class="p25-grid">' + L.map(card).join('') + '</ul>';
  }
  function fail() {
    S.setAttribute('data-p25-state', 'err');
    body.innerHTML = '<div class="p25-err" role="status"><p>' + esc(T.err) + '</p><button type="button" class="p25-again">' + esc(T.again) + '</button></div>';
    body.querySelector('.p25-again').addEventListener('click', function () { load(true); });
  }
  var asked = 0;
  // the app's signal: other iNaturalist users on the page (the photo finder) wait while this asks
  if (!W.__p25busy) { W.__p25busy = 1; var prevBusy = W.SL_INAT_BUSY; W.SL_INAT_BUSY = function () { return Date.now() - (W.__p25at || 0) < 60000 || (typeof prevBusy === 'function' && prevBusy()); }; }
  function load(again) {
    if (asked && !again) return; asked = 1;
    try { var c = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (c && Date.now() - c.t < 9e5 && !again) { show(c.d); return; } } catch (e) {}
    S.setAttribute('data-p25-state', 'loading');
    body.innerHTML = '<p class="p25-wait">' + esc(T.wait) + '</p><ul class="p25-grid p25-sk" aria-hidden="true">' + new Array(Math.min(N, 4) + 1).join('<li class="p25-card"><span class="p25-ph"></span><div class="p25-b"><i></i><i></i><i></i></div></li>') + '</ul>';
    W.__p25at = Date.now(); W.__p25req = (W.__p25req || 0) + 1;
    fetch(url, { headers: { Accept: 'application/json' } }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (d) {
      if (dead) return;
      try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: { total_results: d.total_results, results: d.results } })); } catch (e) {}
      show(d);
    }).catch(function () { if (!dead) fail(); });
  }
  var io = null;
  S.__p25 = { cancel: function () { dead = true; if (io) io.disconnect(); } };
  W.SL_P25 = { load: load, url: url, web: web, state: function () { return S.getAttribute('data-p25-state') || 'idle'; } };
  // search-engine crawlers and link previews: no request (the section's static text and link stay)
  if (now) { load(); return; }
  if (/bot|crawl|spider|slurp|bingpreview|facebookexternalhit|lighthouse|headlesschrome\/[\d.]+ .*google/i.test(navigator.userAgent || '')) { body.innerHTML = '<p class="p25-wait">' + esc(T.bot) + '</p>'; return; }
  body.innerHTML = '<p class="p25-wait">' + esc(T.bot) + '</p>';
  if ('IntersectionObserver' in W) {
    io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); load(); } }, { rootMargin: '250px 0px' });
    io.observe(S);
  } else load();
  // a link to #recent-sightings opens it at once
  if (location.hash === '#recent') load();
  };
  var S0 = D.querySelector('.p25-obs[data-p25]:not([data-p25-manual])');
  if (S0) W.SL_P25_MOUNT(S0);
})();
