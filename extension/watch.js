// Isolated world. No player API calls, play/pause commands or page reloads.
function playbackGuard(prefs){
 let progress,tracked;
 let route,content,clip,timer,safe=false;
 const player=()=>document.getElementById('movie_player');
 let previous,key,playlist;
 function videoKey(){
   if(previous!==location.href){previous=location.href;const params=new URL(previous).searchParams;playlist=params.has('list');key=location.pathname+'?v='+params.get('v')}
   return key;
 }
 function reset(){
   clearInterval(progress);tracked=null;delete document.documentElement?.dataset.qlReason;
   delete document.documentElement?.dataset.qlPlayback;clearTimeout(timer);route=videoKey();content=clip=null;safe=false;
 }
 function recover(reason="player error"){
   clearTimeout(timer);
   if(safe)return;
   safe=true;clearTimeout(timer);clearInterval(progress);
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
     if(!v.matches?.('#movie_player video.html5-main-video'))return;
     if(route!==videoKey())reset();
     if(safe)return;
     if(name==='error')return recover();
     if(name==='waiting'||name==='seeking'){
       clearTimeout(timer);timer=setTimeout(()=>{if(v.isConnected&&!v.paused&&!document.hidden&&(v.seeking||v.readyState<3))recover('media wait')},4500);return
     }
     if(name==='playing'){
       clearTimeout(timer);clearInterval(progress);tracked=v;
       let last=v.currentTime,frames=v.getVideoPlaybackQuality?.().totalVideoFrames,flat=0;
       progress=setInterval(()=>{
        if(!v.isConnected||tracked!==v||safe){clearInterval(progress);return}
        if(document.hidden||v.paused||v.ended||v.seeking||v.playbackRate<=0||v.closest('.ytp-remote')){flat=0;last=v.currentTime;return}
        const next=v.getVideoPlaybackQuality?.().totalVideoFrames;
        const stuck=v.currentTime===last||(v.videoWidth>0&&next>0&&frames===next);
        flat=stuck?flat+1:0;last=v.currentTime;frames=next;
        if(flat>=2)recover('no frame progress');
       },prefs.eco?5000:3000)
     }
     if(playlist)return;
     if(!prefs.gentle&&!player()?.matches('.ad-showing,.ad-interrupting')&&v.readyState>=2&&!v.seeking&&v.duration>180&&Number.isFinite(v.duration)&&v.currentTime>0){
       content={len:v.duration,src:v.currentSrc};clip=null
     }
   },true)
 }
 reset();
 return (p,v)=>{
   if(route!==videoKey())reset();
   if(safe)return false;
   if(playlist||!p||!v||!content||prefs.gentle||document.hidden||v.paused||v.seeking||v.readyState<2||
      !p.classList.contains('ad-interrupting')||p.matches('.ytp-live,.ytp-remote,.ytp-player-minimized')||
      !p.querySelector('.ytp-ad-player-overlay-layout,.ytp-ad-duration-remaining,.ytp-ad-progress-list')||
      !v.currentSrc||v.currentSrc===content.src||!(v.duration>0&&v.duration<=120)||v.currentTime<0.05||
      !v.seekable.length||v.seekable.end(v.seekable.length-1)<v.duration-.1)return true;
   if(!clip||clip.src!==v.currentSrc||clip.len!==v.duration){
     clip={src:v.currentSrc,len:v.duration};
     try{v.currentTime=v.duration}catch{recover()}
   }
   return !safe;
 }
}

