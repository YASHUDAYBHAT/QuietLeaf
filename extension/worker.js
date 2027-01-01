const defaults={gentle:true,quiet:false,shorts:true,comments:true,related:true,autoplay:true,notifications:true,popups:true,redirects:true,cookies:true,sponsor:false,extras:true};
let queue=Promise.resolve();
async function limitedText(response,limit){
 const reader=response.body.getReader();
 const decoder=new TextDecoder('utf-8',{fatal:true});
 let size=0,text='';
 try{
   if(Number(response.headers.get('content-length'))>limit)throw Error('Download too large');
   while(true){
     const {value,done}=await reader.read();
     if(done)return text+decoder.decode();
     size+=value.byteLength;
     if(size>limit)throw Error('Download too large');
     text+=decoder.decode(value,{stream:true});
   }
 }catch(e){await reader.cancel().catch(()=>{});throw e}
 finally{reader.releaseLock()}
}
async function handle(msg,sender){
  if(sender.id!==chrome.runtime.id||!msg||!sender.url)return null;
  if(sender.tab?.incognito&&['record','pick','undoPick','sponsor','readMedia','writeMedia'].includes(msg.type))return null;
  if(['popup.html','dashboard.html','tools.html'].some(p=>sender.url.split('#')[0]===chrome.runtime.getURL(p))){
    if(msg.type==='applySite'&&typeof msg.host==='string'&&/^[a-z0-9.-]+$/i.test(msg.host))return applySettings([msg.host],true,!!msg.sub);
    if(msg.type==='setOption'&&/^[a-z][A-Za-z]{1,30}$/.test(msg.key)&&typeof msg.value==='boolean'){
      return prefWrites=prefWrites.catch(()=>{}).then(async()=>{
        if(!await mayChange())return false;
        const {prefs={}}=await chrome.storage.local.get('prefs');
        await chrome.storage.local.set({prefs:{...prefs,...(msg.value&&['shorts','related','comments'].includes(msg.key)?{quiet:true}:{}),[msg.key]:msg.value}});
        return true
      })
    }
  }
  if(msg.type==='updateLists'&&['now','off','on','rollback'].includes(msg.action)&&sender.url===chrome.runtime.getURL('dashboard.html'))return syncRules(msg.action);
  if(msg.type==='pick'||msg.type==='undoPick')return pickRule(msg,sender);
  const url=new URL(sender.url);if(msg.type==='readMedia'||msg.type==='writeMedia'){mediaQueue=mediaQueue.catch(()=>{}).then(()=>media(msg,sender));return mediaQueue}
  if(msg==='resetCounters'&&sender.url===chrome.runtime.getURL('dashboard.html')){
    clearTimeout(countTimer);countTimer=null;pendingCount=0;pendingAds=0;pendingPrivacy=0;pendingCompanies={};
    queue=queue.catch(()=>{}).then(()=>chrome.storage.local.remove('stats'));
    return queue;
  }
  if(msg==='frameControl'){
    if(!sender.tab?.url||!/^https?:/.test(sender.tab.url)||url.protocol!=='https:')return false;
    const hosts=[url.hostname,new URL(sender.tab.url).hostname];
    const [rules,{prefs={},networkSites=[],playbackSites=[]}]=await Promise.all([
      chrome.declarativeNetRequest.getDynamicRules(),chrome.storage.local.get(['prefs','networkSites','playbackSites'])]);
    if(prefs.level==='basic'||prefs.stream===false||prefs.disabled)return false;
    return !hosts.some(host=>networkSites.includes(host)||playbackSites.includes(host)||
      rules.some(r=>r.action.type==='allowAllRequests'&&r.condition.requestDomains?.some(d=>host===d||host.endsWith('.'+d))));
  }
  if(msg==='enabled'||msg==='config'){
    const rules=await chrome.declarativeNetRequest.getDynamicRules();
    const paused=rules.some(r=>r.action.type==="allowAllRequests"&&r.condition.requestDomains?.some(d=>url.hostname===d||url.hostname.endsWith('.'+d)));
    if(msg==='enabled')return !paused;
    if(paused)return null;
    const {prefs={},hidden={},family,playbackSites=[],picked={},networkSites=[]}=await chrome.storage.local.get(['prefs','hidden','family','picked','networkSites','playbackSites']);
    if(!family&&(prefs.level==='basic'||networkSites.includes(url.hostname)))return null;
    
    
    return {...defaults,openingAds:prefs.gentle!==true,...prefs,...(sender.tab?.incognito?{sponsor:false,resume:false,speed:false,volume:false}:{}),passive:playbackSites.includes(url.hostname),picked:picked[url.hostname]||[],siteCSS:prefs.level==='fortress'?await siteRules(url.hostname):[],...(['fortress','strict','ghost'].includes(prefs.level)?{clean:true,redirects:true,popups:true}:{}),...(prefs?.student?{quiet:true,shorts:true,related:true,autoplay:true}:{}),...(prefs?.senior?{scam:true}:{}),...(family?{family:true,popups:true,redirects:true,notifications:true,scam:true}:{}),selectors:hidden[url.hostname]||[]};
  }
  if(msg.type==='record'&&['cookies','popup','redirect','skip','sponsor','notice','warnings'].includes(msg.key)){
    queue=queue.catch(()=>{}).then(async()=>{
      const {stats={}}=await chrome.storage.local.get('stats');
      const day=bucket(stats);
      day[msg.key]=(day[msg.key]||0)+1;
      day.actions=(day.actions||0)+1;
      day.actionHours??=Array(24).fill(0);day.actionHours[new Date().getUTCHours()]++;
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
    return JSON.parse(await limitedText(r,1048576)).find(v=>v.videoID===msg.id)?.segments?.filter(s=>s.category==='sponsor'&&s.actionType==='skip').map(s=>s.segment).filter(a=>Array.isArray(a)&&a.length===2&&a.every(Number.isFinite)&&a[0]>=0&&a[1]>a[0]&&a[1]-a[0]<900).slice(0,100)||[];
  }
}
chrome.runtime.onMessage.addListener((m,s,r)=>{handle(m,s).catch(()=>null).then(result=>{
 if(!s.tab?.incognito&&m?.type==='sponsor'&&s.url?.startsWith('https://www.youtube.com/')){
  session.set({sponsorStatus:!Array.isArray(result)?'Lookup failed':result.length?result.length+(result.length===1?' sponsor segment':' sponsor segments')+' found on last lookup':'No sponsor segments on last lookup'});
 }
 r(result)
});return true});

// Only retain hostname, type and rule references for this open tab.
// No paths, query strings or request bodies are written to storage.
const dnr=chrome.declarativeNetRequest,session=chrome.storage.session;
const staticIds=new Set(['ads','light','threat','extra','strict','ghost','finger','mail','easylist','easyprivacy','fortress','fresh']);
let pendingCount=0, countTimer;
let pendingAds=0,pendingPrivacy=0,pendingCompanies={};
function bucket(s){
 const date=new Date().toISOString().slice(0,10);
 const days=s.days??={};
 for(const k of Object.keys(days))if(Date.now()-Date.parse(k)>366*86400000)delete days[k];
 return days[date]??={};
}
const providers={'Google':['doubleclick.net','google-analytics.com','googletagmanager.com','googlesyndication.com'],'Meta':['connect.facebook.net','pixel.facebook.com'],'Microsoft':['clarity.ms','bat.bing.com','events.data.microsoft.com'],'Sentry':['sentry.io','sentry-cdn.com','getsentry.com'],'Bugsnag':['bugsnag.com'],'TikTok':['analytics.tiktok.com'],'LinkedIn':['ads.linkedin.com','snap.licdn.com'],'Hotjar':['hotjar.com']};
function counted(rule,r){
 const host=new URL(r.url).hostname;
 for(const [name,domains] of Object.entries(providers))if(domains.some(d=>host===d||host.endsWith('.'+d))){pendingCompanies[name]=(pendingCompanies[name]||0)+1;break}

 if((rule.rulesetId==='easylist'||rule.rulesetId==='ads'&&rule.ruleId<34)||rule.rulesetId==='extra'&&[5,6,7].includes(rule.ruleId))pendingAds++;
 if(rule.rulesetId==='ads'&&rule.ruleId>=34||['strict','ghost','finger','mail','easyprivacy'].includes(rule.rulesetId)||rule.rulesetId==='extra'&&[4,8].includes(rule.ruleId))pendingPrivacy++;
 pendingCount++;
 if(countTimer)return;
 countTimer=setTimeout(()=>{
   countTimer=null;
   const n=pendingCount,companies=pendingCompanies,ads=pendingAds,privacy=pendingPrivacy;pendingCount=0;pendingAds=0;pendingPrivacy=0;pendingCompanies={};
   queue=queue.catch(()=>{}).then(async()=>{
     const {stats={}}=await chrome.storage.local.get('stats');
     stats.network=(stats.network||0)+n;
     stats.ads=(stats.ads||0)+ads;stats.privacy=(stats.privacy||0)+privacy;
     const day=bucket(stats);day.hours??=Array(24).fill(0);day.hours[new Date().getUTCHours()]+=n;day.network=(day.network||0)+n;
     day.companies??={};
     for(const [k,v] of Object.entries(companies))day.companies[k]=(day.companies[k]||0)+v;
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
 if(rule.rulesetId==='_dynamic'&&rule.ruleId>=1&&rule.ruleId<=90)rule={...rule,rulesetId:'fresh'};
 if(!staticIds.has(rule.rulesetId)||r.tabId<0)return;
 counted(rule,r);const tab=r.tabId;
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

async function applySettings(domains,refresh,sub=false){
 const {prefs={}}=await chrome.storage.local.get('prefs');
 const tabs=await chrome.tabs.query({url:['http://*/*','https://*/*']});
 await Promise.all(tabs.map(async t=>{
  if(!t.url||t.discarded||t.pendingUrl)return;
  const host=new URL(t.url).hostname;
  if(domains&&!domains.some(h=>host===h||sub&&host.endsWith('.'+h)))return;
  await chrome.tabs.sendMessage(t.id,{type:'recheckPlayer'}).catch(()=>{});
    await chrome.tabs.sendMessage(t.id,{type:'smartApply',url:t.url,refresh,auto:prefs.autoRefresh!==false},{frameId:0}).catch(()=>{});
 }))
}
chrome.storage.onChanged.addListener(async(changes,area)=>{
 if(area!=='local')return;
 const {prefs,networkSites,playbackSites,hidden}=changes;
 if(prefs?.newValue?.sponsor!==prefs?.oldValue?.sponsor)await session.remove('sponsorStatus');
 if(prefs||changes.family){
  const keys=['level','scam','spam','gentle','openingAds','eco','student'];
  return applySettings(null,keys.some(k=>prefs?.oldValue?.[k]!==prefs?.newValue?.[k]))
 }
 for(const c of [networkSites,playbackSites])if(c){
  const a=c.oldValue||[],b=c.newValue||[];
  await applySettings([...a,...b].filter(h=>a.includes(h)!==b.includes(h)),true)
 }
 if(hidden)await applySettings(Object.keys({...hidden.oldValue,...hidden.newValue}),false)
});
let prefWrites=Promise.resolve();
let mediaQueue=Promise.resolve();
async function media(m,s){
 const u=new URL(s.url);
 if(s.frameId!==0||u.origin!=='https://www.youtube.com'||s.tab.incognito)return;
 const page=new URL((await chrome.tabs.get(s.tab.id)).url);
 if(page.origin!==u.origin||page.pathname!='/watch'||page.searchParams.get('v')!==m.video||!/^[-\w]{11}$/.test(m.video))return;
 const {prefs={},positions={},audio={}}=await chrome.storage.local.get(['prefs','positions','audio']);
 if(m.type==='readMedia'){
  const entry=positions[m.video];
  return {speed:prefs.speed?audio.speed:null,volume:prefs.volume?audio.volume:null,time:prefs.resume&&entry?.date>Date.now()-2592000000?entry.time:null}
 }
 const change={};
 if(prefs.resume&&Number.isFinite(m.time)){
   delete positions[m.video];
   if(m.time>10&&m.time<86400)positions[m.video]={time:m.time,date:Date.now()};
   while(Object.keys(positions).length>50)delete positions[Object.keys(positions)[0]];
   change.positions=positions;
 }
 if(prefs.speed&&m.speed>=.25&&m.speed<=4){audio.speed=m.speed;change.audio=audio}
 if(prefs.volume&&m.volume>=0&&m.volume<=1){audio.volume=m.volume;change.audio=audio}
 if(Object.keys(change).length)await chrome.storage.local.set(change);
}
chrome.alarms.get('maintenance').then(a=>{if(!a)chrome.alarms.create('maintenance',{periodInMinutes:1440})});
chrome.runtime.onInstalled.addListener(async()=>{
 const {prefs={},optionalLists=[]}=await chrome.storage.local.get(['prefs','optionalLists']);
 const ids=optionalLists.filter(k=>['mail','finger'].includes(k));
 if(['strict','ghost','fortress'].includes(prefs.level))ids.push('strict');
 if(['ghost','fortress'].includes(prefs.level))ids.push('ghost');if(prefs.level==='fortress')ids.push('fortress');
 if(ids.length)await chrome.declarativeNetRequest.updateEnabledRulesets({enableRulesetIds:ids});
});
chrome.alarms.onAlarm.addListener(async a=>{
 if(a.name!=='maintenance')return;
 const {cleanup=[],positions={}}=await chrome.storage.local.get(['cleanup','positions']);
 for(const [key,val] of Object.entries(positions))if(val.date<Date.now()-2592000000)delete positions[key];
 await chrome.storage.local.set({positions});
 if(!cleanup.length||!await chrome.permissions.contains({permissions:['browsingData']}))return;
 const tabs=await chrome.tabs.query({});
 if(tabs.some(t=>!t.url||t.pendingUrl))return;
 for(const origin of cleanup){
 if(!/^https:\/\/[a-z0-9.-]+$/.test(origin)||tabs.some(t=>t.url.startsWith(origin+'/')))continue;
 await chrome.browsingData.remove({origins:[origin],since:0},{localStorage:true,indexedDB:true,cacheStorage:true});
 }
});


let sitesPromise;
async function siteRules(host){
 const db=await (sitesPromise??=fetch(chrome.runtime.getURL('sites.json')).then(r=>r.json()).catch(()=>({})));
 const parts=host.split('.'),css=[];
 for(let i=0;i<parts.length-1;i++){
 const name=parts.slice(i).join('.');
 if(Object.hasOwn(db,name))css.push(...db[name])
 }
 return css;
}
async function mayChange(){
 const {family}=await chrome.storage.local.get('family');
 return !family||(await session.get('until')).until>Date.now()
}
async function pickRule(m,s){
 if(!await mayChange()||!s.tab||s.frameId!==0||!/^https?:/.test(s.url))return false;
 const host=new URL(s.url).hostname;
 if(new URL((await chrome.tabs.get(s.tab.id)).url).hostname!==host)return false;
 const {picked={}}=await chrome.storage.local.get('picked');
 const list=Object.hasOwn(picked,host)?picked[host]:[];
 if(m.type==='undoPick')list.pop();
 else if(typeof m.css==='string'&&m.css.length<600&&!/[{};,]/.test(m.css)&&list.length<50&&CSSsafe(m.css))list.push(m.css);else return false;
 await chrome.storage.local.set({picked:{...picked,[host]:[...new Set(list)]}});return list
}
function CSSsafe(s){return s.split(' > ').every(t=>/^(?:#[a-zA-Z][\w-]*|[a-z][\w-]*:nth-of-type\([1-9]\d*\))$/.test(t))}
importScripts('updates.js');

chrome.runtime.onInstalled.addListener(info=>{
 if(info.reason==='install')chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html#welcome')})
});

// Chrome maintains the page counter independently of worker sleep.
async function setupToolbarCount(){
 await Promise.all([
  chrome.action.setBadgeBackgroundColor({color:'#25C7B2'}),
  chrome.action.setBadgeTextColor({color:'#082D29'}),
  chrome.declarativeNetRequest.setExtensionActionOptions({displayActionCountAsBadgeText:true})
 ]);
}
chrome.runtime.onInstalled.addListener(setupToolbarCount);
chrome.runtime.onStartup.addListener(setupToolbarCount);
