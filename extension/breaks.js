// Content-script private state. Never read or modify manifests, licenses or response bodies.
const breakState='.vjs-ad-playing,.vjs-ad-mode,.ad-playing,.ad-showing,[data-ad-playing="true"],[data-ad-state="playing"]';
const detectBreak=(()=>{
 const clips=new WeakMap();
 const host=location.hostname;
 const markerFor=[
  [/(^|\.)hotstar\.com$/, '[data-testid="ad-info"]'],
  [/(^|\.)primevideo\.com$/, '[class*="adTimeIndicator"],[class*="adCountdown"]'],
  [/(^|\.)netflix\.com$/, '[data-uia="ad-countdown"]']
 ].find(([domain])=>domain.test(host))?.[1];
 const ottMarkers='.vjs-ad-remaining-time,.vjs-ad-label,[data-testid="ad-countdown"],[data-testid="ad-timer"],.ad-countdown,.ad-timer'+(markerFor?','+markerFor:'');
 return (root,v,content,yt,halt,unit=false)=>{
  if(document.hidden||document.documentElement.dataset.qlPlayback==='compatibility'||
     !v.isConnected||v.paused||v.ended||v.seeking||v.error||v.mediaKeys||v.srcObject||
     v.readyState<3||!v.currentSrc||(content.clip?v.currentSrc!==content.clip:v.currentSrc===content.src)||!(yt?content.len>=90&&content.len>=2*v.duration+30:content.len>180)||
     !(v.duration>=3&&v.duration<=120&&v.currentTime>.05&&v.currentTime<v.duration-1)||
     root.matches('.ytp-live,.ytp-remote,.ytp-player-minimized,.vjs-live,[data-live="true"]')||
     !root.matches(yt?(unit?'.ad-interrupting,.ad-showing':'.ad-interrupting'):breakState)||root.querySelectorAll('video').length!==1)return;
  const markers=root.querySelectorAll(yt?'.ytp-ad-duration-remaining,.ytp-ad-preview-text,.ytp-ad-progress-list,.ytp-ad-simple-ad-badge':ottMarkers);
  if(!Array.from(markers).some(m=>m.getClientRects().length&&m.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})))return;
  let clip=clips.get(v);
  if(!clip||clip.src!==v.currentSrc){
   clips.set(v,{src:v.currentSrc,len:v.duration,start:v.currentTime});return
  }
  if(clip.used||v.currentTime<clip.start||clip.len!==v.duration||v.currentTime<=clip.start+.08)return;
  const target=v.duration-.25;
  try{
   for(const ranges of [v.buffered,v.seekable]){
    let covered=false;
    for(let i=ranges.length-1;i>=0;i--){
     if(ranges.start(i)<=v.currentTime&&ranges.end(i)>=(yt?v.duration-.03:target+.1)){covered=true;break}
    }
    if(!covered)return
   }
   clip.used=true;
   v.currentTime=target;
   setTimeout(()=>{
    if(v.isConnected&&v.currentSrc===clip.src&&v.duration===clip.len&&!v.ended&&!v.paused&&
       (v.seeking||v.readyState<3)&&root.matches(yt?'.ad-interrupting':breakState))halt('ad transition stalled');
   },3000);
  }catch{halt('ad seek failed')}
 }
})();
