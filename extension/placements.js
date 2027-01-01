// Dedicated placement markers and narrow sponsored labels only. Never classify post body text.
(async()=>{
 const cfg=await globalThis.qlSettings;
 if(!cfg)return;
 const host=location.hostname;
 const specs=[
 [/^(?:.+\.)?facebook\.com$/,'[role=article]','a[href*="/ads/"],[aria-label="Sponsored" i],header span'],
 [/^(?:.+\.)?instagram\.com$/,'article','header span,header [aria-label]'],
 [/(^|\.)(x|twitter)\.com$/,'article[data-testid="tweet"]','[data-testid="promotedIndicator"],[data-testid="placementTracking"] [aria-label="Ad"],[data-testid="User-Name"] span'],
 [/(^|\.)linkedin\.com$/,'.feed-shared-update-v2,.fie-impression-container','.update-components-actor__sub-description,.feed-shared-actor__sub-description'],
 [/(^|\.)reddit\.com$/,'shreddit-post','[slot="promoted-label"],[aria-label="Promoted" i]'],
 [/(^|\.)amazon\./,'[data-component-type="s-search-result"]','.puis-sponsored-label-text,.s-sponsored-label-info-icon,[aria-label="Sponsored" i]'],
 [/(^|\.)flipkart\.com$/,'[data-id]','[aria-label="Sponsored" i],[data-testid="ad-label"]'],
 [/(^|\.)google\./,'#search [data-text-ad],#tads > div,[data-pla-slot]','[aria-label="Sponsored" i],span'],
 [/(^|\.)bing\.com$/,'li.b_ad','[aria-label="Ad"],.b_adSlug'],
 [/(^|\.)youtube\.com$/,'ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-reel-item-renderer','ytd-ad-badge-renderer,.badge-style-type-ad,[aria-label="Sponsored" i]']
 ];
 const spec=specs.find(x=>x[0].test(host));if(!spec)return;
 const [,card,label]=spec;
 const words=/^(?:sponsored|promoted|paid promotion|advertisement|ad|प्रायोजित|विज्ञापन|प्रचारित|प्रायोजित विज्ञापन|gesponsert|patrocinado|sponsorisé|sponsorizzato|広告|赞助内容)$/iu;
 const style=document.createElement('style');
 style.textContent='[data-ql-placement="ad"]{display:none!important}';document.documentElement.append(style);
 const todo=new Set();let timer,paused=false;
 function check(node){
  if(!node.isConnected)return;
  const ad=[...node.querySelectorAll(label)].some(tag=>tag.closest(card)===node&&
    (words.test((tag.getAttribute('aria-label')||'').trim())||words.test(tag.textContent.trim())||tag.matches('[data-testid="promotedIndicator"],ytd-ad-badge-renderer,.badge-style-type-ad')));
  if(ad&&!node.querySelector('video:not([muted]),input[type=password],[contenteditable=true],#movie_player'))node.dataset.qlPlacement='ad';
  else delete node.dataset.qlPlacement
 }
 function flush(){
  timer=null;style.disabled=paused||cfg.placements===false;
  if(document.hidden||style.disabled)return;
  const stop=performance.now()+(cfg.eco?2:4);
  for(const node of todo){todo.delete(node);check(node);if(performance.now()>stop)break}
  if(todo.size)schedule()
 }
 function schedule(){if(!timer&&todo.size)timer=setTimeout(flush,cfg.eco?220:70)}
 function add(n){if(n?.nodeType===1&&todo.size<600)todo.add(n)}
 const observer=new MutationObserver(batch=>{
  for(const m of batch){
   const target=m.target.nodeType===1?m.target:m.target.parentElement;
   if(!target||target.closest('#movie_player,video,[contenteditable=true]'))continue;
   const parent=target.closest(card);if(parent)add(parent);
   for(const n of m.addedNodes){
    if(n.nodeType!==1||n.matches('script,style,svg,video'))continue;
    if(n.matches(card))add(n);
    else if(!parent&&n.childElementCount)for(const child of n.querySelectorAll(card))add(child)
   }
  }
  schedule()
 });
 function connect(){
  observer.disconnect();clearTimeout(timer);timer=null;todo.clear();
  style.disabled=paused||cfg.placements===false;
  if(document.hidden||style.disabled)return;
  document.querySelectorAll(card).forEach(add);schedule();
  observer.observe(document.body||document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-label','data-testid','data-asin','data-id']})
 }
 globalThis.qlPlacements=connect;document.addEventListener('visibilitychange',connect);
 document.addEventListener('ql-safe',()=>{paused=true;style.disabled=true;connect()},true);
 window.addEventListener('pagehide',()=>{observer.disconnect();clearTimeout(timer);todo.clear()});
 window.addEventListener('pageshow',connect);connect()
})().catch(()=>{});
