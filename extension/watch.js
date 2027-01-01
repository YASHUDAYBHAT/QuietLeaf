(() => {
 document.addEventListener('quietleaf-enabled',()=>{
  let id='',hadContent=false,pre=false,duration=0,pending=null,ad=false;
  let panel, lastGood=0, movedAt=0, dismissed=false;
  function clear(){panel?.remove();panel=null;pending=null}
  let retrying=false, wasPlaying=false;
  let tries=0, retryAt=0;
  function offer(goal){
    const player=document.getElementById('movie_player');
    if(!wasPlaying||!player?.loadVideoById||tries>=3||performance.now()<retryAt||player.matches('.ytp-live,.ytp-remote')||active()!==id)return;
    tries++;retryAt=performance.now()+20000;pending=null;
    player.loadVideoById(id,Math.max(0,goal));
  }
  let clip=null;
  function active(){
    const url=new URL(location.href);
    return url.pathname==='/watch'&&url.searchParams.get('v');
  }
  document.addEventListener('seeking',e=>{
    const v=e.target,p=document.getElementById('movie_player');
    if(!hadContent||!p||!p.contains(v)||!v.matches('video.html5-main-video')||p.classList.contains('ad-showing')||id!==active()||Math.abs(v.duration-duration)>1)return;
    if(!Number.isFinite(v.currentTime)||v.currentTime<1||v.currentTime>=duration-2)return;
    if(pending && Math.abs(pending.goal-v.currentTime)<1)return;clear();
    pending={goal:v.currentTime,since:performance.now()};
  },true);
  function check(){
    const next=active();
    if(id!==next){
      lastGood=0;movedAt=0;dismissed=false;retrying=false;wasPlaying=false;tries=0;retryAt=0;id=next;hadContent=false;pre=false;duration=0;clear();clip=null;ad=false;
    }
    if(!id||!/^[\w-]{11}$/.test(id))return;
    const p=document.getElementById('movie_player'),v=p?.querySelector('video.html5-main-video');
    // Keep the last known position even when the player removes its media element.
    const now=performance.now();
    if(hadContent&&!panel&&!dismissed&&!ad&&!p?.classList.contains('ad-showing')&&
       !new URL(location.href).searchParams.has('clip')&&lastGood<duration-2){
      const failed=v?.error||p?.querySelector('.ytp-error')?.getClientRects().length;
      const stalled=v&&!v.paused&&!v.ended&&v.readyState<3&&now-movedAt>7500;
      if(failed||stalled)offer(pending?.goal??lastGood);
    }
    if(!v||!p.loadVideoById||p.matches('.ytp-live,.ytp-player-minimized,.ytp-remote'))return;
    const url=new URL(location.href),single=!url.hash&&!['list','clip','t','start','end','time_continue'].some(k=>url.searchParams.has(k))&&!p.getPlaylist?.()?.length;
    if(p.classList.contains('ad-showing')){
      if(!ad){clear();movedAt=now}
      ad=true;
      if(v.paused||!Number.isFinite(v.duration)||v.duration<=0)return;
      if(!pre&&!hadContent&&single){pre=true;p.loadVideoById(id);return}
      // Match a separate, finite ad timeline. Never seek the programme itself.
      const info=window.ytInitialPlayerResponse?.videoDetails;
      const length=duration||(info?.videoId===id?Number(info.lengthSeconds):0);
      if(!length||!p.classList.contains('ad-interrupting')||v.readyState<2||v.seeking||
         Math.abs(v.duration-length)<3||v.duration-v.currentTime<0.4||!v.currentSrc)return;
      if(!p.querySelector('.ytp-ad-player-overlay-layout,.ytp-ad-duration-remaining,.ytp-ad-progress-list'))return;
      if(!clip||clip.src!==v.currentSrc||Math.abs(clip.len-v.duration)>1){
        clip={src:v.currentSrc,len:v.duration,tries:0,time:0};
      }
      // Seeking before a frame has loaded can strand the player on the ad.
      if(clip.tries>=2||(clip.tries&&performance.now()-clip.time<850))return;
      if(!v.seekable.length||v.seekable.end(v.seekable.length-1)<v.duration-0.25)return;
      clip.time=performance.now();clip.tries++;
      v.currentTime=v.duration;
      return;
    }
    if(p.getVideoData?.()?.video_id!==id)return;
    if(ad){ad=false;clear();movedAt=now}
    if(v.readyState>=2&&!v.seeking&&v.currentTime>0&&Number.isFinite(v.duration)){
      wasPlaying=!v.paused&&!v.ended;
      if(v.currentTime!==lastGood){
        movedAt=now;lastGood=v.currentTime;dismissed=false;clear();
      }
      hadContent=true;pre=true;duration=v.duration;clip=null;
    }
    if(pending&&!dismissed&&!panel&&!url.searchParams.has("clip")&&v.readyState<2&&performance.now()-pending.since>4500&&Math.abs(v.currentTime-pending.goal)<1){
      offer(pending.goal);
    }
  }
  // Catch newly loaded ad media before the slower watchdog tick.
  for(const type of ['loadeddata','playing','canplay']){
    document.addEventListener(type,e=>{
      if(e.target.matches?.('#movie_player.ad-showing video.html5-main-video'))check();
    },true);
  }
  setInterval(()=>{if(!document.hidden||hadContent)check()},250);
 },{once:true});
})();

