(globalThis.qlSettings??=chrome.runtime.sendMessage('config').catch(()=>null)).then(prefs=>{
  if(!prefs)return;
  const style=document.createElement('style');
  style.textContent='ytd-promoted-video-renderer,ytd-search-pyv-renderer,ytd-action-companion-ad-renderer,ytd-banner-promo-renderer,ytd-ad-slot-renderer,ytd-promoted-sparkles-web-renderer,ytd-in-feed-ad-layout-renderer,ytd-display-ad-renderer,ytd-companion-slot-renderer,#player-ads,ytd-rich-item-renderer:has(ytd-ad-slot-renderer){display:none!important}';
  (document.head||document.documentElement).append(style);
  if(prefs.passive)return;
  const guard=playbackGuard(prefs);
  let saved, lastClick=-Infinity;
  function restore(){
    if(!saved) return;
    const {video,muted}=saved;
    saved=null;
    
    if(video.muted) video.muted=muted;
  }
  function check(){
    const player=document.querySelector('#movie_player.ad-showing');
    const video=player?.querySelector('video.html5-main-video');
    if(saved && (video!==saved.video || video.currentSrc!==saved.src)) restore();
    if(!guard(player,video)){restore();return false}
    if(!player)return;
    const skip=[...player.querySelectorAll('.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern,.ytp-ad-skip-button-container button,.ytp-skip-ad-button__text')].find(el=>!el.disabled&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
    if(!document.hidden&&skip && !skip.disabled && skip.getClientRects().length && getComputedStyle(skip).visibility==='visible' && performance.now()-lastClick>1000){
      lastClick=performance.now();
      skip.click();chrome.runtime.sendMessage({type:"record",key:"skip",seconds:0}).catch(()=>{});
      return;
    }
    // Mute marked ads without shortening the time available to load content.
    // Never seek, force playback, hide the video, or block media segments.
    if(!video || saved || video.paused || video.readyState<2 ||
       !Number.isFinite(video.duration) ||
       !player.querySelector('.ytp-ad-duration-remaining,.ytp-ad-text.ytp-ad-preview-text,.ytp-ad-player-overlay-layout')?.getClientRects().length) return;
    saved={video,src:video.currentSrc,muted:video.muted};
    video.muted=true;
    
  }
  // Watch the ad subtree only while ads are active.
  let observed,timer,active=false;
  function schedule(){
    if(!active||timer||document.hidden)return;
    timer=setTimeout(()=>{timer=null;if(active&&check()===false)stop()},prefs.eco?350:100);
  }
  const ads=new MutationObserver(schedule);
  function stop(){active=false;ads.disconnect();clearTimeout(timer);timer=null;restore()}
  function state(){
    if(document.hidden||!observed?.classList.contains('ad-showing'))return stop();
    if(active)return schedule();
    active=true;
    ads.observe(observed,{subtree:true,childList:true,attributes:true,attributeFilter:['disabled','hidden','aria-disabled','class','style']});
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
  for(const type of ['playing','loadedmetadata'])document.addEventListener(type,e=>{
    if(e.target.matches?.('#movie_player video.html5-main-video'))attach()
  },true);
  document.addEventListener('timeupdate',e=>{if(active&&e.target.matches?.('#movie_player video.html5-main-video'))schedule()},true);
  document.addEventListener('yt-navigate-start',stop);
  document.addEventListener('ql-safe',stop,true);
  document.addEventListener('loadstart',e=>{if(e.target===saved?.video)restore()},true);
  window.addEventListener('pagehide',()=>{stop();observer.disconnect();observed=null});
  window.addEventListener('pageshow',attach);attach()
}).catch(()=>{});
