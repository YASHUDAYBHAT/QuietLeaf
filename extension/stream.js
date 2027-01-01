(async()=>{
 const cfg=await globalThis.qlSettings;
 if(!cfg)return;
 let last=-Infinity,stopped=false,stall;
 function halt(v){
  if(cfg.passive||cfg.stream===false||stopped||!v.isConnected||v.clientWidth<200||v.clientHeight<100)return;
  stopped=true;document.documentElement.dataset.qlPlayback='compatibility';
  v.dispatchEvent(new Event('ql-safe'))
 }
 document.addEventListener('waiting',e=>{
  const v=e.target;if(!v.matches?.('video'))return;
  clearTimeout(stall);stall=setTimeout(()=>{if(!v.paused&&v.readyState<3)halt(v)},5000)
 },true);
 document.addEventListener('playing',()=>clearTimeout(stall),true);
 document.addEventListener('error',e=>{if(e.target.matches?.('video'))halt(e.target)},true);
 window.addEventListener('pagehide',()=>clearTimeout(stall));
 function check(e){if(cfg.passive||cfg.stream===false)return;
 const v=e.target;
 if(stopped||!v.matches?.('video')||document.hidden||v.paused||v.seeking||performance.now()-last<(cfg.eco?1400:650))return;
 last=performance.now();
 if(v.clientWidth<200||v.clientHeight<100)return;
 const root=v.closest('[data-testid*="player" i],[class*="player" i],[id*="player" i],video-js')||v.parentElement;
 if(root)trySkip(root,false,v)
 }
 document.addEventListener('timeupdate',check,true)
})().catch(()=>{});
