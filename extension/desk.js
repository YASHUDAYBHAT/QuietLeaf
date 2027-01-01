(()=>{
const el=id=>document.getElementById(id),main=$('main'),nav=$('nav');
const pages={
 overview:['Overview','grid','totals trends providers'],
 protection:['Protection','shield','profiles group4 group5 group6'],
 privacy:['Privacy','lock','privacy limits'],
 video:['YouTube & TV','play','group1 group0 group7 group3 group2'],
 websites:['Websites','globe','websites custom'],
 filters:['Filters','sliders','filters healthCard'],
 family:['Family','heart','familyPanel'],
 settings:['Settings','grid','appearance'],
 support:['Support','coffee','support credits']
};
const sections=[...document.querySelectorAll('[data-group]')];
sections.forEach((s,i)=>{s.id='group'+i;main.append(s)});
$('footer').id='credits';
const navlinks={},choices=[],themes=['forest','midnight','oled','arctic','sunset','system','custom'];
for(const [key,[label,icon,ids]] of Object.entries(pages)){
 const a=document.createElement('a');a.href='#'+key;a.append(QL.icon(icon),label);nav.append(a);navlinks[key]=a;
 a.onclick=()=>{document.body.classList.remove('menu');if(location.hash===a.hash)show()};
 choices.push([label,key]);
 for(const id of ids.split(' ')){
  const s=el(id);s.dataset.page=key;
  for(const n of s.querySelectorAll('label,button,h2,h3')){
   if(n.textContent.trim())choices.push([n.textContent.trim(),key,n])
  }
 }
}
function show(){
 const hash=location.hash.slice(1);
 const key=Object.hasOwn(pages,hash)?hash:({familyPanel:'family',controls:'protection',custom:'websites',trends:'overview'})[hash]||'overview';
 const [name,,ids]=pages[key];el('title').textContent=key==='overview'?'Protection overview':name;
 el('crumb').textContent=name;document.title='QuietLeaf · '+name;
 for(const [k,a] of Object.entries(navlinks))if(k===key)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 for(const s of main.querySelectorAll('[data-page]'))s.hidden=s.dataset.page!==key;
 for(const id of ids.split(' '))main.append(el(id));
 document.body.classList.remove('menu');window.scrollTo(0,0);
 if(hash==='custom')el('custom').classList.add('reveal')
}
window.addEventListener('hashchange',show);show();
el('menu').onclick=()=>document.body.classList.toggle('menu');
const button=(text,fn)=>{const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b};
async function refreshUI(){
 const {skin,dark,expert=false,prefs={},accent='#aff397'}=await store.get(['skin','dark','expert','prefs','accent']);
 const theme=skin||(dark?'midnight':'forest');el('badge').textContent=(prefs.level||'balanced')+'  ↗';
 el('accent').value=accent;el('colour').hidden=theme!=='custom';
 for(const b of el('skins').children)b.setAttribute('aria-pressed',b.dataset.skin===theme);
 document.body.classList.toggle('expert',expert);
 el('simple').setAttribute('aria-pressed',!expert);el('expert').setAttribute('aria-pressed',expert);
 el('theme').title='Appearance • '+theme;
}
for(const k of themes){
 const b=button(k==='oled'?'OLED black':k[0].toUpperCase()+k.slice(1),()=>store.set({skin:k}));b.dataset.skin=k;el('skins').append(b)
}
el('accent').onchange=e=>store.set({accent:e.target.value});
el('simple').onclick=()=>store.set({expert:false});el('expert').onclick=()=>store.set({expert:true});
el('theme').onclick=()=>store.set({skin:document.documentElement.dataset.skin==='forest'?'midnight':'forest'});
chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.skin||c.accent||c.prefs||c.expert))refreshUI()});refreshUI();
const applyProfile=async k=>{
 try{await QL.profile(k);if(k==='Family')location.hash='family';note(k+' profile applied. Refresh open sites.');return true}catch(e){note(e.message);return false}
};
for(const k of Object.keys(QL.profiles))el('choices').append(button(k,()=>applyProfile(k)));
const palette=el('palette'),search=el('search');
function results(){
 el('results').replaceChildren();
 const items=choices.filter(([name])=>name.toLowerCase().includes(search.value.trim().toLowerCase())).slice(0,15);
 if(!items.length)el('results').textContent='No matching settings';
 for(const [name,key,n] of items){
 const b=button(name,()=>{
  palette.close();location.hash=key;show();
  if(n){if(n.closest('#custom'))el('custom').classList.add('reveal');setTimeout(()=>{n.scrollIntoView({block:'center'});n.tabIndex=-1;n.focus();n.classList.add('found');setTimeout(()=>n.classList.remove('found'),1400)},50)}
 });el('results').append(b)
 }}
el('find').onclick=()=>{search.value='';results();palette.showModal();search.focus()};
search.oninput=results;el('close').onclick=()=>palette.close();
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();el('find').click()}
 if(e.key==='Escape')document.body.classList.remove('menu');
 if(e.key==='Enter'&&document.activeElement===search)el('results').firstElementChild?.click()
});
const tour=document.createElement('dialog');tour.setAttribute('aria-label','Welcome guide');document.body.append(tour);
let step=0,chosen='Everyday';
function draw(){
 tour.replaceChildren();const image=document.createElement('img');image.src='leaf128.png';image.width=72;image.alt='';
 const h=document.createElement('h2'),p=document.createElement('p'),tag=document.createElement('div');tag.className='eyebrow';tag.textContent='STEP '+(step+1)+' OF 3';
 h.textContent=['Welcome to QuietLeaf','Choose your profile','Keep QuietLeaf handy'][step];
 p.textContent=['Block unwanted requests with local filters. Optional services stay off until you enable them.','Everyday is recommended. Profiles adjust global preferences. Family opens PIN setup.','Open the browser’s Extensions menu and pin QuietLeaf. Use the shield to pause a site or the dashboard to change settings.'][step];
 tour.append(image,tag,h,p);
 if(step===1){
 const rail=document.createElement('div');rail.className='rail';
 for(const k of Object.keys(QL.profiles)){const b=button(k,()=>{chosen=k;draw()});b.setAttribute('aria-pressed',chosen===k);rail.append(b)}
 tour.append(rail)
 }
 const b=button(['Get started','Apply profile','Open dashboard'][step],async()=>{
 if(step===1&&!await applyProfile(chosen)){p.textContent='Check the Family lock or filter settings before continuing.';return}
 if(step===2){tour.close();location.hash=chosen==='Family'?'family':'overview';return}
 step++;draw()
 });b.className='primary';tour.append(b,button('Close',()=>tour.close()))
}
tour.onclose=()=>{if(location.hash==='#welcome')location.hash='overview'};
el('tour').onclick=()=>{step=0;draw();tour.showModal()};if(location.hash==='#welcome')el('tour').click();
})();
