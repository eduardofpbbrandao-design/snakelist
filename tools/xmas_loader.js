/* Christmas decorations switch (built into the site by build-site.py and build_species.py - edit it here).
   ?christmas (or ?theme=christmas) turns the PREVIEW on for this tab, ?christmas=off turns the decorations off for
   this tab (the preview, and the live event's decorations too); a build can turn it on for good with
   window.SL_XMAS_FORCE = true before this runs.
   LIVE (events/config.js xmasPublic "auto"): the builds put the xmas2026 event's [start, end] (ms) in place of
   __XMLIVE__ (tools/xmas_live.py; null = preview switch only). Inside that window the decorations load for everyone,
   by themselves - nothing has to be deployed at midnight. This early in the page there is no server time yet, so it
   is judged by this device's clock corrected by the last server-time check (localStorage sl-ev-skew, kept by
   events/core.js); once events/core.js has the server's time it puts things right: it loads the decorations if they
   should be on (window.SL_XMAS_LIVE below - e.g. at midnight with the page open, or a device clock that is behind),
   and if they came too early (a device clock set ahead) it vetoes them (sessionStorage sl-xmas-veto) and reloads
   once, so nothing shows before the start.
   Only while on does the page load christmas/xmas.css and christmas/xmas.js; without it nothing else is fetched or
   changed. In a page's own inline script (the app) they are written in as ordinary blocking tags, so the Christmas
   logo and hats are in place before the opening's first frame; from sp.js / country.js / sl-fx.js (deferred), or
   later on, they are added the usual way. XM.live = true when it is the real event (no "preview" label). */
(function(){var on=!!window.SL_XMAS_FORCE,K="sl-xmas-preview",L=location,XL=__XMLIVE__,S=null,LS=null,off=false;try{S=window.sessionStorage;LS=window.localStorage;var m=/[?&](?:christmas(?:=([^&#]*))?|theme=christmas)(?=[&#]|$)/.exec(L.search);
if(m){if(m[1]==="off"||m[1]==="0")S.setItem(K,"0");else S.setItem(K,"1");var u=new URL(L.href);u.searchParams.delete("christmas");if(u.searchParams.get("theme")==="christmas")u.searchParams.delete("theme");history.replaceState(history.state,"",u.pathname+u.search+u.hash)}
off=S.getItem(K)==="0";on=on||S.getItem(K)==="1"}catch(e){}
function inWin(t){return!!XL&&t>=XL[0]&&t<XL[1]}
function guess(){try{var k=+(LS&&LS.getItem("sl-ev-skew"))||0,t=Date.now()+k,v=+(S&&S.getItem("sl-xmas-veto"))||0;return inWin(t)&&!(v&&t<v)}catch(e){return false}}
var d=document,h=d.documentElement,root=__ROOT__,kind=__KIND__;
function load(live,early){if(window.XM)return;window.XM={root:root+"christmas/",kind:kind,forced:!!window.SL_XMAS_FORCE,live:!!live,auto:!!live&&!on};h.classList.add("xm",kind);
var p=d.head||h,c=root+"christmas/xmas.css",j=root+"christmas/xmas.js",cs=d.currentScript;
if(early&&d.readyState==="loading"&&cs&&!cs.src){d.write('<link rel="stylesheet" href="'+c+'"><script src="'+j+'"><\/script>');return}
var l=d.createElement("link");l.rel="stylesheet";l.href=c;p.appendChild(l);var s=d.createElement("script");s.src=j;p.appendChild(s)}
// for events/core.js: t = the server's time; true when the decorations are (now) on for this page
window.SL_XMAS_LIVE=function(t){if(window.XM)return true;if(off||!inWin(t))return false;try{load(true,false)}catch(e){}return!!window.XM};
window.SL_XMAS_WINDOW=XL;window.SL_XMAS_OFF=off;
try{var g=!off&&guess();if(on||g)load(g,true)}catch(e){}})();
