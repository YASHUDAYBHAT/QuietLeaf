from pathlib import Path
import json,re,shutil,collections
d=Path('q6');shutil.copytree('q52',d,ignore=shutil.ignore_patterns('_metadata'),dirs_exist_ok=True)
def edit(f,*pairs):
 p=d/f;s=p.read_text()
 for a,b in pairs:
  assert a in s,a
  s=s.replace(a,b)
 p.write_text(s)
p=d/'manifest.json';m=json.loads(p.read_text());m.update(version='6.0.0',version_name='6.0 beta')
m['content_security_policy']['extension_pages']+=' https://easylist.to'
m['content_scripts'][2]['js'].append('picker.js')
lists=m['declarative_net_request']['rule_resources']
known=set()
for f in lists:
 for r in json.loads((d/f['path']).read_text()):known.update(r['condition'].get('requestDomains',[]))
def suffixes(h):
 s=h.split('.');return ['.'.join(s[i:]) for i in range(len(s)-1)]
domain=r'(?:[a-z0-9][a-z0-9-]*[.])+[a-z]{2,}'
def valid(h):return re.fullmatch(domain,h) and len(h)<160 and all(len(k)<=63 and k[-1]!='-' for k in h.split('.'))
rules=[];cosmetics=collections.defaultdict(set);rejected=set();owners={}
def block(**kw):rules.append(dict(id=len(rules)+1,priority=2,action=dict(type='block'),condition=kw))
sources=['india6','fanboy6','annoy6','base6','easylist','easyprivacy']
lines={n:Path(n+'.txt').read_text(encoding='utf8').splitlines() for n in sources}
avoid=set()
for arr in lines.values():
 for s in arr:
  if s.startswith('@@') or 'badfilter' in s:
   avoid.update(re.findall(domain,s.lower()))
  if '#@#' in s:rejected.add(s.split('#@#')[-1])
for n,arr in lines.items():
 for s in arr:
  if '##' in s and n in ['india6','easylist','fanboy6']:
   h,sel=s.split('##',1)
   if sel in rejected or not re.fullmatch(r'[.#][A-Za-z][\w-]{2,60}',sel,re.ASCII) or not re.search(r'(^[.#]|[-_])(ads?|adverts?|advertisement|sponsored|advertising|adslot|adbox|adbanner|adunit)([-_]|$)',sel,re.I):continue
   for hostname in h.split(','):
    if valid(hostname) and not any(x in hostname for x in ['youtube.com','google.com','amazon.']):cosmetics[hostname].add(sel)
   continue
  if not s.startswith('||'):continue
  pattern,_,options=s[2:].partition('$')
  if options and any(x not in ['third-party','script','image','xmlhttprequest','subdocument','stylesheet','ping'] for x in options.split(',')):continue
  h=pattern.rstrip('^')
  if not pattern.endswith('^') or not valid(h) or any(x in known or x in avoid for x in suffixes(h)):continue
  types=tuple(sorted({'sub_frame' if x=='subdocument' else x for x in options.split(',') if x and x!='third-party'}))
  owners.setdefault((h,types),n)
groups=collections.defaultdict(list)
for (h,types),n in sorted(owners.items()):
 if any((x,()) in owners for x in suffixes(h)[1:]) or (types and (h,()) in owners):continue
 groups[types].append(h)
for types,hosts in groups.items():
 for k in range(0,len(hosts),400):block(requestDomains=hosts[k:k+400],resourceTypes=list(types) or ['script','image','xmlhttprequest','sub_frame','ping','stylesheet'],domainType='thirdParty')
for path in ['/cdn-cgi/rum^','/matomo.php^','/piwik.php^','/wp-content/plugins/google-analytics-for-wordpress/','/wp-content/plugins/insert-headers-and-footers/tracking/','/plausible/api/event^']:
 block(urlFilter=path,domainType='firstParty',resourceTypes=['script','ping','xmlhttprequest','image'])
for h in ['googletagmanager.com','google-analytics.com','doubleclick.net','imasdk.googleapis.com']:
 block(requestDomains=[h],resourceTypes=['script','xmlhttprequest','image','ping'],domainType='thirdParty',excludedInitiatorDomains=['youtube.com','primevideo.com','netflix.com','hotstar.com'])
(d/'fortress.json').write_text(json.dumps(rules,separators=(',',':')))
lists.append(dict(id='fortress',enabled=False,path='fortress.json'))
p.write_text(json.dumps(m,indent=2))
db={h:sorted(ss) for h,ss in cosmetics.items()}
(d/'sites.json').write_text(json.dumps(db,separators=(',',':')))
print(len(rules),sum(map(len,groups.values())),len(db),sum(map(len,db.values())))
with (d/'NOTICE.txt').open('a') as f:f.write("""
Fortress and site rules. Selected, deduplicated third-party host filters and simple ad selectors. Source snapshots and conversion scripts accompany the build.
IndianList and Fanboy's Annoyance List, The EasyList authors, https://easylist.to/pages/licence.html (GPL-3.0)
https://easylist-downloads.adblockplus.org/indianlist.txt
https://easylist.to/easylist/fanboy-annoyance.txt
AdGuard Base and Annoyances, AdguardTeam, GPL-3.0 https://github.com/AdguardTeam/AdguardFilters
https://filters.adtidy.org/extension/chromium/filters/2.txt
https://filters.adtidy.org/extension/chromium/filters/14.txt
EasyList and EasyPrivacy contributions to Fortress and sites.json under GPL-3.0. See GPL-3.txt.
""")
edit('worker.js',("...defaults,...prefs,","...defaults,...prefs,siteCSS:prefs.level==='fortress'?await siteRules(url.hostname):[],"),("'easylist','easyprivacy']);","'easylist','easyprivacy','fortress','fresh']);"),("if(!staticIds.has(rule.rulesetId)","if(rule.rulesetId==='_dynamic'&&rule.ruleId>=1&&rule.ruleId<=90)rule={...rule,rulesetId:'fresh'};\n if(!staticIds.has(rule.rulesetId)"),("['strict','ghost'].includes(prefs.level)","['strict','ghost','fortress'].includes(prefs.level)"),("if(prefs.level==='ghost')ids.push('ghost');","if(['ghost','fortress'].includes(prefs.level))ids.push('ghost');if(prefs.level==='fortress')ids.push('fortress');"))
edit('reports.js',("ghost:['strict','ghost']","ghost:['strict','ghost'],fortress:['strict','ghost','fortress']"),("active=ids.includes('ghost')","active=ids.includes('fortress')?'fortress':ids.includes('ghost')"),("levels.ghost.filter","levels.fortress.filter"))
edit('dashboard.html',('5.2 beta','6.0 beta'),('<button data-mode="ghost">Ghost</button>','<button data-mode="ghost">Ghost</button><button data-mode="fortress">Fortress</button>'),('<p id="level">','<p>Fortress adds site filters, native ad cleanup and first-party analytics rules. If a page breaks, try Balanced.</p><button id="autoRules">Enable weekly list updates</button> <button id="syncRules">Check now</button><p id="syncStatus"></p><p>Optional weekly checks contact easylist.to and disclose your IP. Only plain domain additions are accepted. Turning updates off removes the additions.</p><p id="level">'))
edit('dashboard.js',("['strict','ghost'].includes","['strict','ghost','fortress'].includes"))
edit('tools.js',(" easylist:['EasyList",""" fortress:['Fortress','Optional advertising or analytics filter.','वैकल्पिक विज्ञापन फ़िल्टर।'],
 fresh:['List updates','New third-party advertising or tracking domain.','नई ट्रैकिंग सेवा।'],
 easylist:['EasyList"""))
edit('features.js',(' if(c.news)rules.push',""" if(c.level==='fortress'){
   rules.push(...(c.siteCSS||[]),'[data-ad-unit]','[data-ad-client^="ca-pub-"]','[data-advertisement-id]','[data-testid="ad-slot"]','[data-testid="promotedIndicator"]','article:has(> [data-sponsored="true"])','.OUTBRAIN[data-widget-id]','[id^="taboola-below-article"]','[aria-label="Advertisement" i]:not(video):not(button)');
 }
 if(c.news)rules.push"""))
edit('popup.html',('5.2 beta','6.0 beta'),('<button id="focus"','<button id="pick" style="margin-bottom:8px">Hide an element</button><button id="focus"'))
