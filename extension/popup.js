const $ = id => document.getElementById(id);
const net = chrome.declarativeNetRequest;
if (/^https:\/\/(www\.)?(buymeacoffee\.com|ko-fi\.com)\/[\w.-]+\/?$/i.test(supportURL)) {
  $('tip').href = supportURL;
  $('tip').hidden = false;
}
const domain = rule => rule.condition.requestDomains[0];
async function render(){
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  const host = /^https?:/.test(tab?.url) ? new URL(tab.url).hostname : '';
  const rules = (await net.getDynamicRules()).filter(r=>r.action.type==='allowAllRequests');
  const paused = rules.find(r=>host===domain(r)||host.endsWith('.'+domain(r)));
  $('host').textContent = host || 'Open a website to change its settings.';
  const key='log'+tab.id;
  const data=(await chrome.storage.session.get(key))[key];
  paintActivity(data);
  $('yt').hidden=host!=='www.youtube.com';
  $('tools').disabled=!host;
  const {playbackSites=[]}=await chrome.storage.local.get('playbackSites');
  const passive=playbackSites.includes(host),videoControl=$('passive');
  videoControl.disabled=!host||!!paused;
  videoControl.textContent=passive?'Restore automatic player controls':'Leave this site’s player untouched';
  videoControl.onclick=async()=>{
   if(!host||!await unlocked())return fail(Error('Unlock Family Mode first.'));
   await chrome.storage.local.set({playbackSites:passive?playbackSites.filter(h=>h!==host):[...playbackSites,host]});
   await render();$('error').textContent='Settings applied ✓'
  };
  const {networkSites=[],family,prefs:sitePrefs={}}=await chrome.storage.local.get(['networkSites','family','prefs']);
  const globalBasic=sitePrefs.level==='basic',basic=globalBasic||networkSites.includes(host),control=$('networkOnly');
  control.disabled=!host||!!paused||!!family||globalBasic;
  control.textContent=family?'Family protection active':globalBasic?'Basic active · Change in dashboard':basic?'Restore page filtering':'Use network rules only';
  control.title='For this exact host. Busy pages keep their current session.';
  control.onclick=async()=>{
    if(!host||family||!await unlocked())return;
    await chrome.storage.local.set({networkSites:basic?networkSites.filter(h=>h!==host):[...networkSites,host]});
    await render();$('error').textContent='Settings applied ✓';
  };
  $('state').textContent = !host?'Site unavailable':paused?'Blocking paused':basic&&!family?'Network only':'Protected';
  $('count').textContent = 'Paused sites ('+rules.length+')';
  $('list').replaceChildren();
  for(const rule of rules){
    const b=document.createElement('button');
    b.textContent='Resume on '+domain(rule);
    b.onclick=()=>change({removeRuleIds:[rule.id]});
    $('list').append(b);
  }
  const b=$('toggle');
  b.disabled=!host;
  b.title=!host?'No website selected':paused?'Resume on '+domain(paused):'Pause on this site and its subdomains � refreshes safe pages';
  b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(!!host&&!paused));
  $('hero').classList.toggle('off',!!paused||!host);
  $('playStatus').textContent=paused?'Site paused':basic&&!family?'Network filtering only':passive?'Player controls suspended':'Player controls available';
  $('matches').textContent=paused?'Threat filters stay on':'';
  b.onclick=async()=>{
    if(paused) return change({removeRuleIds:[paused.id]});
    const id=Math.max(100,...(await net.getDynamicRules()).map(r=>r.id))+1;
    return change({addRules:[{id,priority:10,action:{type:'allowAllRequests'},condition:{requestDomains:[host],resourceTypes:['main_frame']}}]});
  };
}
function fail(e){$('error').textContent=e.message}
async function change(update){
  $('error').textContent='';
  if(!await unlocked())return fail(Error('Unlock Family Mode in Settings.'));
  document.querySelectorAll('#toggle,#list button').forEach(b=>b.disabled=true);
  try{
    const rule=update.addRules?.[0]||(await net.getDynamicRules()).find(r=>update.removeRuleIds?.includes(r.id));
    await net.updateDynamicRules(update);
    if(rule)await chrome.runtime.sendMessage({type:'applySite',host:domain(rule),sub:true});
    $('error').textContent='Settings applied ✓'}catch(e){fail(e)}
  await render().catch(fail);
}


async function mode(){
 const {prefs={}}=await chrome.storage.local.get('prefs');
 $('focus').textContent='Quiet Mode · '+(prefs.quiet?'On':'Off');
 $('focus').setAttribute('aria-pressed',String(!!prefs.quiet));
 $('focus').onclick=async()=>{if(!await unlocked())return fail(Error('Unlock Family Mode in Settings.'));if(await chrome.runtime.sendMessage({type:'setOption',key:'quiet',value:!prefs.quiet}))$('error').textContent='Settings applied ✓'};
}
$('dash').onclick=()=>chrome.runtime.openOptionsPage();
$('tools').onclick=async()=>{
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!/^https?:/.test(tab.url))return fail(Error('Open a website first.'));
 await chrome.tabs.create({url:chrome.runtime.getURL('tools.html#'+tab.id)});
};


(async()=>{
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(!tab?.id)return;
 const status=await chrome.tabs.sendMessage(tab.id,'compatibilityStatus').catch(()=>null);
 if(!status?.popup&&!status?.video&&!status?.layout)return;
 const banner=document.createElement('p');
 banner.setAttribute('role','status');
 banner.textContent=status.layout?'Additional cosmetic filters paused for this page. Network protection remains active.':status.video?'Playback stalled. Automatic ad controls paused for this video.':'A popup was blocked recently. If sign-in or checkout failed, try Fix My Page before pausing protection.';
 $('host').after(banner);
})();
for(const id of ['pick','undoPick'])$(id).onclick=async()=>{
 if(!await unlocked())return fail(Error('Unlock Family Mode first.'));
 const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
 if(await chrome.tabs.sendMessage(tab.id,id).catch(()=>false))window.close();
 else fail(Error('Enable page filtering and refresh this tab first.'))
};
function paintActivity(log){
 const items=log?.items||[],n=log?.count||0;
 let ads=0,privacy=0,tracked=0;
 for(const x of items){
  tracked+=x.n;
  if((x.list==='easylist'||x.list==='ads'&&x.id<34)||x.list==='extra'&&[5,6,7].includes(x.id))ads+=x.n;
  if(x.list==='ads'&&x.id>=34||['easyprivacy','finger','mail','ghost','strict'].includes(x.list)||x.list==='extra'&&[4,8].includes(x.id))privacy+=x.n
 }
 for(const [id,v] of [['adN',ads],['trN',privacy],['totalN',n]])$(id).textContent=v.toLocaleString();
 const ratio=n?Math.round(100*privacy/n):0;
 const signal=tracked<n?'Partial data':privacy>=10?'High':privacy>=3?'Moderate':'Low';
 $('rating').textContent=n?'Tracking signal • '+signal+'. Low 0–2, moderate 3–9, high 10+ privacy rule hits. This measures blocked activity only. '+ratio+'% of blocked requests. '+(tracked<n?'Partial breakdown. ':'')+'Mixed lists are included in total only.':'No blocked requests recorded in this tab.';
 $('events').replaceChildren();
 for(const x of items.slice(-8).reverse()){const row=document.createElement('div');row.textContent=x.host+' · '+x.n+' × '+x.list;$('events').append(row)}
}
for(const key of Object.keys(QL.levels))$('level').add(new Option(key[0].toUpperCase()+key.slice(1),key));
$('level').onchange=async()=>{try{await QL.setMode($('level').value);await render();$('error').textContent='Settings applied ✓'}catch(e){fail(e);syncQuick()}};
$('settings').onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('dashboard.html#settings')});
const opts={quick:{cookies:'Reject optional cookies',scam:'Scam Shield',eco:'Low power'},videoOptions:{cinema:'Cinema Mode',shorts:'Hide Shorts',related:'Hide recommendations',comments:'Hide comments',volume:'Remember volume',speed:'Remember speed',openingAds:'Shorten buffered opening ads',gentle:'Avoid mid-roll seeking',sponsor:'Skip creator sponsorships'}};
for(const [group,items] of Object.entries(opts))for(const [key,name] of Object.entries(items)){
 const label=document.createElement('label'),b=document.createElement('input');b.type='checkbox';b.dataset.pref=key;
 label.append(name,b);$(group).append(label);
 b.onchange=async()=>{
 const {prefs={}}=await chrome.storage.local.get('prefs');
 if(!await unlocked()){fail(Error('Unlock Family Mode first.'));return syncQuick()}
 if(key==='sponsor'&&b.checked&&!confirm('SponsorBlock sends a short video hash prefix to sponsor.ajay.app, which sees your IP. Enable?'))return syncQuick();
 $('error').textContent=await chrome.runtime.sendMessage({type:'setOption',key,value:b.checked})?'Settings applied ✓':'Could not save settings'
 }
}
async function syncQuick(){
 const {prefs={},family}=await chrome.storage.local.get(['prefs','family']);$('level').value=prefs.level||'balanced';
 for(const b of document.querySelectorAll('[data-pref]')){
 const k=b.dataset.pref;b.disabled=false;
 b.checked=prefs[k]??(k==='openingAds'?prefs.gentle!==true:['cookies','scam','gentle','shorts','related','comments'].includes(k));
 if(['shorts','related','comments'].includes(k))b.checked&&=!!(prefs.quiet||prefs.student);
 if((k==='scam'&&(family||prefs.senior))||(prefs.student&&['shorts','related'].includes(k))){b.checked=true;b.disabled=true}
 }
 await mode()
}
syncQuick();render().catch(fail);
chrome.storage.onChanged.addListener(async(changes,area)=>{
 if(area==='local'&&changes.prefs)syncQuick();
 if(area==='session'){const [t]=await chrome.tabs.query({active:true,currentWindow:true}),change=changes['log'+t?.id];if(change)paintActivity(change.newValue)}
});

