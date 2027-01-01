// Isolated world. No player API calls, play/pause commands or page reloads.
function playbackGuard(prefs){
 let progress,tracked,recovered=false,stable;
 function clearStable(){stable=null}
 document.addEventListener('timeupdate',e=>{
   const v=e.target;
   if(!safe||prefs.disabled||prefs.passive||!v.matches?.('#movie_player video.html5-main-video'))return;
   const p=player();
   if(!p||document.hidden||v.error||v.paused||v.seeking||v.readyState<3||p.matches('.ad-interrupting,.ad-showing,.ytp-remote')||p.querySelector('.ytp-error')?.getClientRects().length)return clearStable();
   if(!stable||performance.now()-stable.tick>1800||stable.video!==v||stable.src!==v.currentSrc||v.currentTime<stable.at){
    stable={tick:performance.now(),video:v,src:v.currentSrc,at:v.currentTime,wall:performance.now()};return
   }
   stable.tick=performance.now();
   if(v.currentTime-stable.at<8||performance.now()-stable.wall<8000)return;
   safe=false;recovered=true;content=null;clearStable();
   delete document.documentElement.dataset.qlPlayback;
   delete document.documentElement.dataset.qlReason;
 },true);
 let route,content,timer,safe=false,opening,closed;
 // A transient ad report can corroborate a visible player badge, never authorize a seek alone.
 let lastAd=-Infinity,epoch=0;
 const recent=()=>performance.now()-lastAd<3500;
 if(typeof PerformanceObserver==='function'){
  const observer=new PerformanceObserver(batch=>{
   if(safe||prefs.disabled||prefs.passive||document.hidden||playlist)return;
   for(const entry of batch.getEntries()){
    if(entry.startTime<epoch||!entry.name.includes('el=adunit'))continue;
    try{
     const u=new URL(entry.name);
     if(u.origin===location.origin&&/^\/api\/stats\/(playback|watchtime|atr)$/.test(u.pathname)&&u.searchParams.get('el')==='adunit'){
      lastAd=entry.startTime;break
     }
    }catch{}
   }
  });
  const begin=()=>observer.observe({type:'resource',buffered:true});
  begin();
  window.addEventListener('pagehide',()=>observer.disconnect());
  window.addEventListener('pageshow',e=>{if(e.persisted)begin()});
 }
 // Match the current watch page before trusting its duration. Never infer an ad from length alone.
 function openingClip(p,v){
   if(!prefs.openingAds||closed||v.currentTime>5||v.readyState<3||v.paused||v.seeking||
      v.mediaKeys||v.srcObject||v.ended||v.error||location.pathname!=='/watch'||(!p.matches('.ad-showing.ad-interrupting')&&!recent())||
      !v.currentSrc||v.duration>60||v.duration<3||!Number.isFinite(v.duration))return;
   const id=new URL(location.href).searchParams.get('v');
   if(!/^[A-Za-z0-9_-]{11}$/.test(id||''))return;
   const wrapper=p.closest('ytd-watch-flexy');
   if(wrapper&&wrapper.getAttribute('video-id')!==id)return;
   const item=document.querySelector('meta[itemprop="videoId"]');
   if(item?.content!==id)return;
   const length=document.querySelector('meta[itemprop="duration"]')?.content;
   const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(length||'');
   if(!m)return;
   const len=(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0);
   if(len<90||len<2*v.duration+30)return;
   const badge=Array.from(p.querySelectorAll('.ytp-ad-duration-remaining,.ytp-ad-preview-text,.ytp-ad-simple-ad-badge')).find(el=>el.getClientRects().length&&el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
   if(!badge)return;
   const countdown=badge.textContent.match(/(\d{1,2}):(\d{2})/);
   if(countdown&&Math.abs(Number(countdown[1])*60+Number(countdown[2])-(v.duration-v.currentTime))>2)return;
   if(p.querySelector('.ytp-ad-skip-button-container,.ytp-skip-ad-button,.ytp-ad-skip-button')?.getClientRects().length)return;
   if(!opening){
    if(v.currentTime>2)return;
    opening={len,clip:v.currentSrc,video:v};
   }
   if(opening.clip===v.currentSrc&&opening.video===v&&len===opening.len)return opening;
 }
 const player=()=>document.getElementById('movie_player');
 let previous,key,playlist;
 function videoKey(){
   if(previous!==location.href){previous=location.href;const params=new URL(previous).searchParams;playlist=params.has('list');key=location.pathname+'?v='+params.get('v')}
   return key;
 }
 function reset(){
   clearInterval(progress);tracked=null;delete document.documentElement?.dataset.qlReason;
   delete document.documentElement?.dataset.qlPlayback;clearTimeout(timer);epoch=route===undefined?0:performance.now();route=videoKey();lastAd=-Infinity;opening=null;closed=false;content=null;safe=false;recovered=false;clearStable();
 }
 function recover(reason="player error"){
   clearTimeout(timer);
   if(safe)return;
   safe=true;clearStable();clearTimeout(timer);clearInterval(progress);
   document.documentElement.dataset.qlReason=reason;
   document.documentElement.dataset.qlPlayback='compatibility';
   player()?.dispatchEvent(new Event('ql-safe'));
 }
 document.addEventListener('yt-navigate-start',()=>clearTimeout(timer));
 document.addEventListener('yt-player-updated',()=>{
   if(player()?.querySelector('.ytp-error')?.getClientRects().length)recover()
 });
 window.addEventListener('pagehide',()=>{clearInterval(progress);clearTimeout(timer)});
 document.addEventListener('yt-navigate-finish',()=>{if(route!==videoKey())reset()});
 for(const name of ['playing','waiting','error','seeking',...(prefs.gentle?[]:['loadeddata','timeupdate'])]){
   document.addEventListener(name,event=>{
     const v=event.target;
     if(prefs.disabled||prefs.passive||!v.matches?.('#movie_player video.html5-main-video'))return;
     if(route!==videoKey())reset();
     if(safe)return;
     if(name==='error')return recover();
     if(name==='waiting'||name==='seeking'){
       clearTimeout(timer);timer=setTimeout(()=>{if(route===videoKey()&&v.isConnected&&!v.paused&&!document.hidden&&(v.seeking||v.readyState<3))recover('media wait')},4500);return
     }
     if(name==='playing'){
       clearTimeout(timer);clearInterval(progress);tracked=v;
       let last=v.currentTime,frames=v.getVideoPlaybackQuality?.().totalVideoFrames,flat=0;
       progress=setInterval(()=>{
        if(route!==videoKey()||prefs.disabled||prefs.passive||!v.isConnected||tracked!==v||safe){clearInterval(progress);return}
        if(document.hidden||v.paused||v.ended||v.seeking||v.playbackRate<=0||v.closest('.ytp-remote')){flat=0;last=v.currentTime;return}
        const next=v.getVideoPlaybackQuality?.().totalVideoFrames;
        const stuck=v.currentTime===last||(v.videoWidth>0&&next>0&&frames===next);
        flat=stuck?flat+1:0;last=v.currentTime;frames=next;
        if(flat>=2)recover('no frame progress');
       },prefs.eco?5000:3000)
     }
     if(playlist)return;
     if(!closed&&v.currentTime>2&&v.readyState>=2&&!player()?.matches('.ad-showing,.ad-interrupting'))closed=true;
     if(!prefs.gentle&&!player()?.matches('.ad-showing,.ad-interrupting')&&v.readyState>=2&&!v.seeking&&v.duration>=90&&Number.isFinite(v.duration)&&v.currentTime>2&&v.currentSrc&&!v.srcObject){
       if(content?.src!==v.currentSrc)content={len:v.duration,src:v.currentSrc}
     }
   },true)
 }
 document.addEventListener('timeupdate',e=>{
   if(closed||!prefs.openingAds||!prefs.gentle||!e.target.matches?.('#movie_player video.html5-main-video'))return;
   if(e.target.currentTime>2&&!player()?.matches('.ad-showing,.ad-interrupting'))closed=true;
 },true);
 reset();
 return (p,v)=>{
   if(route!==videoKey())reset();
   if(safe)return false;
   if(!recovered&&!playlist&&p&&v){
    const reference=content?(!prefs.gentle&&content):openingClip(p,v);
    if(reference)detectBreak(p,v,reference,true,recover,recent());
   }
   return !safe;
 }
}
