const $=s=>document.querySelector(s),store=chrome.storage.local;
const groups=[
 ['Streaming websites','Optional seeking requires Skip Ad controls enabled and a separate buffered ad clip. It can interrupt playback. Reload after changing.',{stream:'Use available Skip Ad controls',streamSeek:'Experimental • shorten separate streaming ad clips'}],
 ['YouTube studio','Player settings apply without restarting playback. Resume stores up to 50 video IDs and positions locally for 30 days. Explicit time links and playlists take priority.',{cinema:'Cinema • hide sidebar, comments and end cards',blur:'Blur thumbnails until hover',spam:'Hide suspected scam comments',volume:'Remember volume',speed:'Remember playback speed',resume:'Resume videos on this device'}],
 ['Performance and playback','Opening ads are shortened only when the separate clip is buffered. Turn this off to avoid opening seeks. Mid-roll protection has its own setting. Turn off SponsorBlock too if you want no sponsor skips. Low power checks page changes less frequently.',{eco:'Low power for older PCs',openingAds:'Shorten buffered YouTube opening ads',gentle:'Avoid YouTube mid-roll seeking (recommended)',senior:'Larger warnings and settings for seniors',student:'Student Mode • hide Shorts, feeds, recommendations and Up Next'}],
 ['Quiet Mode','Choose what to hide when Quiet Mode is on. QuietLeaf cancels supported Up Next countdowns without changing your YouTube account settings.',{quiet:'Enable Quiet Mode',shorts:'Hide Shorts shelves and links',comments:'Hide YouTube comments',related:'Hide recommendations and end screens',extras:'Hide shopping panels and end cards',autoplay:'Cancel YouTube Up Next countdowns',notifications:'Dismiss new notification requests'}],
 ['Sponsored placements','Uses local placement and label checks on supported search, social and shopping sites. Updates open pages automatically.',{placements:'Filter sponsored cards'}],
 ['Everyday protection','These controls work independently of Quiet Mode. Pause a site in the popup if sign-in or payments break.',{cookies:'Reject optional cookies on supported banners',popups:'Block scripted popups without a recent click',redirects:'Guard against cross-site meta refresh redirects'}],
 ['Site controls','Live changes stay on. Disable automatic refresh to apply remaining changes on your next visit. Scam warnings use local clues and can be wrong. Family Mode overrides weaker popup and scam settings.',{autoRefresh:'Smart Auto-Apply · refresh safe pages when needed',scam:'Scam Shield',news:'Hide known newsletter overlays',social:'Hide social widgets',clean:'Remove common tracking tags from links',india:'Indian Sites Pack'}],
 ['SponsorBlock','Optional. Sends the first four hex characters of a hashed YouTube video ID to sponsor.ajay.app. The provider sees your IP and may infer the video. Uses community timestamps to skip sponsor segments once per visit.',{sponsor:'Skip creator sponsorships on YouTube'}]];
let timeout;
function note(s){$('output').textContent=s;clearTimeout(timeout);timeout=setTimeout(()=>$('output').textContent='',3500)}
async function refresh(){
 const {prefs={},stats={},hidden={}}=await store.get(['prefs','stats','hidden']);
 for(const input of document.querySelectorAll('label input'))input.checked=(['strict','ghost','fortress'].includes(prefs.level)&&['popups','redirects','clean'].includes(input.id))?true:prefs[input.id]??(input.id==='openingAds'?prefs.gentle!==true:!['streamSeek','quiet','sponsor','news','cinema','blur','spam','volume','speed','resume','eco','senior','student'].includes(input.id));
 document.body.classList.toggle('large',!!prefs.senior);
 $('#numbers').replaceChildren();
 for(const [label,value] of [['Requests blocked',stats.network],['Skip clicks',stats.skip],['Sponsor skips',stats.sponsor],['Cookie rejects',stats.cookies],['Popup blocks',stats.popup],['Prompt dismissals',stats.notice],['Scam warnings',stats.warnings],['Ad rule hits',stats.ads],['Privacy rule hits',stats.privacy]]){
 const div=document.createElement('div'),b=document.createElement('strong');b.textContent=(value||0).toLocaleString();div.append(b,label);$('#numbers').append(div)}
 $('#saved').replaceChildren();
 for(const [host,list] of Object.entries(hidden)){const b=document.createElement('button');b.textContent=host;b.onclick=()=>{$('#host').value=host;$('#css').value=list.join('\n')};$('#saved').append(b)}
}
for(const [title,desc,items] of groups){
 const section=document.createElement('section');
 section.dataset.group=title;section.innerHTML='<h2>'+title+'</h2><p>'+desc+'</p>';
 for(const [id,text] of Object.entries(items)){
 const label=document.createElement('label'),input=document.createElement('input');input.id=id;input.type='checkbox';label.title=desc;label.append(text,input);section.append(label);
 input.onchange=async()=>{
 const val=input.checked;
 if(!await unlocked()){await refresh();return note('Unlock Family Mode first.')}
 note(await chrome.runtime.sendMessage({type:'setOption',key:id,value:val})?'Settings applied ✓':'Could not save settings')
 }}
 $('#controls').append(section)
}
$('form').onsubmit=async e=>{
 e.preventDefault();if(!await unlocked())return note("Unlock Family Mode first.");const host=$('#host').value.trim().toLowerCase(),list=$('#css').value.split('\n').map(s=>s.trim()).filter(Boolean);
 if(!/^[a-z0-9.-]+\.[a-z0-9-]+$/.test(host)||list.some(s=>/[{}]/.test(s)||!CSS.supports('selector('+s+')')))return note('Check the hostname and selectors.');
 const {hidden={}}=await store.get('hidden');if(list.length)hidden[host]=list;else delete hidden[host];await store.set({hidden});note('Site rules saved');
};
$('#reset').onclick=async()=>{if(await unlocked())await chrome.runtime.sendMessage('resetCounters')};
async function status(){
 const {prefs={}}=await store.get('prefs');
 const {sponsorStatus}=await chrome.storage.session.get('sponsorStatus');
 $('#sponsorState').textContent='SponsorBlock • '+(!prefs.sponsor?'Off':sponsorStatus||'Ready for a YouTube video');
}
status();
chrome.storage.onChanged.addListener((changes,area)=>{
 if(area==='local'&&(changes.prefs||changes.stats||changes.hidden))refresh();
 if(changes.prefs||changes.sponsorStatus)status()
});refresh().then(familyPanel);
setInterval(async()=>{if(!await unlocked()){
 if(document.getElementById('pin').hidden)await familyPanel();
 document.querySelectorAll('main input,main button,main textarea').forEach(n=>{if(!n.closest('#familyPanel'))n.disabled=true})}},10000);

chrome.declarativeNetRequest.getEnabledRulesets().then(ids=>{
 const missing=chrome.runtime.getManifest().declarative_net_request.rule_resources.filter(r=>r.enabled&&!ids.includes(r.id));
 $('#health').textContent=missing.length?'Inactive filter groups • '+missing.map(r=>r.id).join(', '):ids.length+' filter groups active';
}).catch(()=>$('#health').textContent='Filter status unavailable');
async function updateLabel(){
 const {autoLists,updateText,previousList,updateHistory=[]}=await store.get(['autoLists','updateText','previousList','updateHistory']);
 $('#rollback').hidden=!previousList;
 $('#history').textContent=updateHistory.join(' • ')||'No completed checks yet';
 $('#autoRules').textContent=autoLists?'Disable weekly updates':'Enable weekly updates';
 $('#syncStatus').textContent=updateText||'Using bundled lists';
}
for(const id of ['autoRules','syncRules'])$('#'+id).onclick=async()=>{
 if(!await unlocked())return;
 const {autoLists}=await store.get('autoLists');
 $('#syncStatus').textContent='Checking…';
 const text=await chrome.runtime.sendMessage({type:'updateLists',action:id==='syncRules'?'now':autoLists?'off':'on'});
 await updateLabel();if(text)$('#syncStatus').textContent=text
};
updateLabel();

$('#rollback').onclick=async()=>{
 if(!await unlocked()||!confirm('Restore the previous filter snapshot and pause weekly checks?'))return;
 const result=await chrome.runtime.sendMessage({type:'updateLists',action:'rollback'});await updateLabel();note(result||'Restore failed')
};
