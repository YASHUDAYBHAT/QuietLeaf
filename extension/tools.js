const el=id=>document.getElementById(id), net=chrome.declarativeNetRequest;
const tab=Number(location.hash.slice(1));
let site,items=[],trial=[],groups=[],remaining=[],cursor=0,phase='',busy=false,expires;
const tempID=tab;
const text=s=>el('status').textContent=s;
const display=(node,s,tag='p')=>{const n=document.createElement(tag);n.textContent=s;node.append(n);return n};
const btn=(node,s,fn)=>{const b=display(node,s,'button');b.onclick=async()=>{if(busy)return;busy=true;try{await fn()}catch(e){text(e.message)}finally{busy=false}};return b};
async function current(){
 const t=await chrome.tabs.get(tab);
 if(!/^https?:/.test(t.url)||site&&new URL(t.url).hostname!==site)throw Error('The original site is no longer open. Open Site tools again.');
 return t;
}
const allowed=x=>x.list!=='threat'&&x.origin===site&&x.type!=='main_frame'&&/^[a-z0-9.-]+$/i.test(x.host);
const match=x=>({initiatorDomains:[site],regexFilter:'^https?://'+x.host.replaceAll('.','\\.')+'[:/]',resourceTypes:[x.type]});
const refs={
 ads:['QuietLeaf Ads','Advertising provider. Its requests may load ads or measure views.','विज्ञापन सेवा। यह विज्ञापन दिखा सकती है या व्यू गिन सकती है।'],
 fortress:['Fortress','Optional advertising or analytics filter.','वैकल्पिक विज्ञापन फ़िल्टर।'],
 fresh:['List updates','New third-party advertising or tracking domain.','नई ट्रैकिंग सेवा।'],
 easylist:['EasyList subset','Advertising domain or YouTube ad request.','विज्ञापन अनुरोध।'],
 easyprivacy:['EasyPrivacy subset','Third-party tracking or measurement endpoint.','ट्रैकिंग अनुरोध।'],
 light:['HaGeZi Multi LIGHT','Listed for ads, analytics, tracking or other unwanted activity. The exact purpose is unknown.','विज्ञापन, ट्रैकिंग या अन्य अवांछित गतिविधि की सूची में है। सटीक उद्देश्य अज्ञात है।'],
 threat:['HaGeZi TIF mini','A threat feed flagged this domain. It may host phishing or harmful software.','खतरे की सूची में शामिल है। यह फ़िशिंग या हानिकारक सॉफ़्टवेयर से जुड़ा हो सकता है।'],
 strict:['Strict','Social pixel or telemetry endpoint.','ट्रैकिंग सेवा।'],
 ghost:['Ghost','Third-party beacon or analytics endpoint.','ट्रैकिंग सेवा।'],
 mail:['Mail','Possible email tracking pixel.','ईमेल पिक्सेल।'],
 finger:['Fingerprint','Device identification provider.','डिवाइस पहचान।'],
 extra:['QuietLeaf Extras','A mining service or embedded social widget.','क्रिप्टो माइनिंग सेवा या सोशल विजेट।']
};
async function requireAccess(){
 if(!await unlocked())throw Error('Family Mode is locked. Unlock in Settings.');
 await current();
}
async function save(xs){
 await requireAccess();
 const rules=await net.getDynamicRules();let id=Math.max(10000,...rules.map(r=>r.id))+1;
 const addRules=xs.filter(x=>allowed(x)&&!rules.some(r=>JSON.stringify(r.condition)===JSON.stringify(match(x)))).map(x=>({id:id++,priority:5,action:{type:'allow'},condition:match(x)}));
 if(addRules.length)await net.updateDynamicRules({addRules});
 await saved();
}
async function saved(){
 const list=el('saved');list.replaceChildren();
 for(const r of await net.getDynamicRules()){
  if(!r.condition.initiatorDomains?.includes(site))continue;
  const n=display(list,r.condition.regexFilter.replaceAll('\\','').split('//').pop().split('[')[0]+' · '+r.condition.resourceTypes.join(', '));
  btn(n,'Remove',async()=>{await requireAccess();await net.updateDynamicRules({removeRuleIds:[r.id]});await saved();await chrome.runtime.sendMessage({type:'applySite',host:site});text('Settings applied ✓')});
 }
 if(!list.childElementCount)display(list,'No saved request exceptions.');
}
function explain(){
 const list=el('requests');list.replaceChildren();
 for(const x of items){
  const n=document.createElement('details');list.append(n);
  display(n,x.host+' · '+x.type+' × '+x.n,'summary');
  const ref=refs[x.list];const hi=el('lang').value==='hi';
  if(x.list==='extra'&&x.id>=4)display(n,x.id===4||x.id===8?(hi?'यह सेवा गतिविधि या त्रुटि रिपोर्ट प्राप्त कर सकती है।':'This third party can receive activity or error reports.'):(hi?'विज्ञापन स्क्रिप्ट।':'Script matching an advertising path.'));
  else if(x.list==='extra')display(n,x.id===1?(hi?'यह सेवा क्रिप्टो माइनिंग के लिए आपके प्रोसेसर का इस्तेमाल कर सकती है।':'This service can use your processor to mine cryptocurrency.'):(hi?'यह सोशल मीडिया विजेट दूसरी साइट पर आपकी गतिविधि देख सकता है।':'This social widget can share your visit with its provider.'));
  else display(n,ref[hi?2:1]);
  display(n,ref[0]+' · #'+x.id+' · '+x.origin);
  if(allowed(x))btn(n,hi?'इस होस्ट और प्रकार को अनुमति दें':'Allow this host and type',async()=>{await save([x]);await chrome.runtime.sendMessage({type:'applySite',host:site});text('Settings applied ✓')});
  else display(n,'No exception available for a threat or a different frame origin.');
 }
}
async function update(){
 const t=await current();site=new URL(t.url).hostname;el('site').textContent=site;
 const key='log'+tab,info=(await chrome.storage.session.get(key))[key];
 items=info?.items||[];
 el('total').textContent=info?info.count+' matched request events. First 120 unique entries shown.':'No match records in this tab. Reload after installing. Detailed records require an unpacked build.';
 explain();await saved()
}
async function reset(){
 clearTimeout(expires);
 const ids=(await net.getSessionRules()).filter(r=>r.condition.tabIds?.includes(tab)).map(r=>r.id);
 if(ids.length)await net.updateSessionRules({removeRuleIds:ids});
 await chrome.alarms.clear('trial-'+tempID);
}
async function testRules(xs){
 await requireAccess();await reset();
 const conditions=xs?xs.map(match):[{initiatorDomains:[site],excludedResourceTypes:['main_frame']}];
 const used=new Set((await net.getSessionRules()).map(r=>r.id));let serial=0;
 const next=()=>{while(used.has(++serial)){}return serial};
 const addRules=conditions.map((c,i)=>({id:next(),priority:6,action:{type:'allow'},condition:{...c,tabIds:[tab]}}));
 await chrome.alarms.create('trial-'+tempID,{when:Date.now()+120000});
 await net.updateSessionRules({addRules});
 expires=setTimeout(async()=>{await reset();idle();text('Trial expired. Reload to restore filtering.')},120000);
}
function idle(){
 phase='';const n=el('trial');n.replaceChildren();
 btn(n,'Start repair',async()=>{
  await requireAccess();await update();
  const candidates=items.filter(allowed);
  groups=[...new Set(candidates.map(x=>x.list))].map(l=>candidates.filter(x=>x.list===l));
  if(!groups.length)return text('No eligible requests recorded. Try a page refresh first.');
  if(groups.length>1)groups.push(candidates);
  phase='group';await ask(groups.shift());
 });
}
async function ask(xs){
 trial=xs;await testRules(xs);await chrome.tabs.reload(tab);
 const n=el('trial');n.replaceChildren();
 display(n,'Is it working now?','h3');
 display(n,'Temporarily allowing '+xs.length+' host/type pair(s) from '+[...new Set(xs.map(x=>refs[x.list][0]))].join(' + ')+'. '+xs.map(x=>x.host+' ('+x.type+')').join(', '));
 btn(n,'Yes',()=>answer(true));btn(n,'No',()=>answer(false));btn(n,'Stop',async()=>{await reset();idle();await chrome.tabs.reload(tab)});
 text('Check the site, then return here.');await chrome.tabs.update(tab,{active:true});
}
async function answer(ok){
 await requireAccess();
 if(phase==='group'){
  if(!ok){
   if(groups.length)return ask(groups.shift());
   await reset();idle();text('No group fixed it. No exception saved.');return chrome.tabs.reload(tab);
  }
  remaining=trial;cursor=0;phase='reduce';
 }else if(ok)remaining=trial;else cursor++;
 if(remaining.length>1&&cursor<remaining.length)return ask(remaining.filter((_,i)=>i!==cursor));
 await reset();const n=el('trial');n.replaceChildren();
 display(n,'Smallest set found by removing one request pair at a time: '+remaining.map(x=>x.host+' / '+x.type).join(', '));
 btn(n,'Save exception',async()=>{await save(remaining);idle();text('Saved for this site.');await chrome.tabs.reload(tab)});
 btn(n,'Discard',async()=>{idle();await chrome.tabs.reload(tab)});
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function sample(){
 await current();await chrome.tabs.reload(tab);
 for(let i=0;i<60;i++){
  await sleep(500);
  if((await current()).status!=='complete')continue;
  const data=await chrome.tabs.sendMessage(tab,'measure').catch(()=>null);
  if(!data)continue;
  await sleep(400);
  const key='log'+tab;
  data.requests=net.onRuleMatchedDebug?((await chrome.storage.session.get(key))[key]?.count||0):null;
  return data;
 }
 throw Error('Page timing unavailable. No savings calculated.');
}
async function compare(){
 if(phase||busy)return text('Finish the active test first.');
 if((await net.getDynamicRules()).some(r=>r.action.type==='allowAllRequests'&&r.condition.requestDomains.some(h=>site===h||site.endsWith('.'+h))))return text('Resume blocking before comparing.');
 busy=true;el('table').replaceChildren();
 try{
  await testRules(null);text('Measuring the first load…');
  const a=await sample();await reset();text('Measuring with filters restored…');const b=await sample();
  if(a.host!==b.host||a.path!==b.path)throw Error('Page changed. Comparison discarded.');
  const table=document.createElement('table');el('table').append(table);
  for(const row of [['Metric','Before','After','After − before'],...Object.entries({ms:'Load (ms)',bytes:'Visible bytes',entries:'Resource entries',requests:'Blocked events'}).map(([k,n])=>[n,a[k],b[k],a[k]==null?null:b[k]-a[k]])]){
   const tr=document.createElement('tr');table.append(tr);for(const x of row)display(tr,x??'—','td');
  }
  await update();text('Two observed loads. Results are not estimates.');
 }catch(e){text(e.message)}finally{await reset();busy=false}
}
el('lang').onchange=explain;el('back').onclick=()=>chrome.tabs.update(tab,{active:true});
el('refresh').onclick=()=>update().catch(e=>text(e.message));el('compare').onclick=compare;
idle();update().catch(e=>text(e.message));
