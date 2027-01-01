const defaults={quiet:false,shorts:true,comments:true,related:true,autoplay:true,notifications:true,popups:true,redirects:true,cookies:true,sponsor:false,extras:true};
let queue=Promise.resolve();
async function handle(msg,sender){
  const url=new URL(sender.url);
  if(msg==='enabled'||msg==='config'){
    const rules=await chrome.declarativeNetRequest.getDynamicRules();
    const paused=rules.some(r=>r.condition.requestDomains?.some(d=>url.hostname===d||url.hostname.endsWith('.'+d)));
    if(msg==='enabled')return !paused;
    if(paused)return null;
    const {prefs={},hidden={}}=await chrome.storage.local.get(['prefs','hidden']);
    return {...defaults,...prefs,selectors:hidden[url.hostname]||[]};
  }
  if(msg.type==='record'&&['cookies','popup','redirect','skip','sponsor','notice'].includes(msg.key)){
    queue=queue.catch(()=>{}).then(async()=>{
      const {stats={}}=await chrome.storage.local.get('stats');
      stats[msg.key]=(stats[msg.key]||0)+1;
      stats.seconds=(stats.seconds||0)+Math.max(0,Math.min(1800,Number(msg.seconds)||0));
      await chrome.storage.local.set({stats});
    });
    return queue;
  }
  if(msg.type==='sponsor'&&url.hostname==='www.youtube.com'&&/^[\w-]{11}$/.test(msg.id)){
    const {prefs}=await chrome.storage.local.get('prefs');
    if(!prefs?.sponsor)return [];
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(msg.id)));
    const prefix=Array.from(hash.slice(0,2),v=>v.toString(16).padStart(2,'0')).join('');
    const r=await fetch('https://sponsor.ajay.app/api/skipSegments/'+prefix+'?category=sponsor',{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
    if(!r.ok)return [];
    return (await r.json()).find(v=>v.videoID===msg.id)?.segments?.filter(s=>s.category==='sponsor'&&s.actionType==='skip').map(s=>s.segment)||[];
  }
}
chrome.runtime.onMessage.addListener((m,s,r)=>{handle(m,s).then(r).catch(()=>r(null));return true});
