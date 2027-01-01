(()=>{
 const el=id=>document.getElementById(id),net=chrome.declarativeNetRequest;
 let days=7,total=0,rows=[];
 async function chart(){
 const {stats={}}=await store.get('stats'),companies={};
 rows=[];total=0;el('plot').replaceChildren();
 for(let i=days-1;i>=0;i--){
  const date=new Date(Date.now()-i*86400000).toISOString().slice(0,10),d=stats.days?.[date]||{};
  rows.push({date,actions:d.actions||0,popups:d.popup||0,warnings:d.warnings||0,sponsors:d.sponsor||0});
  total+=d.actions||0;
  for(const [name,count] of Object.entries(d.companies||{}))companies[name]=(companies[name]||0)+count
 }
 const bars=days===1?Array.from({length:24},(_,i)=>({date:String(i).padStart(2,'0')+':00 UTC',actions:stats.days?.[rows[0].date]?.actionHours?.[i]||0})):rows;
 const max=Math.max(1,...bars.map(x=>x.actions));
 for(const d of bars){
  const b=document.createElement('button');b.style.height=(d.actions?6+94*d.actions/max:3)+'%';b.classList.toggle('zero',!d.actions);b.title=d.date+' · '+d.actions+(d.actions===1?' action':' actions');b.setAttribute('aria-label',b.title);
  b.onclick=b.onfocus=b.onmouseenter=()=>el('detail').textContent=days===1?b.title:b.title+' · '+d.popups+' popups · '+d.warnings+' warnings · '+d.sponsors+' sponsor skips';
  el('plot').append(b)
 }
 el('ticks').replaceChildren();
 for(const [i,d] of bars.entries()){
 const tag=document.createElement('span');
 tag.textContent=days===7?new Date(d.date+'T12:00:00Z').toLocaleDateString('en',{weekday:'short',timeZone:'UTC'}):i%5===0?d.date.slice(days===1?0:-2,days===1?2:undefined):'';
 el('ticks').append(tag)
 }
 el('plot').children[days===1?new Date().getUTCHours():days-1].onclick();
 el('summary').textContent=total.toLocaleString()+(total===1?' action · ':' actions · ')+rows[0].date+' — '+rows.at(-1).date;
 const ranked=Object.entries(companies).sort((a,b)=>b[1]-a[1]).slice(0,6);
 el('companies').replaceChildren();
 if(!ranked.length)el('companies').textContent='Detailed network counts are unavailable in this build.';
 for(const [name,n] of ranked){
 const line=document.createElement('div'),bar=document.createElement('progress');
 line.textContent=name+' · '+n.toLocaleString();bar.max=ranked[0][1];bar.value=n;line.append(bar);el('companies').append(line)
 }
  document.querySelectorAll('[data-days]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.days===days))
 }
 document.querySelectorAll('[data-days]').forEach(b=>b.onclick=()=>{days=+b.dataset.days;chart()});
 function save(blob,name){const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 el('report').onclick=()=>save(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}),'QuietLeaf.json');
 el('card').onclick=()=>{
 const c=document.createElement('canvas');c.width=1200;c.height=630;const g=c.getContext('2d');
 g.fillStyle='#103d36';g.fillRect(0,0,1200,630);g.fillStyle='#bafa96';g.font='bold 38px Arial';g.fillText('QuietLeaf   /   '+days+' DAY REPORT',76,98);
 g.font='120px Georgia';g.fillText(total.toLocaleString(),76,270);g.fillStyle='white';g.font='42px Arial';g.fillText('protection actions',80,338);
 const max=Math.max(1,...rows.map(d=>d.actions));rows.forEach((r,i)=>g.fillRect(80+1040*i/days,550,1040/days-8,-5-135*r.actions/max));c.toBlob(b=>save(b,'QuietLeaf.png'))
 };
 async function sites(){
 const tabs=await chrome.tabs.query({});el('sites').replaceChildren();
 for(const t of tabs){
 if(t.incognito||!/^https?:/.test(t.url))continue;
 const b=document.createElement('button');b.textContent=new URL(t.url).hostname;
 b.onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL('tools.html#'+t.id)});el('sites').append(b)
 }}
 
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
 if(level){await QL.setMode(level)
 }else{const on=(await net.getEnabledRulesets()).includes(list);await net.updateEnabledRulesets({[on?'disableRulesetIds':'enableRulesetIds']:[list]})}
 await store.set({optionalLists:(await net.getEnabledRulesets()).filter(id=>['finger','mail','videoStrict'].includes(id))});await mode()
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
 let timer;
 chrome.storage.onChanged.addListener((changes,area)=>{
 if(changes.stats)chart();if(changes.prefs)mode();
 if(area==='session'&&!el('websites').hidden&&!timer)timer=setTimeout(()=>{timer=null;sites()},650)
 });
 window.addEventListener('focus',()=>{if(!el('websites').hidden)sites()});window.addEventListener('hashchange',()=>{if(location.hash==='#websites')sites()});chart();if(location.hash==='#websites')sites();mode();origins()
})();
