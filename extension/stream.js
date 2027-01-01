(async()=>{
 const cfg=await globalThis.qlSettings;
 if(!cfg||cfg.passive||cfg.stream===false)return;
 const accepted=/^(skip (?:this )?(?:ad|ads|advert|advertisement|commercial)|विज्ञापन छोड़ें|विज्ञापन स्किप करें|saltar anuncio|omitir anuncio|ignorer l’annonce|werbung überspringen|pular anúncio|スキップ広告|広告をスキップ)$/iu;
 let last=-Infinity,previous=null,stopped=false,stall;
 function halt(v){
  if(stopped||!v.isConnected||v.clientWidth<200||v.clientHeight<100)return;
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
 function check(e){
 const v=e.target;
 if(stopped||!v.matches?.('video')||document.hidden||v.paused||v.seeking||performance.now()-last<(cfg.eco?1400:650))return;
 last=performance.now();
 if(v.clientWidth<200||v.clientHeight<100)return;
 const rect=v.getBoundingClientRect();
 const player=v.closest('[data-testid*="player" i],[class*="player" i],[id*="player" i],video-js')||v.parentElement;
 if(!player)return;
 if(previous?.isConnected&&previous.getClientRects().length)return;
 previous=null;
 for(const b of player.querySelectorAll('button,[role="button"]')){
 if(b.disabled||b.closest('a,form,[inert],[aria-disabled="true"]')||!b.getClientRects().length)continue;
 const name=(b.getAttribute('aria-label')||b.textContent).trim().replace(/\s+/g,' ');
 if(!accepted.test(name))continue;
 const box=b.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;
 if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom||!b.contains(document.elementFromPoint(x,y))||getComputedStyle(b).opacity==='0')continue;
 previous=b;b.click();chrome.runtime.sendMessage({type:'record',key:'skip'}).catch(()=>{});break
 }
 }
 document.addEventListener('timeupdate',check,true)
})().catch(()=>{});
