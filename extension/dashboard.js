const $=s=>document.querySelector(s),store=chrome.storage.local;
const groups=[
 ['Quiet Mode','Choose what to hide when Quiet Mode is on. QuietLeaf cancels supported Up Next countdowns without changing your YouTube account settings.',{quiet:'Enable Quiet Mode',shorts:'Hide Shorts shelves and links',comments:'Hide YouTube comments',related:'Hide recommendations and end screens',extras:'Hide shopping panels and end cards',autoplay:'Cancel YouTube Up Next countdowns',notifications:'Dismiss new notification requests'}],
 ['Everyday protection','These controls work independently of Quiet Mode. Pause a site in the popup if sign-in or payments break.',{cookies:'Reject optional cookies on supported banners',popups:'Block scripted popups without a recent click',redirects:'Guard against cross-site meta refresh redirects'}],
 ['Site controls','Reload open pages after changing protection. Scam warnings use local clues and can be wrong. Family Mode overrides weaker popup and scam settings.',{scam:'Scam Shield',news:'Hide known newsletter overlays',social:'Hide social widgets',clean:'Remove common tracking tags from links',india:'Indian Sites Pack'}],
 ['SponsorBlock','Optional. Sends the first four hex characters of a hashed YouTube video ID to sponsor.ajay.app. The provider sees your IP and may infer the video. Uses community timestamps to skip sponsor segments once per visit.',{sponsor:'Skip creator sponsorships on YouTube'}]];
let timeout;
function note(s){$('output').textContent=s;clearTimeout(timeout);timeout=setTimeout(()=>$('output').textContent='',3500)}
async function refresh(){
 const {prefs={},stats={},hidden={}}=await store.get(['prefs','stats','hidden']);
 for(const input of document.querySelectorAll('label input'))input.checked=prefs[input.id]??!['quiet','sponsor','news'].includes(input.id);
 $('#numbers').replaceChildren();
 for(const [label,value] of [['Est. saved',Math.round(stats.seconds||0)+'s'],['Ads shortened',stats.skip],['Sponsors',stats.sponsor],['Cookie rejects',stats.cookies],['Popup blocks',stats.popup],['Prompt dismissals',stats.notice]]){
 const div=document.createElement('div'),b=document.createElement('strong');b.textContent=value||0;div.append(b,label);$('#numbers').append(div)}
 $('#saved').replaceChildren();
 for(const [host,list] of Object.entries(hidden)){const b=document.createElement('button');b.textContent=host;b.onclick=()=>{$('#host').value=host;$('#css').value=list.join('\n')};$('#saved').append(b)}
}
for(const [title,desc,items] of groups){
 const section=document.createElement('section');
 section.dataset.group=title;section.innerHTML='<h2>'+title+'</h2><p>'+desc+'</p>';
 for(const [id,text] of Object.entries(items)){
 const label=document.createElement('label'),input=document.createElement('input');input.id=id;input.type='checkbox';label.append(text,input);section.append(label);
 input.onchange=async()=>{
 const val=input.checked;
 if(!await unlocked()){await refresh();return note('Unlock Family Mode first.')}
 const {prefs={}}=await store.get('prefs');await store.set({prefs:{...prefs,[id]:val}});note('Saved. Reload open pages for all changes.')
 }}
 $('#controls').append(section)
}
$('form').onsubmit=async e=>{
 e.preventDefault();if(!await unlocked())return note("Unlock Family Mode first.");const host=$('#host').value.trim().toLowerCase(),list=$('#css').value.split('\n').map(s=>s.trim()).filter(Boolean);
 if(!/^[a-z0-9.-]+\.[a-z0-9-]+$/.test(host)||list.some(s=>/[{}]/.test(s)||!CSS.supports('selector('+s+')')))return note('Check the hostname and selectors.');
 const {hidden={}}=await store.get('hidden');if(list.length)hidden[host]=list;else delete hidden[host];await store.set({hidden});note('Site rules saved');
};
$('#reset').onclick=async()=>{if(await unlocked())await store.remove('stats')};
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local')refresh()});refresh().then(familyPanel);
setInterval(async()=>{if(!await unlocked()){
 if(document.getElementById('pin').hidden)await familyPanel();
 document.querySelectorAll('main input,main button,main textarea').forEach(n=>{if(!n.closest('#familyPanel'))n.disabled=true})}},10000);
