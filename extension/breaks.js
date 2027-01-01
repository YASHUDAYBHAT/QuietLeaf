// Content-script private state. Never read or modify manifests, licenses or response bodies.
const breakState='.vjs-ad-playing,.vjs-ad-mode,.ad-playing,.ad-showing,[data-ad-playing="true"],[data-ad-state="playing"]';
const detectBreak=(()=>{
 const clips=new WeakMap();
 return (root,v,content,yt,halt)=>{
  if(document.hidden||document.documentElement.dataset.qlPlayback==='compatibility'||
     !v.isConnected||v.paused||v.ended||v.seeking||v.error||v.mediaKeys||v.srcObject||
     v.readyState<3||!v.currentSrc||v.currentSrc===content.src||!(content.len>180)||
     !(v.duration>=3&&v.duration<=120&&v.currentTime>.05&&v.currentTime<v.duration-1)||
     root.matches('.ytp-live,.ytp-remote,.ytp-player-minimized,.vjs-live,[data-live="true"]')||
     !root.matches(yt?'.ad-interrupting':breakState)||root.querySelectorAll('video').length!==1)return;
  const marker=root.querySelector(yt?'.ytp-ad-duration-remaining,.ytp-ad-preview-text,.ytp-ad-progress-list':
    '.vjs-ad-remaining-time,.vjs-ad-label,[data-testid="ad-countdown"],[data-testid="ad-timer"],.ad-countdown,.ad-timer');
  if(!marker?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})||!marker.getClientRects().length)return;
  let clip=clips.get(v);
  if(!clip||clip.src!==v.currentSrc){
   clips.set(v,{src:v.currentSrc,len:v.duration,start:v.currentTime});return
  }
  if(clip.used||clip.len!==v.duration||v.currentTime<=clip.start+.08)return;
  const target=v.duration-.25;
  try{
   for(const ranges of [v.buffered,v.seekable]){
    if(ranges.length!==1||ranges.start(0)>v.currentTime||ranges.end(0)<target+.1)return
   }
   clip.used=true;
   v.currentTime=target;
  }catch{halt('ad seek failed')}
 }
})();
