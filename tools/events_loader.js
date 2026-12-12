/* Events switch (built into the site by build-site.py and into the claude.ai testing copy by
   tools/build_artifact.py - edit it here).
     https://snakelist.com/?preview=events       turns the events preview on in this browser (remembered)
     https://snakelist.com/?preview=events-off   turns it off again (?preview=off too)
   In the testing copy the Previews panel's "Events" switch does the same (window.SL_PREVIEW_ON). On the website the
   switch is one of tools/previews.js's previews (it follows the signed-in account; Settings > Previews switches it).
   window.SL_EV_PREVIEW_LOAD() loads the preview later in the page (it arrived with the account) - false if the public
   countdown is already running (then the page needs one reload).
   PREVIEW ON ("events", or "newyear" - the New Year 2026-27 preview, events/newyear.js, which needs the same modules):
   the page loads events/events.css and every events/*.js module (countdown, Advent Calendar, seasonal
   achievements, subscription page, cursor customization) straight away, as before.
   PREVIEW OFF (every normal visitor): only the PUBLIC countdown - fetched straight away as the page starts, so the
   countdown box is simply there when SnakeList opens (Eduardo, 30 Nov 2026: it used to wait for the opening to
   finish, about 20 seconds). It first fetches events/config.js; only if publicCountdown is true and one of its publicEvents is in its
   countdown window (or config.js countdownAlways is true - v7.03, always a countdown) does it add events.css, core.js, art.js and countdown.js (SL_EV.pub = true). Nothing else from
   events/ (and nothing from christmas/) is ever fetched for a normal visitor - except, with config.js festivalsPublic (not
   false), from 7 days before one of the 2027 small festivals (config.js events with festival:) to a day after it: then
   events/festival-dates.js and events/festivals.js come too (its slim banner, the panels and the events calendar).
   PREVIEW "festivals" (tools/previews.js): every module, including festivals.js, with its PREVIEW buttons.
   COUNTDOWN FINALE PREVIEW (for Eduardo): ?countdown-finale-preview=1 or #cd-finale-preview sets window.__slCdFinPv;
   the countdown then loads without waiting for the opening photo to be scrolled past, and events/core.js pretends
   (for the countdown's display only) that the start is 70 seconds away. Nobody without the switch is affected. */
(function(){try{var K="sl-art-preview-events",L=location,S=window.localStorage,m=/[?&]preview=([^&#]*)/.exec(L.search),on;
if(/[?&]countdown-finale-preview=1(&|$)|cd-finale-preview/.test(L.search+L.hash))window.__slCdFinPv=1;
if(m){var v=decodeURIComponent(m[1]);if(v==="events")S.setItem(K,"1");else if(v==="events-off"||v==="off"||v==="none")S.setItem(K,"0");var u=new URL(L.href);u.searchParams.delete("preview");history.replaceState(history.state,"",u.pathname+u.search+u.hash)}
on=window.SL_PREVIEW_ON?(window.SL_PREVIEW_ON("events")||window.SL_PREVIEW_ON("newyear")||window.SL_PREVIEW_ON("festivals")):(S.getItem(K)==="1"||S.getItem("sl-art-preview-newyear")==="1"||S.getItem("sl-art-preview-festivals")==="1");
if(window.SL_EV)return;var d=document,h=d.documentElement,root=__ROOT__+"events/",q="?v="+__EVV__,p=d.head||h;
function css(){var l=d.createElement("link");l.rel="stylesheet";l.href=root+"events.css"+q;p.appendChild(l)}
function js(n,f){var s=d.createElement("script");s.src=root+n+".js"+q;s.async=false;if(f)s.onload=f;p.appendChild(s)}
function full(){window.SL_EV={on:true,root:root};h.classList.add("sl-ev-on");css();
["config","advent-logic","core","art","countdown","advent","achievements","subscribe","cursor","newyear","festival-dates","festivals"].forEach(function(n){js(n)})}
window.SL_EV_PREVIEW_LOAD=function(){if(window.SL_EV)return!!window.SL_EV.on;full();return true};
if(on){full();return}
// someone who took part in the Christmas event (progress kept in this browser): its modules keep loading after it ends -
// and (v6.65) a SnakeList Plus account on this device (sl-plus-known, written by the app's SL_PLUS), so Plus members keep
// the cursor menu and can revisit the archived event (which only shows what was earned; nothing expired can be claimed)
function had(){try{for(var i=0;i<S.length;i++)if(/^sl-ev-(advent|ach|cur)|^sl-plus-known$/.test(S.key(i)))return true}catch(e){}return false}
var ran=0;function start(){if(ran)return;ran=1;
(function(){if(window.SL_EV)return;js("config",function(){var C=window.SL_EVENTS_CONFIG,t=Date.now(),M=2*864e5,x;
try{t+=+S.getItem("sl-ev-skew")||0}catch(e){}
if(!C||!C.publicCountdown||window.SL_EV)return;
x=C.xmasPublic&&(C.events||[]).filter(function(e){return e.id==="xmas2026"})[0];
var fw=C.festivalsPublic!==false&&(C.events||[]).some(function(e){return e.festival&&t>=Date.parse(e.start)-7*864e5&&t<Date.parse(e.end)+M/2});
if(!C.countdownAlways&&!(C.events||[]).some(function(e){return(C.publicEvents||[]).indexOf(e.id)>=0&&t>=Date.parse(e.countdownFrom||e.start)-M&&t<Date.parse(e.end)+M})&&!(x&&t>=Date.parse(x.start)-M&&had())&&!fw)return;
window.SL_EV={on:false,pub:true,root:root,js:js};h.classList.add("sl-ev-pub");css();["core","art","countdown"].concat(fw?["festival-dates","festivals"]:[]).forEach(function(n){js(n)})})})()}
start()}catch(e){}})();
