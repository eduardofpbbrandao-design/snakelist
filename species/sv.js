// SnakeList species pages (v6.98): the contents list marks the card you are reading; on a phone it is a jump menu.
// "Open the 3D model" presses the page's own 3D button; Sightings says whether this snake is on your lists (read from this
// device's SnakeList data, never changed here - your sightings are private).
(function(){var toc=document.querySelector('.sv-toc');if(!toc)return;
var btn=toc.querySelector('.sv-tocbtn'),now=toc.querySelector('.sv-tocnow'),links=[].slice.call(toc.querySelectorAll('.sv-toclist a'));
var secs=links.map(function(a){return document.getElementById(a.getAttribute('href').slice(1))});
function close(){toc.classList.remove('is-open');if(btn)btn.setAttribute('aria-expanded','false')}
if(btn)btn.addEventListener('click',function(e){e.stopPropagation();var o=!toc.classList.contains('is-open');toc.classList.toggle('is-open',o);btn.setAttribute('aria-expanded',String(o))});
links.forEach(function(a){a.addEventListener('click',close)});
document.addEventListener('click',function(e){if(!toc.contains(e.target))close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&toc.classList.contains('is-open')){close();if(btn)btn.focus()}});
var cur=-2,tick=0;
function mark(){tick=0;var y=Math.min(140,innerHeight*.3),c=-1;
for(var i=0;i<secs.length;i++){if(secs[i]&&secs[i].getBoundingClientRect().top<=y)c=i}
if(innerHeight+scrollY>=document.documentElement.scrollHeight-4&&secs.length)c=secs.length-1;
if(c===cur)return;cur=c;
links.forEach(function(a,k){if(k===c)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')});
if(now)now.textContent=c>=0?links[c].textContent:'';
var a=links[c];if(a&&toc.scrollHeight>toc.clientHeight+4&&getComputedStyle(toc).overflowY!=='visible'){var r=a.getBoundingClientRect(),t=toc.getBoundingClientRect();if(r.top<t.top+30||r.bottom>t.bottom-10)toc.scrollTop+=r.top-t.top-60}}
addEventListener('scroll',function(){if(!tick)tick=requestAnimationFrame(mark)},{passive:true});addEventListener('resize',mark);mark();
var o3=document.querySelector('.sv-open3d');if(o3)o3.addEventListener('click',function(){var b=document.querySelector('.sp-realbtn');if(b)b.click()});
var y=document.querySelector('.sv-yours'),st=null;if(y){try{st=JSON.parse(localStorage.getItem('sl-web-state')||'null')}catch(e){}
if(st){var id=y.getAttribute('data-sp'),p=y.querySelector('.sv-ystate'),t=(st.done||[]).indexOf(id)>=0?'You have marked it Seen. ':(st.wish||[]).indexOf(id)>=0?'It is on your Want to see list. ':'';
if(p&&t){var b=document.createElement('b');b.textContent=t;p.insertBefore(b,p.firstChild)}}}
})();

(function(){var L=document.querySelector('.sx-toc .sv-toclist');if(!L||!window.MutationObserver)return;
var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
new MutationObserver(function(){var a=L.querySelector('a[aria-current]');if(!a||L.scrollWidth<=L.clientWidth+2)return;
var r=a.getBoundingClientRect(),t=L.getBoundingClientRect();if(r.left<t.left+12||r.right>t.right-12){var x=L.scrollLeft+r.left-t.left-(t.width-r.width)/2;try{L.scrollTo({left:x,behavior:rm?'auto':'smooth'})}catch(e){L.scrollLeft=x}}})
.observe(L,{subtree:true,attributes:true,attributeFilter:['aria-current']})})();
