from pathlib import Path
import json,re,shutil
d=Path('q52')
shutil.copytree('q51',d,ignore=shutil.ignore_patterns('_metadata'),dirs_exist_ok=True)
def edit(f,*pairs):
 p=d/f;s=p.read_text()
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
p=d/'manifest.json';m=json.loads(p.read_text());m.update(version='5.2.0',version_name='5.2 beta')
lists=m['declarative_net_request']['rule_resources']
known=set()
for f in ['filters','ads','threat','extra']:
 for item in json.loads((d/(f+'.json')).read_text()):known.update(item['condition'].get('requestDomains',[]))
types=['script','xmlhttprequest','image','ping','sub_frame','stylesheet','font']
def parents(h):
 parts=h.split('.')
 return ['.'.join(parts[i:]) for i in range(len(parts)-1)]
for name in ['easylist','easyprivacy']:
 lines=Path(name+'.txt').read_text(encoding='utf8').splitlines()
 excluded=set()
 for s in lines:
  if s.startswith('@@'):
   for host in re.findall(r'[a-z0-9-]+(?:[.][a-z0-9-]+)+',s.lower()):excluded.update(parents(host))
 found=set()
 for s in lines:
  match=re.fullmatch(r'[|][|]([a-z0-9-]+(?:[.][a-z0-9-]+)*[.][a-z]{2,})\^(?:[$]third-party)?',s)
  if not match:continue
  host=match[1]
  if any(x in known or x in excluded for x in parents(host)):continue
  found.add(host)
 hosts=sorted(h for h in found if not found.intersection(parents(h)[1:]))
 rules=[dict(id=i//400+1,priority=1,action=dict(type='block'),condition=dict(requestDomains=hosts[i:i+400],domainType='thirdParty',resourceTypes=types)) for i in range(0,len(hosts),400)]
 if name=='easylist':
  for s in ['||youtube.com/pagead/','||youtube.com/youtubei/v1/player/ad_break']:
   if s in lines:rules.append(dict(id=len(rules)+1,priority=1,action=dict(type='block'),condition=dict(urlFilter=s,resourceTypes=['xmlhttprequest','ping','image','script'],initiatorDomains=['youtube.com'])))
 (d/(name+'.json')).write_text(json.dumps(rules,separators=(',',':')))
 lists.append(dict(id=name,enabled=True,path=name+'.json'))
 with (d/'NOTICE.txt').open('a') as f:f.write('\nThe EasyList authors (https://easylist.to/) • https://easylist.to/easylist/'+name+'.txt • '+lines[1]+' • '+lines[5]+'\nQuietLeaf subset under CC BY-SA 3.0 https://creativecommons.org/licenses/by-sa/3.0/ — selected plain domains narrowed to third-party subresources, deduplicated and grouped, plus selected YouTube ad paths from EasyList. No endorsement implied.\n')
 print(name,len(hosts),len(rules),hosts[:2]);known.update(hosts)
p.write_text(json.dumps(m,indent=2))
edit('worker.js',("'strict','ghost','finger','mail']);","'strict','ghost','finger','mail','easylist','easyprivacy']);"),("rule.rulesetId==='ads'","['ads','easylist'].includes(rule.rulesetId)"),("['strict','ghost','finger','mail'].includes(rule.rulesetId)","['strict','ghost','finger','mail','easyprivacy'].includes(rule.rulesetId)"),("const {prefs={},hidden={},family}=await chrome.storage.local.get(['prefs','hidden','family']);","""const {prefs={},hidden={},family,networkSites=[]}=await chrome.storage.local.get(['prefs','hidden','family','networkSites']);
    if(!family&&networkSites.includes(url.hostname))return null;"""))
edit('tools.js',(" light:['HaGeZi", """ easylist:['EasyList subset','Advertising domain or YouTube ad request.','विज्ञापन अनुरोध।'],
 easyprivacy:['EasyPrivacy subset','Third-party tracking or measurement endpoint.','ट्रैकिंग अनुरोध।'],
 light:['HaGeZi"""))
edit('popup.html',('5.1 beta','5.2 beta'),('<button id="focus"', '<button id="networkOnly" style="margin-bottom:8px" disabled>Checking filters…</button><button id="focus"'))
edit('dashboard.html',('5.1 beta','5.2 beta'),('Network filters include','Includes <a href="https://easylist.to/">EasyList and EasyPrivacy</a> subsets under CC BY-SA 3.0. Network filters include'))
edit('reports.js',("['light','ads','extra','threat']","['light','ads','extra','threat','easylist','easyprivacy']"))
edit('popup.js',("  $('tools').disabled=!host;", """  $('tools').disabled=!host;
  const {networkSites=[],family}=await chrome.storage.local.get(['networkSites','family']);
  const basic=networkSites.includes(host),control=$('networkOnly');
  control.disabled=!host||!!paused||!!family;
  control.textContent=family?'Family protection active':basic?'Restore page filtering':'Use network rules only';
  control.title='For this exact host. Applies on your next page load.';
  control.onclick=async()=>{
    if(!host||family||!await unlocked())return;
    await chrome.storage.local.set({networkSites:basic?networkSites.filter(h=>h!==host):[...networkSites,host]});
    await render();$('error').textContent='Saved. Applies on the next page load.';
  };"""),("paused?'Blocking paused':'Ad blocking on'","paused?'Blocking paused':basic&&!family?'Network only':'Ad blocking on'"))
edit('features.js',("const quietLeafConfig = chrome.runtime.sendMessage('config').catch(()=>null);","const quietLeafConfig = globalThis.qlSettings??=chrome.runtime.sendMessage('config').catch(()=>null);"))
edit('youtube.js',("chrome.runtime.sendMessage('config').then","(globalThis.qlSettings??=chrome.runtime.sendMessage('config').catch(()=>null)).then"))
edit('cinema.js',("await chrome.runtime.sendMessage('config')","await globalThis.qlSettings"))
edit('stream.js',("await chrome.runtime.sendMessage('config')","await globalThis.qlSettings"))
