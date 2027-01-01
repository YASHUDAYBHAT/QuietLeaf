const defaults={quiet:false,shorts:true,comments:true,related:true,autoplay:true,notifications:true,popups:true,redirects:true,cookies:true,sponsor:false,extras:true};
let queue=Promise.resolve();
async function handle(msg,sender){
  const url=new URL(sender.url);
  if(msg==='resetCounters'&&sender.url===chrome.runtime.getURL('dashboard.html')){
    pendingCount=0;
    queue=queue.catch(()=>{}).then(()=>chrome.storage.local.remove('stats'));
    return queue;
  }
  if(msg==='enabled'||msg==='config'){
    const rules=await chrome.declarativeNetRequest.getDynamicRules();
    const paused=rules.some(r=>r.action.type==="allowAllRequests"&&r.condition.requestDomains?.some(d=>url.hostname===d||url.hostname.endsWith('.'+d)));
    if(msg==='enabled')return !paused;
    if(paused)return null;
    const {prefs={},hidden={},family}=await chrome.storage.local.get(['prefs','hidden','family']);
    
    
    return {...defaults,...prefs,...(prefs?.student?{quiet:true,shorts:true,related:true,autoplay:true}:{}),...(prefs?.senior?{scam:true}:{}),...(family?{family:true,popups:true,redirects:true,notifications:true,scam:true}:{}),selectors:hidden[url.hostname]||[]};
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
  if(msg.type==='sponsor'&&url.origin==='https://www.youtube.com'&&sender.frameId===0&&/^[\w-]{11}$/.test(msg.id)){
    const page=new URL((await chrome.tabs.get(sender.tab.id)).url);
    if(page.origin!==url.origin||page.pathname!=='/watch'||page.searchParams.get('v')!==msg.id)return null;
    const {prefs}=await chrome.storage.local.get('prefs');
    if(!prefs?.sponsor)return [];
    const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(msg.id)));
    const prefix=Array.from(hash.slice(0,2),v=>v.toString(16).padStart(2,'0')).join('');
    const r=await fetch('https://sponsor.ajay.app/api/skipSegments/'+prefix+'?category=sponsor',{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
    if(r.status===404)return [];if(!r.ok)return null;
    return (await r.json()).find(v=>v.videoID===msg.id)?.segments?.filter(s=>s.category==='sponsor'&&s.actionType==='skip').map(s=>s.segment)||[];
  }
}
chrome.runtime.onMessage.addListener((m,s,r)=>{handle(m,s).catch(()=>null).then(result=>{
 if(m?.type==='sponsor'&&s.url?.startsWith('https://www.youtube.com/')){
  session.set({sponsorStatus:!Array.isArray(result)?'Lookup failed':result.length?result.length+(result.length===1?' sponsor segment':' sponsor segments')+' found on last lookup':'No sponsor segments on last lookup'});
 }
 r(result)
});return true});

// Only retain hostname, type and rule references for this open tab.
// No paths, query strings or request bodies are written to storage.
const dnr=chrome.declarativeNetRequest,session=chrome.storage.session;
const staticIds=new Set(['ads','light','threat','extra']);
let pendingCount=0, countTimer;
function counted(){
 pendingCount++;
 if(countTimer)return;
 countTimer=setTimeout(()=>{
   countTimer=null;
   const n=pendingCount;pendingCount=0;
   queue=queue.catch(()=>{}).then(async()=>{
     const {stats={}}=await chrome.storage.local.get('stats');
     stats.network=(stats.network||0)+n;
     await chrome.storage.local.set({stats});
   });
 },350);
}
const logs=new Map(),flushTimers=new Map();
function forget(tab){
 clearTimeout(flushTimers.get(tab));flushTimers.delete(tab);
 logs.delete(tab);session.remove('log'+tab);
}
chrome.tabs.onRemoved.addListener(async tab=>{
 forget(tab);
 const all=await dnr.getSessionRules();
 const ids=all.filter(r=>r.condition.tabIds?.includes(tab)).map(r=>r.id);
 if(ids.length)await dnr.updateSessionRules({removeRuleIds:ids});
});
chrome.tabs.onUpdated.addListener((tab,info)=>{
 if(info.status==='loading')forget(tab);
});
dnr.onRuleMatchedDebug?.addListener(({rule,request:r})=>{
 if(!staticIds.has(rule.rulesetId)||r.tabId<0)return;
 counted();const tab=r.tabId;
 let origin,host;
 try{host=new URL(r.url).hostname;origin=r.type==='main_frame'?host:new URL(r.initiator).hostname}catch{return}
 if(!host||!origin)return;
 let log=logs.get(tab);
 if(!log){
  const first={count:0,items:[]};log=first;logs.set(tab,first);
  session.get('log'+tab).then(data=>{
    const prev=data['log'+tab];
    if(!prev||logs.get(tab)!==first)return;
    first.count+=prev.count;
    for(const item of prev.items){
      const hit=first.items.find(x=>x.host===item.host&&x.type===item.type&&x.origin===item.origin&&x.list===item.list&&x.id===item.id);
      if(hit)hit.n+=item.n;else if(first.items.length<120)first.items.push(item);
    }
  });
 }
 log.count++;
 const found=log.items.find(x=>x.host===host&&x.type===r.type&&x.origin===origin&&x.list===rule.rulesetId&&x.id===rule.ruleId);
 if(found)found.n++;
 else if(log.items.length<120)log.items.push({host,origin,type:r.type,list:rule.rulesetId,id:rule.ruleId,n:1});
 if(!flushTimers.has(tab))flushTimers.set(tab,setTimeout(()=>{
  flushTimers.delete(tab);session.set({['log'+tab]:log});
 },200));
});
chrome.alarms.onAlarm.addListener(async a=>{
 if(!a.name.startsWith('trial-'))return;
 const tab=Number(a.name.slice(6));
 const rules=await dnr.getSessionRules();await dnr.updateSessionRules({removeRuleIds:rules.filter(r=>r.condition.tabIds?.includes(tab)).map(r=>r.id)});
});
chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
chrome.storage.onChanged.addListener(async(changes,area)=>{
 if(area!=='local'||!(changes.prefs||changes.family||changes.hidden))return;
 if(changes.prefs?.newValue?.sponsor!==changes.prefs?.oldValue?.sponsor)await session.remove('sponsorStatus');
 for(const tab of await chrome.tabs.query({url:['http://*/*','https://*/*']})){
   chrome.tabs.sendMessage(tab.id,'settingsChanged').catch(()=>{});
 }
});
