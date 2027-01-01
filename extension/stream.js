(async()=>{
 const cfg=await globalThis.qlSettings;
 if(!cfg)return;
 const history=new WeakMap();
 let last=-Infinity,stopped=false,stall,stable,skipOnly=false,waitingFor;
 function resumed(v){
  if(v.paused||v.seeking||v.error||v.readyState<3||document.hidden||v.closest(breakState)){stable=null;return false}
  if(!stable||performance.now()-stable.tick>1800||stable.v!==v||stable.src!==v.currentSrc||v.currentTime<stable.at){
   stable={v,tick:performance.now(),src:v.currentSrc,at:v.currentTime,wall:performance.now()};return false
  }
  stable.tick=performance.now();
  if(v.currentTime-stable.at<8||performance.now()-stable.wall<8000)return false;
  stopped=false;skipOnly=true;stable=null;
  delete document.documentElement.dataset.qlPlayback;
  return true
 }
 function halt(v){
  if(cfg.disabled||cfg.passive||cfg.stream===false||stopped||!v.isConnected||v.clientWidth<200||v.clientHeight<100)return;
  stopped=true;stable=null;document.documentElement.dataset.qlPlayback='compatibility';
  v.dispatchEvent(new Event('ql-safe'))
 }
 document.addEventListener('waiting',e=>{
  const v=e.target;if(!v.matches?.('video')||v.clientWidth<200||v.clientHeight<100)return;waitingFor=v;stable=null;
  clearTimeout(stall);stall=setTimeout(()=>{if(!v.paused&&v.readyState<3)halt(v)},5000)
 },true);
 document.addEventListener('playing',e=>{if(e.target===waitingFor)clearTimeout(stall)},true);
 document.addEventListener('error',e=>{if(e.target.matches?.('video'))halt(e.target)},true);
 window.addEventListener('pagehide',()=>clearTimeout(stall));
 function check(e){if(cfg.disabled||cfg.passive||cfg.stream===false)return;
 const v=e.target;
 if(!v.matches?.('video')||document.hidden||v.paused||v.seeking||performance.now()-last<(cfg.eco?1400:650))return;
 if(v.clientWidth<200||v.clientHeight<100)return;
 if(stopped&&!resumed(v))return;
 last=performance.now();
 const root=v.closest('[data-testid*="player" i],[class*="player" i],[id*="player" i],video-js')||v.parentElement;
 if(!root||trySkip(root,false,v))return;
 // Sibling control layers are common. Stay within one bounded player.
 let bounds=root,parent=root.parentElement;
 for(let i=0;i<3&&parent&&parent!==document.body;i++,parent=parent.parentElement){
  if(parent.querySelectorAll('video').length!==1)break;
  if(parent.matches('[data-testid*="player" i],[class*="player" i],[id*="player" i],video-js')){
   if(trySkip(parent,false,v))return;if(!bounds.matches(breakState))bounds=parent;break
  }
 }
 if(!skipOnly&&cfg.streamSeek===true&&bounds!==document.body){
  if(v.duration>180&&Number.isFinite(v.duration)&&v.currentTime>2&&v.readyState>=3&&v.currentSrc&&!v.srcObject&&!bounds.matches(breakState)){
   if(history.get(v)?.src!==v.currentSrc)history.set(v,{src:v.currentSrc,len:v.duration})
  }else if(history.has(v))detectBreak(bounds,v,history.get(v),false,()=>halt(v))
 }
 }
 document.addEventListener('timeupdate',check,true)
})().catch(()=>{});
