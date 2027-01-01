chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(message!=='enabled' || sender.origin!=='https://www.youtube.com') return;
  chrome.declarativeNetRequest.getDynamicRules().then(rules=>{
    reply(!rules.some(rule=>rule.action.type==='allowAllRequests' &&
      rule.condition.requestDomains?.some(domain=>domain==='youtube.com'||domain==='www.youtube.com')));
  }).catch(()=>reply(false));
  return true;
});

