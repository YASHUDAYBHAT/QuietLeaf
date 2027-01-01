// Isolated world. No player API calls, play/pause commands or page reloads.
function playbackGuard(prefs){
 let route,content,clip,timer,safe=false;
 const player=()=>document.getElementById('movie_player');
 let previous,key,playlist;
 function videoKey(){
   if(previous!==location.href){previous=location.href;const params=new URL(previous).searchParams;playlist=params.has('list');key=location.pathname+'?v='+params.get('v')}
   return key;
 }
 function reset(){
   delete document.documentElement?.dataset.qlPlayback;clearTimeout(timer);route=videoKey();content=clip=null;safe=false;
 }
 function recover(){
   clearTimeout(timer);
   if(safe)return;
   safe=true;
   document.documentElement.dataset.qlPlayback='compatibility';
   player()?.dispatchEvent(new Event('ql-safe'));
 }
 document.addEventListener('yt-navigate-start',reset);
 document.addEventListener('yt-player-updated',()=>{
   if(player()?.querySelector('.ytp-error')?.getClientRects().length)recover()
 });
 window.addEventListener('pagehide',()=>clearTimeout(timer));
 document.addEventListener('yt-navigate-finish',()=>{if(route!==videoKey())reset()});
 for(const name of ['playing','waiting','error','seeking',...(prefs.gentle?[]:['loadeddata','timeupdate'])]){
   document.addEventListener(name,event=>{
     const v=event.target;
     if(!v.matches?.('#movie_player video.html5-main-video'))return;
     if(route!==videoKey())reset();
     if(safe)return;
     if(name==='error')return recover();
     if(name==='waiting'||name==='seeking'){
       clearTimeout(timer);timer=setTimeout(()=>{if(!v.paused&&(v.seeking||v.readyState<3))recover()},4500);return
     }
     if(name==='playing')clearTimeout(timer);
     if(playlist)return;
     if(!prefs.gentle&&!player()?.classList.contains('ad-showing')&&v.readyState>=2&&!v.seeking&&v.duration>180&&Number.isFinite(v.duration)&&v.currentTime>0){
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

