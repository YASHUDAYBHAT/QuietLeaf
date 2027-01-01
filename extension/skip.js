// Isolated world. Only act on explicit, visible ad controls.
const trySkip=(()=>{
 const labels=/^(?:skip (?:this |these |remaining )?(?:ads?|advert|advertisements?|commercials?)(?: now| video)?|विज्ञापन (?:छोड़ें|स्किप करें)|saltar anuncio|omitir anuncio|ignorer l['’]annonce|werbung überspringen|pular anúncio|広告をスキップ|광고 건너뛰기|跳过广告|Lewati iklan|விளம்பரத்தைத் தவிர்|ప్రకటనను దాటవేయి)$/iu;
 const specific='.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern,.ytp-ad-skip-button-container button,.ytp-skip-ad-button__text,[data-testid*="skip-ad" i],[aria-label^="Skip ad" i]';
 const area='.ytp-ad-module,.ytp-ad-player-overlay,.ytp-ad-player-overlay-layout,.ytp-ad-skip-button-container,[class*="ad-overlay" i],[class*="ad-skip" i],[data-testid*="ad-break" i]';
 let last=-Infinity;
 const seen=new WeakMap();
 return function(root,yt,v,strict=false){
  const now=performance.now();
  if(!root?.isConnected||document.hidden||now-last<800||document.documentElement.dataset.qlPlayback==='compatibility')return false;
  const ad=yt&&root.matches('.ad-showing,.ad-interrupting');
  const candidates=root.querySelectorAll(yt&&!ad?specific+',.ytp-ad-module button,.ytp-ad-module [role=button]':specific+',button,[role=button]');
  for(const el of candidates){
   const b=el.closest('button,[role=button]')||el.closest('.ytp-skip-ad-button,.ytp-ad-skip-button-modern,.ytp-ad-skip-button');
   if(!b||!root.contains(b)||b.closest('a,form,[inert],[disabled],[aria-disabled=true],[aria-hidden=true]')||now-(seen.get(b)??-Infinity)<3000)continue;
   const text=(b.innerText||b.textContent||'').trim().replace(/\s+/g,' '),aria=(b.getAttribute('aria-label')||b.title||'').trim();
   if(/intro|recap|trailer|credits|next episode|\d/i.test(text+' '+aria))continue;
   const marked=b.matches(specific)||b.closest(area)||(!yt&&b.matches('[data-testid="skipAdButton"],[data-uia="skip-ad"],[data-testid="ad-skip-button"],.vjs-skip-ad-button'));
   const dedicated=b.matches('.ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern,[data-testid="skip-ad" i]')||b.closest('.ytp-ad-skip-button-container');
   if(strict&&(!marked||(!labels.test(aria)&&!labels.test(text)&&!dedicated)))continue;
   const skipOnly=/^(skip|छोड़ें)$/i;
   if(!labels.test(aria)&&!labels.test(text)&&!(marked&&(skipOnly.test(text)||skipOnly.test(aria)))&&!(yt&&ad&&dedicated&&!text&&!aria))continue;
   if(!b.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;
   const box=b.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;
   if(!box.width||!box.height||!b.contains(document.elementFromPoint(x,y)))continue;
   if(v){const r=v.getBoundingClientRect();if(x<r.left||x>r.right||y<r.top||y>r.bottom)continue}
   last=now;seen.set(b,now);b.click();
   chrome.runtime.sendMessage({type:'record',key:'skip',seconds:0}).catch(()=>{});
   return true
  }
  return false
 }
})();
