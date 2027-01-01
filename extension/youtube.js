(globalThis.qlSettings??=chrome.runtime.sendMessage('config').catch(()=>null)).then(prefs=>{
  if(!prefs)return;const guard=playbackGuard(prefs);
  const style=document.createElement('style');
  style.textContent='ytd-ad-slot-renderer,ytd-promoted-sparkles-web-renderer,ytd-in-feed-ad-layout-renderer,ytd-display-ad-renderer,ytd-companion-slot-renderer,#player-ads,ytd-rich-item-renderer:has(ytd-ad-slot-renderer){display:none!important}';
  (document.head||document.documentElement).append(style);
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
  // Only poll for Skip while an ad is being shown.
  let observed, timer;
  function state(){
    clearInterval(timer);
    if(check()===false)return;
    if(!document.hidden&&observed?.classList.contains('ad-showing'))timer=setInterval(check,prefs.eco?500:180);
  }
  document.addEventListener('visibilitychange',state);
  const observer=new MutationObserver(state);
  function attach(){
    const player=document.getElementById('movie_player');
    if(player===observed){state();return}
    observer.disconnect();observed=player;
    if(player)observer.observe(player,{attributes:true,attributeFilter:['class']});
    state();
  }
  document.addEventListener('yt-navigate-finish',attach);
  document.addEventListener('loadedmetadata',attach,true);
  document.addEventListener('DOMContentLoaded',attach);
  attach();
  window.addEventListener('pagehide',()=>{clearInterval(timer);restore()});
  document.addEventListener('yt-navigate-start',restore);
  document.addEventListener('loadstart',event=>{if(event.target===saved?.video)restore()},true);
  window.addEventListener('pageshow',attach);
  document.addEventListener('ql-safe',()=>{restore();clearInterval(timer)},true);
  check();
}).catch(()=>{});



