(globalThis.qlSettings??=chrome.runtime.sendMessage('config').catch(()=>null)).then(prefs=>{
  if(!prefs||prefs.disabled)return;
  const style=document.createElement('style');
  style.textContent='ytd-promoted-video-renderer,ytd-search-pyv-renderer,ytd-action-companion-ad-renderer,ytd-banner-promo-renderer,ytd-ad-slot-renderer,ytd-promoted-sparkles-web-renderer,ytd-in-feed-ad-layout-renderer,ytd-display-ad-renderer,ytd-companion-slot-renderer,#player-ads,ytd-rich-item-renderer:has(ytd-ad-slot-renderer){display:none!important}';
  (document.head||document.documentElement).append(style);
  globalThis.qlYoutubeStyle=()=>{style.disabled=!!prefs.disabled};
  if(prefs.passive||prefs.disabled)return;
  const guard=playbackGuard(prefs);
  let saved;
  function restore(){
    if(!saved) return;
    const {video,muted}=saved;
    saved=null;
    
    if(video.muted) video.muted=muted;
  }
  function check(){if(prefs.passive||prefs.disabled){restore();return}
    const player=document.querySelector('#movie_player:is(.ad-showing,.ad-interrupting)');
    const video=player?.querySelector('video.html5-main-video');
    if(saved && (video!==saved.video || video.currentSrc!==saved.src)) restore();
    if(!player||player.matches('.ytp-remote,.ytp-player-minimized')||video?.error||video?.seeking||
       player.querySelector('.ytp-error')?.getClientRects().length){restore();return}
    if(trySkip(player,true)){restore();return}
    const indicators=player.querySelectorAll('.ytp-ad-duration-remaining,.ytp-ad-preview-text,.ytp-ad-player-overlay-layout,.ytp-ad-simple-ad-badge');
    const visible=Array.from(indicators).some(el=>el.getClientRects().length&&el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
    if(saved&&!visible)restore();
    if(!guard(player,video)){restore();return false}
    if(video?.seeking)return;
    // Mute marked ads without shortening the time available to load content.
    // The mute fallback never seeks, forces playback, hides the video, or blocks media segments.
    if(!video || saved || video.paused || video.readyState<2 ||
       !Number.isFinite(video.duration) ||
       !visible) return;
    saved={video,src:video.currentSrc,muted:video.muted};
    video.muted=true;
    
  }
  // Watch the ad subtree only while ads are active.
  let observed,timer,active=false;
  function schedule(){
    if(!active||timer||document.hidden)return;
    timer=setTimeout(()=>{timer=null;if(active&&check()===false)stop()},prefs.eco?250:60);
  }
  const ads=new MutationObserver(schedule);
  function stop(){active=false;ads.disconnect();clearTimeout(timer);timer=null;restore()}
  function state(){
    if(document.hidden||!observed||prefs.disabled||prefs.passive||
       document.documentElement.dataset.qlPlayback==='compatibility')return stop();
    if(!observed.matches('.ad-showing,.ad-interrupting')){
      stop();if(!prefs.disabled&&!prefs.passive)trySkip(observed,true);return
    }
    if(active)return schedule();
    active=true;
    ads.observe(observed,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden','aria-disabled','aria-label','aria-hidden','class','style']});
    if(check()===false)stop()
  }
  const observer=new MutationObserver(state);
  function attach(){
    const player=document.getElementById('movie_player');
    if(player!==observed){
      stop();observer.disconnect();observed=player;
      if(player)observer.observe(player,{attributes:true,attributeFilter:['class']});
    }
    state()
  }
  for(const type of ['yt-navigate-finish','DOMContentLoaded','visibilitychange'])document.addEventListener(type,attach);
  for(const type of ['loadstart','loadedmetadata','canplay','playing','seeked'])document.addEventListener(type,e=>{
    if(e.target.matches?.('#movie_player video.html5-main-video'))attach()
  },true);
  let lastProbe=0;
  document.addEventListener('timeupdate',e=>{
   if(!e.target.matches?.('#movie_player video.html5-main-video')||document.hidden)return;
   if(active)return schedule();
   const now=performance.now();if(now-lastProbe<(prefs.eco?1500:750))return;
   lastProbe=now;if(observed!==e.target.closest('#movie_player'))attach();else if(!prefs.disabled&&!prefs.passive)trySkip(observed,true)
  },true);
  document.addEventListener('yt-navigate-start',stop);
  document.addEventListener('ql-safe',stop,true);
  for(const type of ['loadstart','emptied','waiting','seeking','error','ended'])
    document.addEventListener(type,e=>{if(e.target===saved?.video)restore()},true);
  window.addEventListener('pagehide',()=>{stop();observer.disconnect();observed=null});
  window.addEventListener('pageshow',attach);attach()
}).catch(()=>{});
