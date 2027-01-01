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
  $('matches').textContent=host&&data?data.count+' blocked request events':'';
  $('tools').disabled=!host;
  const {playbackSites=[]}=await chrome.storage.local.get('playbackSites');
  const passive=playbackSites.includes(host),videoControl=$('passive');
  videoControl.disabled=!host||!!paused;
  videoControl.textContent=passive?'Restore automatic player controls':'Leave this site’s player untouched';
  videoControl.onclick=async()=>{
   if(!host||!await unlocked())return fail(Error('Unlock Family Mode first.'));
   await chrome.storage.local.set({playbackSites:passive?playbackSites.filter(h=>h!==host):[...playbackSites,host]});
   await render();$('error').textContent='Saved for this host. Applies on next page load.'
  };
  const {networkSites=[],family,prefs:sitePrefs={}}=await chrome.storage.local.get(['networkSites','family','prefs']);
  const globalBasic=sitePrefs.level==='basic',basic=globalBasic||networkSites.includes(host),control=$('networkOnly');
  control.disabled=!host||!!paused||!!family||globalBasic;
  control.textContent=family?'Family protection active':globalBasic?'Basic active · Change in dashboard':basic?'Restore page filtering':'Use network rules only';
  control.title='For this exact host. Applies on your next page load.';
  control.onclick=async()=>{
    if(!host||family||!await unlocked())return;
    await chrome.storage.local.set({networkSites:basic?networkSites.filter(h=>h!==host):[...networkSites,host]});
    await render();$('error').textContent='Saved. Applies on the next page load.';
  };
  $('state').textContent = !host?'Site unavailable':paused?'Blocking paused':basic&&!family?'Network only':'Ad blocking on';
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
  b.textContent=!host?'No website selected':paused?'Resume on '+domain(paused):'Pause on this site';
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
  try{await net.updateDynamicRules(update);const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(tab?.id&&/^https?:/.test(tab.url))await chrome.tabs.reload(tab.id)}catch(e){fail(e)}
  await render().catch(fail);
}
render().catch(fail);



async function mode(){
 const {prefs={}}=await chrome.storage.local.get('prefs');
 $('focus').textContent='Quiet Mode · '+(prefs.quiet?'On':'Off');
 $('focus').setAttribute('aria-pressed',String(!!prefs.quiet));
 $('focus').onclick=async()=>{if(!await unlocked())return fail(Error('Unlock Family Mode in Settings.'));await chrome.storage.local.set({prefs:{...prefs,quiet:!prefs.quiet}});await mode()};
}
$('dash').onclick=()=>chrome.runtime.openOptionsPage();
mode();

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
