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
  const rules = await net.getDynamicRules();
  const paused = rules.find(r=>host===domain(r)||host.endsWith('.'+domain(r)));
  $('host').textContent = host || 'Open a website to change its settings.';
  $('state').textContent = !host?'Site unavailable':paused?'Blocking paused':'Ad blocking on';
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
  b.onclick=()=>{
    if(paused) return change({removeRuleIds:[paused.id]});
    const id=Math.max(100,...rules.map(r=>r.id))+1;
    return change({addRules:[{id,priority:10,action:{type:'allowAllRequests'},condition:{requestDomains:[host],resourceTypes:['main_frame']}}]});
  };
}
function fail(e){$('error').textContent=e.message}
async function change(update){
  $('error').textContent='';
  document.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{await net.updateDynamicRules(update)}catch(e){fail(e)}
  await render().catch(fail);
}
render().catch(fail);


