(function(){if(!document.documentElement.classList.contains('sl-pv-design'))return;[].forEach.call(document.querySelectorAll('#cy-v option[value=hl]'),function(o){o.textContent=o.textContent.replace(/^Harmless/,'Low risk')});var q=document.getElementById('cy-jq');if(q){q.type='search';q.placeholder='Go to another country\u2026'}})();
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
(function(){function nf(t){if(!t||t.tagName!=='IMG'||t.dataset.nf)return;var h=t.closest&&t.closest('.pl-hero');if(h){h.remove();return}t.dataset.nf=1;var d=document.createElement('span');d.className='sl-nophoto';d.setAttribute('role','img');d.setAttribute('aria-label',t.alt||'Photo unavailable');d.textContent='Photo unavailable';if(t.width&&t.height)d.style.aspectRatio=t.width+'/'+t.height;t.replaceWith(d)}
window.addEventListener('error',function(e){nf(e.target)},true);[].forEach.call(document.images,function(i){if(i.complete&&!i.naturalWidth&&i.getAttribute('src'))nf(i)})})();
(function(){
var grid=document.getElementById('cy-grid'),PAGE=60,shown=PAGE;
// the country picker: every country page, typed to search
var jump=document.getElementById('cy-jump'),jq=document.getElementById('cy-jq'),dl=document.getElementById('cy-clist'),C=null;
function loadC(){if(C)return;C={};fetch('../countries.json').then(function(r){return r.ok?r.json():{}}).then(function(o){C=o;dl.innerHTML=Object.keys(o).map(function(n){return '<option value="'+n.replace(/"/g,'&quot;')+'">'}).join('')}).catch(function(){})}
if(jq){jq.addEventListener('focus',loadC);jq.addEventListener('change',function(){go(false)})}
function go(sub){var v=(jq.value||'').trim().toLowerCase(),hit=null;for(var k in C)if(k.toLowerCase()===v){hit=k;break}
if(!hit&&sub){for(var k2 in C)if(k2.toLowerCase().indexOf(v)===0){hit=k2;break}}if(hit){location.href=C[hit];return true}return false}
if(jump)jump.addEventListener('submit',function(e){e.preventDefault();loadC();if(!go(true)&&C&&Object.keys(C).length)jq.setCustomValidity('No country called that in SnakeList'),jq.reportValidity(),setTimeout(function(){jq.setCustomValidity('')},1500)});
if(!grid)return;
var items=[].slice.call(grid.children),total=items.length,count=document.getElementById('cy-count'),empty=document.getElementById('cy-empty'),more=document.getElementById('cy-more');
var q=document.getElementById('cy-q'),fv=document.getElementById('cy-v'),ff=document.getElementById('cy-f'),fs=document.getElementById('cy-s'),reset=document.getElementById('cy-reset');
items.forEach(function(li,i){li._t=(li.textContent+' '+li.dataset.f).toLowerCase();li._i=i});
function cmp(a,b){var s=fs?fs.value:'n',x,y;
if(s==='s'){x=a.dataset.s;y=b.dataset.s}else if(s==='f'){x=(a.dataset.f||'~')+' '+a.dataset.n;y=(b.dataset.f||'~')+' '+b.dataset.n}else{x=a.dataset.n;y=b.dataset.n}
var r=x<y?-1:x>y?1:(a.dataset.s<b.dataset.s?-1:a.dataset.s>b.dataset.s?1:0);if(s==='nr'){r=-r;if(a.dataset.n.charAt(0)==='~'!==(b.dataset.n.charAt(0)==='~'))r=-r}return r}
function vok(li,v){var h=li.dataset.h;return v==='1'||v==='0'?li.dataset.v===v:h===v}
// the app's other checklist filters (type, habitat, constrictor, popular, rare...): one at a time, from the counts above
var xf='',xl='',xfp=document.getElementById('cy-xfp');
function xok(li){var p=xf.split(':');if(p[0]==='k')return (li.dataset.k||'').indexOf(p[1])>=0;if(p[0]==='t')return li.dataset.t===p[1];if(p[0]==='hb')return (' '+(li.dataset.hb||'')+' ').indexOf(' '+p[1]+' ')>=0;return true}
var dbtn=[].slice.call(document.querySelectorAll('button.cy-dbtn'));
dbtn.forEach(function(b){b.addEventListener('click',function(){var d=b.dataset;
if(d.fv!=null){if(!fv)return;fv.value=fv.value===d.fv?'':d.fv}else if(d.ff!=null){if(!ff)return;ff.value=ff.value===d.ff?'':d.ff}else if(d.xf!=null){if(xf===d.xf){xf='';xl=''}else{xf=d.xf;xl=d.xl}}
apply();var l=document.getElementById('cy-list-h');if(l&&b.getAttribute('aria-pressed')==='true'){var sec=l.parentNode,r=sec.getBoundingClientRect();if(r.top>innerHeight*.6||r.top<0)sec.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})}})});
if(xfp)xfp.addEventListener('click',function(){xf='';xl='';apply()});
function apply(keep){
var t=q?q.value.trim().toLowerCase():'',v=fv?fv.value:'',f=ff?ff.value:'';
var hit=items.filter(function(li){return (!t||li._t.indexOf(t)>=0)&&(!v||vok(li,v))&&(!f||(f==='-'?!li.dataset.f:li.dataset.f===f))&&(!xf||xok(li))});
hit.sort(cmp);if(!keep)shown=PAGE;
var frag=document.createDocumentFragment();hit.forEach(function(li){frag.appendChild(li)});
items.forEach(function(li){li.hidden=true});grid.appendChild(frag);
hit.forEach(function(li,i){li.hidden=i>=shown});
var vis=Math.min(hit.length,shown);
if(count)count.textContent=hit.length===total?(vis===total?'Showing '+total+' species':'Showing '+vis+' of '+total+' species'):
(vis<hit.length?'Showing '+vis+' of '+hit.length+' matching species ('+total+' in all)':'Showing '+hit.length+' of '+total+' species');
empty.hidden=hit.length>0;more.hidden=hit.length<=shown;if(!more.hidden)more.textContent='Show more ('+(hit.length-shown)+' left)';
if(reset)reset.hidden=!(t||v||f||xf||(fs&&fs.value!=='n'));
if(xfp){xfp.hidden=!xf;xfp.textContent=xl+' ✕';xfp.setAttribute('aria-label','Remove the filter: '+xl)}
dbtn.forEach(function(b){var d=b.dataset;b.setAttribute('aria-pressed',String(d.fv!=null?d.fv===v:d.ff!=null?d.ff===f:d.xf===xf))})}
var qT=0;[q,fv,ff,fs].forEach(function(el){if(el)el.addEventListener(el===q?'input':'change',function(){clearTimeout(qT);if(el===q)qT=setTimeout(apply,150);else apply()})});
function clear(){xf='';xl='';if(q)q.value='';if(fv)fv.value='';if(ff)ff.value='';if(fs)fs.value='n';apply();(q||grid).focus&&q&&q.focus()}
if(reset)reset.addEventListener('click',clear);var cl=document.getElementById('cy-clear');if(cl)cl.addEventListener('click',clear);
more.addEventListener('click',function(){var first=shown;shown+=PAGE;apply(true);var li=grid.children[first];if(li){var a=li.querySelector('a');if(a)a.focus({preventScroll:true})}});
apply(true);
})();

(function(){[].forEach.call(document.querySelectorAll('.rg-pl'),function(w){var ul=w.querySelector('.rg-pul'),q=w.querySelector('.rg-pq input'),more=w.querySelector('.rg-pmore'),none=w.querySelector('.rg-pempty'),P=+w.dataset.page||60,shown=P;
var li=[].slice.call(ul.children);li.forEach(function(e){e._t=(e.dataset.t||e.textContent).toLowerCase()});
function run(){var t=q?q.value.trim().toLowerCase():'',k=0;li.forEach(function(e){var m=!t||e._t.indexOf(t)>=0;e.hidden=!m||k>=shown;if(m)k++});
none.hidden=k>0;more.hidden=k<=shown;if(!more.hidden)more.textContent='Show more ('+(k-shown)+' left)'}
if(q)q.addEventListener('input',function(){shown=P;run()});more.addEventListener('click',function(){var f=shown;shown+=P;run();var e=li.filter(function(x){return !x.hidden})[f];var a=e&&e.querySelector('a');if(a)a.focus({preventScroll:true})});run()})})();

// v4.80: every dropdown (Sort by, Venom, Family...) opens as a SnakeList panel, not the browser's plain list.
// The real <select> stays (hidden) underneath, so everything that reads or changes it keeps working.
(function(){
if(!document.querySelector||window.__slDd)return;window.__slDd=1;
var st=document.createElement('style');st.textContent=
'.sl-dd{position:relative;display:inline-block;vertical-align:middle;max-width:100%}'+
'.sl-dd>select.sl-dd-native{position:absolute!important;left:0;top:0;width:100%!important;height:100%!important;opacity:0!important;pointer-events:none!important}'+
'.sl-dd-btn{display:inline-flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;text-align:left;max-width:100%;background-image:none!important}'+
'.sl-dd-btn>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
'.sl-dd-btn::after{content:"";flex:none;width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg);opacity:.75;transition:transform .15s}'+
'.sl-dd-btn[aria-expanded=true]::after{transform:translateY(2px) rotate(-135deg)}'+
'.sl-dd-list{position:absolute;z-index:3000;left:0;top:calc(100% + 6px);min-width:100%;max-width:min(360px,calc(100vw - 24px));max-height:min(340px,60vh);overflow:auto;margin:0;padding:6px;list-style:none;box-sizing:border-box;'+
'background:var(--surface,var(--card,#fbfdf9));color:var(--text,#183020);border:1px solid var(--border,var(--line,#d5e4cf));border-radius:12px;box-shadow:0 12px 32px rgba(10,40,20,.22);font:500 14.5px/1.35 Inter,system-ui,sans-serif}'+
'.sl-dd-list[hidden]{display:none}.sl-dd-up .sl-dd-list{top:auto;bottom:calc(100% + 6px)}.sl-dd-right .sl-dd-list{left:auto;right:0}'+
'.sl-dd-list li{display:flex;align-items:center;gap:8px;padding:8px 12px 8px 10px;border-radius:8px;cursor:pointer;white-space:nowrap}'+
'.sl-dd-list li::before{content:"";flex:none;width:14px;text-align:center;font-weight:700;color:#3f9a45}'+
'.sl-dd-list li[aria-selected=true]{font-weight:650;color:#2e7d4f}.sl-dd-list li[aria-selected=true]::before{content:"\\2713"}'+
'.sl-dd-list li.act{background:rgba(88,179,81,.18)}.sl-dd-list li[aria-disabled=true]{opacity:.45;cursor:default}'+
':is([data-sl-theme=dark],[data-theme=dark]) .sl-dd-list li[aria-selected=true]{color:#9be07c}@media (prefers-color-scheme:dark){:root:not([data-sl-theme=light]):not([data-theme=light]) .sl-dd-list li[aria-selected=true]{color:#9be07c}}';
document.head.appendChild(st);
var n=0;
function enhance(sel){
  if(sel.dataset.slDd||sel.multiple||sel.size>1||sel.closest('.sl-dd'))return;
  if(sel.hidden||sel.getAttribute('aria-hidden')==='true')return;
  sel.dataset.slDd='1';var id='sl-dd-'+(++n);
  var w=document.createElement('span');w.className='sl-dd';sel.parentNode.insertBefore(w,sel);w.appendChild(sel);
  var cs=getComputedStyle(sel),b=document.createElement('button');b.type='button';b.className='sl-dd-btn '+(sel.className||'');
  ['font','color','background-color','border','border-radius','padding','min-height','height','box-shadow','letter-spacing'].forEach(function(k){b.style.setProperty(k,cs.getPropertyValue(k))});
  if(cs.width&&cs.display!=='none'&&sel.offsetWidth)b.style.minWidth='min('+sel.offsetWidth+'px,100%)';
  b.setAttribute('aria-haspopup','listbox');b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',id);
  var lab=sel.getAttribute('aria-label')||(sel.labels&&sel.labels[0]&&sel.labels[0].textContent.trim())||'';if(lab)b.setAttribute('aria-label',lab);
  var txt=document.createElement('span');b.appendChild(txt);
  sel.classList.add('sl-dd-native');sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');
  var list=document.createElement('ul');list.className='sl-dd-list';list.id=id;list.setAttribute('role','listbox');list.hidden=true;
  w.appendChild(b);w.appendChild(list);
  var act=-1;
  function label(){var o=sel.options[sel.selectedIndex];txt.textContent=o?o.text:''}
  function build(){list.innerHTML='';[].forEach.call(sel.options,function(o,i){var li=document.createElement('li');li.setAttribute('role','option');li.textContent=o.text;li.dataset.i=i;li.id=id+'-'+i;
    if(i===sel.selectedIndex)li.setAttribute('aria-selected','true');if(o.disabled)li.setAttribute('aria-disabled','true');list.appendChild(li)})}
  function hi(i){var ls=list.children;if(act>=0&&ls[act])ls[act].classList.remove('act');act=Math.max(0,Math.min(ls.length-1,i));if(ls[act]){ls[act].classList.add('act');b.setAttribute('aria-activedescendant',ls[act].id);var r=ls[act];if(r.offsetTop<list.scrollTop)list.scrollTop=r.offsetTop;else if(r.offsetTop+r.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=r.offsetTop+r.offsetHeight-list.clientHeight}}
  function open(){if(sel.disabled)return;build();list.hidden=false;b.setAttribute('aria-expanded','true');
    var r=w.getBoundingClientRect();w.classList.toggle('sl-dd-up',r.bottom+Math.min(340,list.scrollHeight)+12>innerHeight&&r.top>innerHeight/2);w.classList.toggle('sl-dd-right',r.left+list.offsetWidth>innerWidth-12);
    hi(sel.selectedIndex>=0?sel.selectedIndex:0)}
  function close(){if(list.hidden)return;list.hidden=true;b.setAttribute('aria-expanded','false');b.removeAttribute('aria-activedescendant')}
  function pick(i){var o=sel.options[i];if(!o||o.disabled)return;if(sel.selectedIndex!==i){sel.selectedIndex=i;sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}))}label();close();b.focus()}
  b.addEventListener('click',function(e){e.stopPropagation();list.hidden?open():close()});
  list.addEventListener('mousedown',function(e){e.preventDefault()});
  list.addEventListener('click',function(e){var li=e.target.closest('li');if(li)pick(+li.dataset.i)});
  list.addEventListener('mousemove',function(e){var li=e.target.closest('li');if(li&&+li.dataset.i!==act)hi(+li.dataset.i)});
  b.addEventListener('keydown',function(e){var k=e.key;
    if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();if(list.hidden)open();else hi(act+(k==='ArrowDown'?1:-1))}
    else if(k==='Home'&&!list.hidden){e.preventDefault();hi(0)}else if(k==='End'&&!list.hidden){e.preventDefault();hi(list.children.length-1)}
    else if((k==='Enter'||k===' ')&&!list.hidden){e.preventDefault();pick(act)}
    else if(k==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();close()}
    else if(k==='Tab')close()});
  document.addEventListener('click',function(e){if(!w.contains(e.target))close()});
  sel.addEventListener('change',label);
  // code that sets .value or .selectedIndex straight on the select: keep the button's text right
  ['value','selectedIndex'].forEach(function(p){var d=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,p);if(d&&d.set)Object.defineProperty(sel,p,{configurable:true,get:function(){return d.get.call(this)},set:function(v){d.set.call(this,v);label()}})});
  new MutationObserver(label).observe(sel,{childList:true,subtree:true,attributes:true,attributeFilter:['selected']});
  label();
}
function scan(root){[].forEach.call((root||document).querySelectorAll('select'),enhance)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){scan()});else scan();
if(window.MutationObserver)new MutationObserver(function(ms){ms.forEach(function(m){[].forEach.call(m.addedNodes,function(nd){if(nd.nodeType!==1)return;if(nd.tagName==='SELECT')enhance(nd);else if(nd.querySelector&&nd.querySelector('select'))scan(nd)})})}).observe(document.documentElement,{childList:true,subtree:true});
})();
// v5.57: a text box with suggestions (<input list="...">) shows them in a SnakeList panel - the green one the
// Language button opens - not the browser's plain white list. The <datalist> stays as the list of options.
(function(){
if(!document.querySelector||window.__slSug)return;window.__slSug=1;
var st=document.createElement('style');st.textContent=
'.sl-sug-host{position:relative}'+
'.sl-sug{position:absolute;z-index:3000;left:0;top:calc(100% + 6px);min-width:100%;width:max-content;max-width:min(360px,calc(100vw - 24px));max-height:min(320px,55vh);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;margin:0;padding:6px;list-style:none;box-sizing:border-box;'+
'background:linear-gradient(160deg,#256846,#22623f);border:1px solid #37855f;border-radius:14px;box-shadow:0 14px 34px rgba(0,0,0,.3);color:#eef6ee;font:500 14.5px/1.35 Inter,system-ui,sans-serif;text-align:left;scrollbar-width:thin}'+
'.sl-sug[hidden]{display:none}.sl-sug-up>.sl-sug{top:auto;bottom:calc(100% + 6px)}'+
'.sl-sug li{display:block;margin:0;padding:9px 11px;border-radius:8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#eef6ee}'+
'.sl-sug li b{font-weight:700;color:#fff}.sl-sug li:hover,.sl-sug li.act{background:#2c7a57}'+
'@media (pointer:coarse){.sl-sug li{padding:11px 12px;font-size:16px}}';
document.head.appendChild(st);
function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function fold(t){return String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'')}
var n=0;
function enhance(inp){
  var lid=inp.getAttribute('list');if(!lid||inp.dataset.slSug)return;
  inp.dataset.slSug=lid;inp.removeAttribute('list');inp.setAttribute('autocomplete','off');
  var id='sl-sug-'+(++n),host=inp.parentNode;host.classList.add('sl-sug-host');
  var ul=document.createElement('ul');ul.className='sl-sug';ul.id=id;ul.setAttribute('role','listbox');ul.hidden=true;host.appendChild(ul);
  inp.setAttribute('role','combobox');inp.setAttribute('aria-autocomplete','list');inp.setAttribute('aria-expanded','false');inp.setAttribute('aria-controls',id);
  var items=[],act=-1;
  function opts(){var dl=document.getElementById(lid);return dl?[].map.call(dl.getElementsByTagName('option'),function(o){return o.value}).filter(Boolean):[]}
  function show(on){ul.hidden=!on;inp.setAttribute('aria-expanded',on?'true':'false');if(!on){act=-1;inp.removeAttribute('aria-activedescendant');return}
    var r=inp.getBoundingClientRect();host.classList.toggle('sl-sug-up',r.bottom+Math.min(320,ul.scrollHeight)+12>innerHeight&&r.top>innerHeight/2)}
  function render(){
    var q=fold(inp.value.trim()),all=opts(),a=[],b=[];
    for(var i=0;i<all.length&&a.length<300;i++){var f=fold(all[i]);if(!q||f.indexOf(q)===0)a.push(all[i]);else if(f.indexOf(q)>0&&b.length<100)b.push(all[i])}
    items=a.concat(b).slice(0,300);
    if(items.length===1&&fold(items[0])===q)items=[]; // exactly what's typed: nothing left to suggest
    ul.innerHTML=items.map(function(v,i){var f=fold(v),k=q?f.indexOf(q):-1;
      return '<li role="option" id="'+id+'-'+i+'" data-i="'+i+'">'+(k>=0&&v.length===f.length?esc(v.slice(0,k))+'<b>'+esc(v.slice(k,k+q.length))+'</b>'+esc(v.slice(k+q.length)):esc(v))+'</li>'}).join('');
    ul.scrollTop=0;act=-1;show(items.length>0&&document.activeElement===inp)}
  function hi(i){var ls=ul.children;if(ls[act])ls[act].classList.remove('act');act=i;if(ls[act]){ls[act].classList.add('act');inp.setAttribute('aria-activedescendant',ls[act].id);
    var r=ls[act];if(r.offsetTop<ul.scrollTop)ul.scrollTop=r.offsetTop-6;else if(r.offsetTop+r.offsetHeight>ul.scrollTop+ul.clientHeight)ul.scrollTop=r.offsetTop+r.offsetHeight-ul.clientHeight+6}}
  function pick(i){var v=items[i];if(v==null)return;inp.value=v;show(false);inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}))}
  inp.addEventListener('input',function(e){if(e.isTrusted)render()});
  inp.addEventListener('focus',render);
  inp.addEventListener('click',function(){if(ul.hidden)render()});
  inp.addEventListener('blur',function(){setTimeout(function(){if(document.activeElement!==inp)show(false)},150)});
  inp.addEventListener('keydown',function(e){var k=e.key;if(e.isComposing)return;
    if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();if(ul.hidden)render();if(items.length)hi(act<0?(k==='ArrowDown'?0:items.length-1):(act+(k==='ArrowDown'?1:-1)+items.length)%items.length)}
    else if(k==='Enter'&&!ul.hidden&&act>=0){e.preventDefault();e.stopPropagation();pick(act)}
    else if(k==='Enter')show(false);
    else if(k==='Escape'&&!ul.hidden){e.preventDefault();e.stopPropagation();show(false)}
    else if(k==='Tab')show(false)});
  ul.addEventListener('mousedown',function(e){e.preventDefault()});
  ul.addEventListener('click',function(e){var li=e.target.closest('li');if(li)pick(+li.dataset.i)});
  ul.addEventListener('mousemove',function(e){var li=e.target.closest('li');if(li&&+li.dataset.i!==act)hi(+li.dataset.i)});
  // options that arrive later (a list loaded the first time the box is used): shown as soon as they're there
  var dl=document.getElementById(lid);if(dl&&window.MutationObserver)new MutationObserver(function(){if(document.activeElement===inp)render()}).observe(dl,{childList:true});
}
function scan(root){var ins=(root||document).getElementsByTagName('input');for(var i=0;i<ins.length;i++)if(ins[i].hasAttribute('list'))enhance(ins[i])}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){scan()});else scan();
if(window.MutationObserver)new MutationObserver(function(ms){for(var j=0;j<ms.length;j++){var a=ms[j].addedNodes;for(var i=0;i<a.length;i++){var nd=a[i];if(nd.nodeType!==1)continue;if(nd.tagName==='INPUT'){if(nd.hasAttribute('list'))enhance(nd)}else if(nd.getElementsByTagName&&nd.firstElementChild)scan(nd)}}}).observe(document.documentElement,{childList:true,subtree:true});
})();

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
