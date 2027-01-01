let syncing=Promise.resolve();
async function update(mode){
 if(mode!=='alarm'&&!await mayChange())return 'Unlock Family Mode first';
 const storage=chrome.storage.local;
 if(mode==='rollback'){
  const {previousList}=await storage.get('previousList');
  if(!previousList)return 'No previous filter snapshot';
  const current=(await dnr.getDynamicRules()).filter(r=>r.id<=90&&r.action.type==='block');
  await dnr.updateDynamicRules({removeRuleIds:current.map(r=>r.id),addRules:previousList.rules});
  await chrome.alarms.clear('listRefresh');
  await storage.set({autoLists:false,updateVersions:previousList.versions,updateText:'Previous filters restored • weekly checks paused'});
  await storage.remove('previousList');return 'Previous filters restored • weekly checks paused'
 }
 const {autoLists=false,updateVersions={}}=await storage.get(['autoLists','updateVersions']);
 if(mode==='off'){
 const existing=await dnr.getDynamicRules();
 await dnr.updateDynamicRules({removeRuleIds:existing.filter(r=>r.id<=90&&r.action.type==='block').map(r=>r.id)});
 await storage.remove('previousList');await chrome.alarms.clear('listRefresh');await storage.set({autoLists:false,updateText:'Updates off • bundled filters active'});return 'Off'
 }
 if(mode==='on'){
 await storage.set({autoLists:true});await chrome.alarms.create('listRefresh',{periodInMinutes:10080})
 }else if(!autoLists)return 'Enable weekly checks first';
 try{
 const versions={},domains=new Set(),skip=new Set();
 const sources=['easylist','easyprivacy'];
 const lists=await Promise.all(sources.map(async name=>{
 const r=await fetch('https://easylist.to/easylist/'+name+'.txt',{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('Source unavailable');
 const text=await limitedText(r,15000000),version=Number(text.match(/^! Version: (\d{12})/m)?.[1]);
 if(!text.startsWith('[Adblock Plus')||text.length>15000000||text.length<300000||!version||version<(updateVersions[name]||0)||!text.slice(0,250).toLowerCase().includes('! title: '+name))throw Error('Invalid list or older version');
 return {name,version,text}
 }));
 for(const {name,version,text} of lists){
 versions[name]=version;
 for(const line of text.split(/\r?\n/)){
 if(line.startsWith('@@')||line.includes('badfilter')){
 for(const h of line.match(/[a-z0-9-]+(?:\.[a-z0-9-]+)+/g)||[])skip.add(h);continue
 }
 const match=/^\|\|((?:[a-z0-9][a-z0-9-]{0,62}\.)+[a-z]{2,24})\^(?:\$third-party)?$/.exec(line);
 if(match&&match[1].length<160&&!match[1].includes('-.'))domains.add(match[1]);
 }
 }
 const known=new Set();
 for(const name of ['filters','threat','ads','extra','easylist','easyprivacy']){
 const rs=await (await fetch(chrome.runtime.getURL(name+'.json'))).json();
 for(const r of rs)for(const h of r.condition.requestDomains||[])known.add(h)
 }
 const fresh=[];
 const platformHosts=new Set(['googlevideo.com','youtube.com','youtube-nocookie.com','ytimg.com','google.com','amazon.com','amazonvideo.com','cloudfront.net','akamaihd.net','akamaized.net','nflxvideo.net','nflxso.net']);
 for(const script of chrome.runtime.getManifest().content_scripts){
  if(script.js.includes('stream.js'))for(const pattern of script.matches)platformHosts.add(new URL(pattern.replace('*.','')).hostname)
 }
 const parents=new Set();
 for(const h of skip){
  const labels=h.split('.');
  for(let i=1;i<labels.length-2;i++)parents.add(labels.slice(i).join('.'))
 }
 for(const h of domains){
 const parts=h.split('.');
 if(parents.has(h)||parts.length<3||!/(adserver|adtech|ads[.-]|[.-]ads|track|analytics|pixel|telemetry|adservice|adverts)/.test(h))continue;
 if(parts.some((x,i)=>{const s=parts.slice(i).join('.');return known.has(s)||skip.has(s)||platformHosts.has(s)}))continue;
 fresh.push(h)
 }
 if(!fresh.length)throw Error('No usable additions');
 if(fresh.length>2500)throw Error('Unusually large update');
 fresh.sort();
 const addRules=[];
 for(let i=0;i<fresh.length;i+=350)addRules.push({id:1+addRules.length,priority:1,action:{type:'block'},condition:{domainType:'thirdParty',requestDomains:fresh.slice(i,i+350),resourceTypes:['image','script','ping','xmlhttprequest']}});
 const old=(await dnr.getDynamicRules()).filter(r=>r.id<=90);
 if(old.some(r=>r.action.type!=='block'))throw Error('Rule ID conflict');
 const key=rules=>JSON.stringify([...rules].sort((a,b)=>a.id-b.id).map(r=>[r.id,r.priority??1,r.action.type,r.condition.domainType,[...(r.condition.resourceTypes||[])].sort(),[...(r.condition.requestDomains||[])].sort(),Object.keys(r.condition).sort()]));
 const changed=key(old)!==key(addRules);
 if(changed)await dnr.updateDynamicRules({removeRuleIds:old.map(r=>r.id),addRules});
 try{
 const actual=(await dnr.getDynamicRules()).filter(r=>r.id<=90).sort((a,b)=>a.id-b.id);

 if(actual.length!==addRules.length||key(actual)!==key(addRules))throw Error('Verification failed');
 const updateText='Checked '+new Date().toLocaleDateString()+' • '+fresh.length+' additional domains';
 const {updateHistory=[]}=await storage.get('updateHistory');
 await storage.set({updateText,updateVersions:versions,updateHistory:[updateText,...updateHistory].slice(0,8),...(changed?{previousList:{rules:old,versions:updateVersions}}:{})});return updateText
 }catch(error){
 if(changed)await dnr.updateDynamicRules({removeRuleIds:addRules.map(r=>r.id),addRules:old});throw error
 }
 }catch(e){const updateText='Kept previous filters • '+e.message;await storage.set({updateText});return updateText}
}
function syncRules(action){return syncing=syncing.catch(()=>{}).then(()=>update(action))}
chrome.alarms.onAlarm.addListener(a=>{if(a.name==='listRefresh')syncRules('alarm')});
chrome.storage.local.get('autoLists').then(async s=>{if(s.autoLists&&!await chrome.alarms.get('listRefresh'))await chrome.alarms.create('listRefresh',{periodInMinutes:10080})});
