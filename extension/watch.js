(() => {
 document.addEventListener('quietleaf-enabled',()=>{
  let id='',hadContent=false,pre=false,duration=0,pending=null,ad=false;
  let panel, lastGood=0, movedAt=0, dismissed=false;
  function clear(){panel?.remove();panel=null;pending=null}
  let retrying=false, wasPlaying=false;
  function canResume(goal){
    if(!wasPlaying||document.visibilityState!=='visible'||document.fullscreenElement||
       document.pictureInPictureElement||!Number.isFinite(goal)||goal<2||goal>=duration-2)return false;
    if(document.querySelector('ytd-live-chat-frame, [role="dialog"][open], input[type="file"]:not(:placeholder-shown):focus'))return false;
    for(const el of document.querySelectorAll('textarea,[contenteditable="true"],input:not([type]),input[type="text"],input[type="search"],input[type="file"]')){
      if(el===document.activeElement)return false;
      if(el.closest('ytd-searchbox,yt-searchbox')&&el.defaultValue===el.value)continue;
      if((el.value??el.textContent??'').trim())return false;
    }
    try{
      const key='quietleaf.retry.v1',now=Date.now();
      const prior=JSON.parse(sessionStorage.getItem(key)||'null');
      const count=prior?.id===id&&now-prior.start<180000?prior.count:0;
      if(count>=3||(count&&(now-prior.time<15000||Math.abs(goal-prior.goal)<6)))return false;
      sessionStorage.setItem(key,JSON.stringify({id,start:count?prior.start:now,count:count+1,time:now,goal}));
      return true;
    }catch{return false}
  }
  function offer(goal){
    if(retrying)return;
    const target=new URL(location.href);
    target.searchParams.delete('start');target.searchParams.delete('time_continue');
    target.searchParams.set('t',Math.round(goal)+'s');target.hash='';
    if(!target.searchParams.has('list')&&canResume(goal)){
      retrying=true;
      if(target.href===location.href)location.reload();else location.replace(target.href);
      return;
    }
    const box=document.createElement('div');
    box.id='quietleaf-recover';
    box.style.cssText='position:fixed;bottom:75px;right:24px;z-index:2147483647;background:#123f36;padding:14px;border-radius:14px;color:white;font:15px system-ui;box-shadow:0 4px 16px #0004';
    box.append('QuietLeaf - Playback stalled ');
    for(const [text,action] of [['Reload at '+Math.floor(goal/60)+':'+String(Math.floor(goal%60)).padStart(2,'0'),()=>{
      if(active()!==id)return;
      if(location.href===target.href)location.reload();else location.assign(target.href);
    }],['Dismiss',()=>{dismissed=true;clear()}]]){
      const b=document.createElement('button');b.textContent=text;b.style.cssText='border:none;background:#aff397;color:#123f36;padding:8px;border-radius:8px;margin-left:8px;cursor:pointer';b.onclick=action;box.append(b)
    }
    panel=box;(document.fullscreenElement||document.body).append(box);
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
      lastGood=0;movedAt=0;dismissed=false;retrying=false;wasPlaying=false;id=next;hadContent=false;pre=false;duration=0;clear();clip=null;ad=false;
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
  setInterval(check,100);
 },{once:true});
})();

