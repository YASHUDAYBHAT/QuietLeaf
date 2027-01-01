(()=>{
 const el=id=>document.getElementById(id),net=chrome.declarativeNetRequest;
 let days=7,total=0,rows=[];
 async function chart(){
 const {stats={}}=await store.get('stats'),companies={};
 rows=[];total=0;el('plot').replaceChildren();
 for(let i=days-1;i>=0;i--){
  const date=new Date(Date.now()-i*86400000).toISOString().slice(0,10),d=stats.days?.[date]||{};
  rows.push({date,network:d.network||0,popups:d.popup||0,warnings:d.warnings||0,sponsors:d.sponsor||0});
  total+=d.network||0;
  for(const [name,count] of Object.entries(d.companies||{}))companies[name]=(companies[name]||0)+count
 }
 const bars=days===1?Array.from({length:24},(_,i)=>({date:String(i).padStart(2,'0')+':00 UTC',network:stats.days?.[rows[0].date]?.hours?.[i]||0})):rows;
 const max=Math.max(1,...bars.map(x=>x.network));
 for(const d of bars){
  const b=document.createElement('button');b.style.height=(5+95*d.network/max)+'%';b.title=d.date+' · '+d.network+' requests';b.setAttribute('aria-label',b.title);
  b.onclick=b.onfocus=b.onmouseenter=()=>el('detail').textContent=days===1?b.title:b.title+' · '+d.popups+' popups · '+d.warnings+' warnings · '+d.sponsors+' sponsor skips';
  el('plot').append(b)
 }
 el('plot').children[days===1?new Date().getUTCHours():days-1].onclick();
 el('summary').textContent=total.toLocaleString()+' blocked · '+rows[0].date+' — '+rows.at(-1).date;
 el('companies').textContent=Object.entries(companies).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>k+' '+v).join('   •   ')||'No recognized provider matches yet';
 document.querySelectorAll('[data-days]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.days===days))
 }
 document.querySelectorAll('[data-days]').forEach(b=>b.onclick=()=>{days=+b.dataset.days;chart()});
 function save(blob,name){const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 el('report').onclick=()=>save(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}),'QuietLeaf.json');
 el('card').onclick=()=>{
 const c=document.createElement('canvas');c.width=1200;c.height=630;const g=c.getContext('2d');
 g.fillStyle='#103d36';g.fillRect(0,0,1200,630);g.fillStyle='#bafa96';g.font='bold 38px Arial';g.fillText('QuietLeaf   /   '+days+' DAY REPORT',76,98);
 g.font='120px Georgia';g.fillText(total.toLocaleString(),76,270);g.fillStyle='white';g.font='42px Arial';g.fillText('network requests blocked',80,338);
 const max=Math.max(1,...rows.map(d=>d.network));rows.forEach((r,i)=>g.fillRect(80+1040*i/days,550,1040/days-8,-5-135*r.network/max));c.toBlob(b=>save(b,'QuietLeaf.png'))
 };
 async function sites(){
 const tabs=await chrome.tabs.query({}),logs=await chrome.storage.session.get(null);el('sites').replaceChildren();
 for(const t of tabs){
 if(!/^https?:/.test(t.url))continue;
 const b=document.createElement('button');b.textContent=new URL(t.url).hostname+' · '+(logs['log'+t.id]?.count||0);
 b.onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('tools.html#'+t.id)});el('sites').append(b)
 }}
 const levels={basic:[],balanced:[],strict:['strict'],ghost:['strict','ghost'],fortress:['strict','ghost','fortress']};
 async function mode(){
 const {prefs={}}=await store.get('prefs');const ids=await net.getEnabledRulesets(),active=prefs.level==='basic'?'basic':ids.includes('fortress')?'fortress':ids.includes('ghost')?'ghost':ids.includes('strict')?'strict':'balanced';
 el('level').textContent='Active • '+active.toUpperCase();
 for(const b of document.querySelectorAll('[data-mode],[data-list]'))b.setAttribute('aria-pressed',b.dataset.mode?active===b.dataset.mode:ids.includes(b.dataset.list));
 el('health').textContent=ids.length+' active groups · '+['light','ads','extra','threat','easylist','easyprivacy'].filter(x=>!ids.includes(x)).length+' missing core groups'
 }
 for(const b of document.querySelectorAll('[data-mode],[data-list]'))b.onclick=async()=>{
 if(!await unlocked())return;
 const {mode:level,list}=b.dataset;
 try{
 if(level){
 if(level==='basic'&&(await store.get('family')).family)return note('Disable Family Mode first.');
 await net.updateEnabledRulesets({enableRulesetIds:levels[level],disableRulesetIds:levels.fortress.filter(x=>!levels[level].includes(x))});
 const {prefs={},family}=await store.get(['prefs','family']);if(family&&level==='basic'){note('Family Mode keeps page protections active.');await mode();return}await store.set({prefs:{...prefs,level}})
 }else{const on=(await net.getEnabledRulesets()).includes(list);await net.updateEnabledRulesets({[on?'disableRulesetIds':'enableRulesetIds']:[list]})}
 await store.set({optionalLists:(await net.getEnabledRulesets()).filter(id=>['finger','mail'].includes(id))});await mode()
 }catch(e){note(e.message)}
 };
 async function origins(){
 const {cleanup=[]}=await store.get('cleanup');el('origins').replaceChildren();
 for(const site of cleanup){const b=document.createElement('button');b.textContent='Remove '+site;b.onclick=async()=>{if(await unlocked()){await store.set({cleanup:cleanup.filter(x=>x!==site)});origins()}};el('origins').append(b)}
 }
 el('addOrigin').onclick=async()=>{
 const site=el('origin').value.trim().toLowerCase().replace(/\/$/,'');
 if(!/^https:\/\/[a-z0-9.-]+$/.test(site))return note('Enter only an HTTPS origin');
 if(!confirm('Delete stored site data daily for '+site+'? This can erase unsynced work.'))return;
 if(!await chrome.permissions.request({permissions:['browsingData']})||!await unlocked())return;
 const {cleanup=[]}=await store.get('cleanup');await store.set({cleanup:[...new Set([...cleanup,site])]});origins()
 };
 el('erase').onclick=async()=>{if(await unlocked()){await store.remove(['positions','audio']);note('Playback data cleared')}};
 el('theme').onclick=()=>store.set({dark:document.body.classList.toggle('dark')});
 store.get('dark').then(x=>document.body.classList.toggle('dark',!!x.dark));
 let timer;
 chrome.storage.onChanged.addListener((changes,area)=>{
 if(changes.stats)chart();
 if(area==='session'&&!timer)timer=setTimeout(()=>{timer=null;sites()},650)
 });
 window.addEventListener('focus',sites);chart();sites();mode();origins()
})();
