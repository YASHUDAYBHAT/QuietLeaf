const quietLeafConfig = globalThis.qlSettings??=chrome.runtime.sendMessage('config').catch(()=>null);
(async()=>{
const send=m=>chrome.runtime.sendMessage(m).catch(()=>null);
let c=await quietLeafConfig;
if(!c)return;
const record=(key,seconds=0)=>send({type:'record',key,seconds});
const yt=location.hostname==='www.youtube.com';
const style=document.createElement('style');
(document.head||document.documentElement).append(style);
const css={
 shorts:'ytd-reel-shelf-renderer,ytd-rich-shelf-renderer[is-shorts],ytd-rich-item-renderer:has(a[href^="/shorts/"]),ytd-guide-entry-renderer:has(a[href^="/shorts"]),ytd-mini-guide-entry-renderer:has(a[href^="/shorts"]),ytd-video-renderer:has(a[href^="/shorts/"])',
 comments:'ytd-comments#comments,ytd-comment-thread-renderer',
 related:'ytd-watch-next-secondary-results-renderer,#related.ytd-watch-flexy,.ytp-endscreen-content',
 extras:'ytd-merch-shelf-renderer,ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-shopping"],.ytp-ce-element'
};
let fallback=false;
function restoreLayout(){
 if(fallback||c.level!=='fortress')return;
 fallback=true;document.documentElement.dataset.qlLayout='restored';apply();
}
function checkLayout(){
 if(fallback||c.level!=='fortress'||!document.body)return;
 const root=document.querySelector('main, [role=main]');
 if(root&&root.getBoundingClientRect().height===0&&root.textContent.length>500&&document.body.offsetHeight<80)restoreLayout();
}
document.addEventListener('DOMContentLoaded',()=>setTimeout(checkLayout,900),{once:true});
document.addEventListener('ql-safe',restoreLayout,true);
function apply(){
 document.dispatchEvent(new CustomEvent('ql-options',{detail:JSON.stringify({fortress:c.level==='fortress',popups:c.popups,quiet:!!(c.quiet||c.family),notifications:c.notifications})}));
 const rules=['.adbox.banner_ads.adsbox,.textads,.ad-banner,.native-ad,.ad-slot,.sponsored-ad,[data-ad-slot],.outbrain-widget,.taboola-widget,ins.adsbygoogle,iframe[id^="google_ads_iframe"],div[id^="div-gpt-ad-"]'];
 if(/^(www\.)?google\.(com|co\.in|co\.uk|de|fr|ca|com\.au|co\.jp)$/.test(location.hostname)&&location.pathname==='/search')rules.push('#tads','#tadsb','#bottomads','[data-text-ad]','[data-pla-slot]');
 if(!fallback&&c.placements!==false&&/(^|[.])hotstar[.]com$/.test(location.hostname))rules.push('[data-testid="bbtype-video"]:has([data-testid="ad-details"] [data-testid="brand-in-details"])');
 if(c.level==='fortress'&&!fallback){
   rules.push('article[data-promoted="true"]','[data-testid="sponsored-card"]','[data-ad-container="true"]','.sponsored-content[data-sponsored="true"]','[data-native-ad-id]','[data-advertiser-id][data-ad-id]');
   if(/(^|\.)amazon\.(in|com|co\.uk)$/.test(location.hostname))rules.push('[data-component-type="sp-sponsored-result"]');
   if(/(^|\.)reddit\.com$/.test(location.hostname))rules.push('shreddit-ad-post','promotedlink-tracker');
   if(/(^|\.)linkedin\.com$/.test(location.hostname))rules.push('[data-urn^="urn:li:sponsoredContent:"]');
   rules.push(...(c.siteCSS||[]),'[data-ad-unit]','[data-ad-client^="ca-pub-"]','[data-advertisement-id]','[data-testid="ad-slot"]','[data-testid="promotedIndicator"]','article:has(> [data-sponsored="true"])','.OUTBRAIN[data-widget-id]','[id^="taboola-below-article"]','[aria-label="Advertisement" i]:not(video):not(button)');
 }
 if(c.news)rules.push('.newsletter-popup,.newsletter-modal,[data-newsletter-popup]');
 if(c.social!==false)rules.push('.fb-like,.twitter-share-button,.addthis_toolbox,.sharethis-inline-share-buttons');
 if(c.quiet){
   if(yt)for(const key in css)if(c[key])rules.push(css[key]);
   for(const selector of c.selectors)if(typeof selector==='string'&&!/[{}]/.test(selector)&&CSS.supports('selector('+selector+')'))rules.push(selector);
 }
 style.textContent=rules.map(s=>s+'{display:none!important}').join('\n');
}
apply();
let guardAfter=0;
document.addEventListener('ql-guard',e=>{
 if(performance.now()<guardAfter||!['notice','popup'].includes(e.detail))return;
 guardAfter=performance.now()+750;
 record(e.detail);
});
let id='',segments=[],seen=new Set(),generation=0;
globalThis.qlApply=next=>{
   const previous={...c};
   if(!next||next.sponsor!==c.sponsor||next.passive!==c.passive){segments=[];id='';generation++}
   for(const k of Object.keys(c))delete c[k];
   Object.assign(c,next||{disabled:true,passive:true,clean:false,scam:false,placements:false});
   apply();
   if(!next)style.textContent='';
   globalThis.qlIndia?.();globalThis.qlCinema?.(previous);
   globalThis.qlPlacements?.();
   globalThis.qlYoutubeStyle?.();
   if(yt&&next)updateVideo();
   govern()
};
const clicked=new WeakSet();
const destinations=new Set();
window.navigation?.addEventListener('navigate',e=>{
 if(c.redirects&&e.cancelable&&!e.userInitiated&&destinations.has(e.destination.url)){
   e.preventDefault();destinations.delete(e.destination.url);
 }
});
function scan(){

 if(c.redirects)for(const meta of document.querySelectorAll('meta[http-equiv="refresh" i]')){
   const dest=meta.content.match(/^\s*\d+(?:\.\d+)?\s*;\s*url\s*=\s*['"]?([^'"]+)/i);
   if(dest)try{if(new URL(dest[1],location.href).origin!==location.origin){destinations.add(new URL(dest[1],location.href).href);meta.remove();record('redirect')}}catch{}
 }
 if(c.cookies){
   const el=document.querySelector('#onetrust-reject-all-handler,#CybotCookiebotDialogBodyButtonDecline,#didomi-notice-disagree-button,.cky-btn-reject,.cmplz-deny,.qc-cmp2-summary-buttons button[mode="secondary"]');
   if(el&&!clicked.has(el)&&el.getClientRects().length&&/^(reject all( cookies)?|decline( all)?|reject|deny( all)?|refuse all|only necessary( cookies)?|necessary only|alle ablehnen|tout refuser|rechazar todo|सभी अस्वीकार करें|सभी अस्वीकारें)$/i.test(el.innerText.trim())){
     clicked.add(el);el.click();record('cookies');
   }
 }
}
let task;
const obs=new MutationObserver(records=>{
 if((!c.cookies&&!c.redirects)||document.hidden||task)return;
 if(!records.some(r=>r.addedNodes.length&&r.addedNodes[0].nodeType===1&&(!yt||!r.target.closest?.('#movie_player'))))return;
 task=setTimeout(()=>{task=null;if(!document.hidden){scan();checkLayout()}},c.eco?5000:yt?2500:800);
});
function govern(){
 obs.disconnect();clearTimeout(task);task=null;
 if(c.disabled||document.hidden)return;
 obs.observe(document.documentElement,{subtree:true,childList:true});scan();checkLayout()
}
document.addEventListener('visibilitychange',govern);govern();
if(!yt||c.passive)return;
async function lookup(video,token,attempt=0){
 if(token!==generation||!c.sponsor||video!==id||new URL(location.href).searchParams.get('v')!==video)return;
 const result=await send({type:'sponsor',id:video});
 if(token!==generation||!c.sponsor||video!==id)return;
 if(!Array.isArray(result)){
   if(!attempt)setTimeout(()=>lookup(video,token,1),3000);
   return;
 }
 segments=result.filter(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&a[0]>=0&&a[1]>a[0]&&a[1]-a[0]<900).sort((a,b)=>a[0]-b[0]);
 updateVideo();
}
document.addEventListener('yt-navigate-finish',updateVideo);
function updateVideo(){
 if(c.passive||document.documentElement.dataset.qlPlayback==='compatibility'||(!c.sponsor&&!(c.quiet&&c.autoplay)))return;
 const player=document.getElementById('movie_player'),v=player?.querySelector('video.html5-main-video');
 if(!v)return;
 const current=location.pathname==='/watch'?new URL(location.href).searchParams.get('v'):null;
 if(current!==id){
   id=current;segments=[];seen.clear();generation++;
   if(c.sponsor&&current)lookup(current,generation);
 }
 if(c.quiet&&c.autoplay&&!new URL(location.href).searchParams.has('list')){
   const cancel=player.querySelector('.ytp-autonav-endscreen-upnext-cancel-button');
   if(cancel && (v.ended||cancel.getClientRects().length) && !player.matches('.ad-showing,.ad-interrupting') && !clicked.has(cancel)){
     clicked.add(cancel);cancel.click()
   }
 }
 if(player.matches('.ad-showing,.ad-interrupting'))return;
 if(document.documentElement.dataset.qlPlayback==='compatibility'||player.classList.contains('ad-interrupting')||v.readyState<2||!c.sponsor||v.paused||v.seeking||!Number.isFinite(v.duration)||!current)return;
 for(const part of segments){
   if(!Array.isArray(part))continue;
   const [a,b]=part;
   if(Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b<=v.duration&&b-a<900&&v.currentTime>=a&&v.currentTime<b-0.4&&!seen.has(a)){
     const diff=b-v.currentTime;
     try{v.currentTime=b}catch{break}
     seen.add(a);
     const token=generation;
     const done=()=>{if(token===generation&&!player.matches('.ad-showing,.ad-interrupting')&&Math.abs(v.currentTime-b)<1)record('sponsor',diff)};
     v.addEventListener('seeked',done,{once:true});
     setTimeout(()=>v.removeEventListener('seeked',done),10000);break;
   }
 }
}
updateVideo();
for(const event of ['playing','timeupdate','ended','loadedmetadata'])document.addEventListener(event,e=>{
 if(e.target.matches?.('#movie_player video.html5-main-video'))updateVideo()
},true);
})();

let recentPopupBlock=0;
document.addEventListener('ql-guard',e=>{
 if(e.detail==='popup')recentPopupBlock=Date.now()
});
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(message!=='compatibilityStatus'||sender.id!==chrome.runtime.id)return;
 respond({layout:document.documentElement.dataset.qlLayout==='restored',popup:Date.now()-recentPopupBlock<120000,video:document.documentElement.dataset.qlPlayback==='compatibility'})
});
