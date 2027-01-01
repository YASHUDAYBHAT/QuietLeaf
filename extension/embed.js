// Isolated, control-only player support. Never change a frame's media state.
(()=>{
 const yt=location.hostname.endsWith('youtube.com')||location.hostname.endsWith('youtube-nocookie.com');
 const scope=yt?'#movie_player,.html5-video-player':'video-js,.video-js,[data-testid="player"],[class*="player" i]';
 let next=0,allowed=false,generation=0,observer,tracked,timer;
 function reset(){
  generation++;allowed=false;observer?.disconnect();tracked=null;clearTimeout(timer);timer=0;
 }
 async function sync(){
  reset();const epoch=generation;
  if(document.hidden)return;
  const on=await chrome.runtime.sendMessage('frameControl').catch(()=>false);
  if(epoch===generation)allowed=on===true;
 }
 function scan(v){
  if(!allowed||document.hidden||!v?.isConnected||v.paused||v.ended||v.seeking||v.error||
     v.clientWidth<200||v.clientHeight<100||performance.now()<next)return;
  next=performance.now()+500;
  const root=v.closest(scope);
  if(!root||root===document.body||root.querySelectorAll('video').length!==1)return;
  if(yt&&!root.matches('.ad-showing,.ad-interrupting'))return;
  trySkip(root,yt,v,true);
 }
 function onMedia(e){
  const v=e.target;
  if(!(v instanceof HTMLVideoElement)||!allowed)return;
  if(yt&&tracked!==v){
   const root=v.closest(scope);
   if(!root)return;
   observer?.disconnect();tracked=v;
   observer=new MutationObserver(()=>{
    if(!timer)timer=setTimeout(()=>{timer=0;scan(tracked)},120);
   });
   observer.observe(root,{attributes:true,attributeFilter:['class']});
  }
  scan(v);
 }
 for(const type of ['playing','timeupdate'])document.addEventListener(type,onMedia,true);
 document.addEventListener('visibilitychange',sync);
 chrome.runtime.onMessage.addListener((msg,sender)=>{
  if(sender.id===chrome.runtime.id&&msg?.type==='recheckPlayer')sync();
 });
 window.addEventListener('pagehide',reset);
 window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
 sync();
})();
