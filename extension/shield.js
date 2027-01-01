(async()=>{
 const c=await quietLeafConfig;if(!c)return;
 document.addEventListener('click',e=>{
 const a=e.target.closest?.('a[href]');if(!a||c.clean===false||a.hasAttribute('download')||!a.search)return;
 if(typeof a.href!=='string')return;const u=new URL(a.href);if(!/^https?:$/.test(u.protocol)||[...u.searchParams.keys()].some(k=>/signature|token|^sig$|^code$/i.test(k)))return;
 let changed=false;for(const k of [...u.searchParams.keys()])if(/^(utm_.+|fbclid|gclid|msclkid|mc_eid|igshid|dclid)$/i.test(k)){changed=true;u.searchParams.delete(k)}
 if(changed)a.href=u.href
 },true);
})();chrome.runtime.onMessage.addListener((msg,from,reply)=>{
 if(msg!=='measure'||from.id!==chrome.runtime.id)return;
 const nav=performance.getEntriesByType('navigation')[0];
 const timed=performance.getEntriesByType('resource');
 if(!nav?.loadEventEnd)return reply(null);
 const bytes=[nav,...timed].reduce((n,r)=>n+r.transferSize,0);
 reply({ms:Math.round(nav.loadEventEnd),bytes,entries:timed.length,host:location.hostname,path:location.pathname});
});
(async()=>{
 const prefs=await quietLeafConfig;
 if(!prefs)return;
 const host=location.hostname;
 const belongs=(domain,h=host)=>h===domain||h.endsWith('.'+domain);
 {
   const packs=[
    [['indiatimes.com','timesofindia.com','hindustantimes.com','indianexpress.com','ndtv.com','thehindu.com'],'.o-advert,.adContainer,.ad-container,.adsbox,.adbox,[id^="adslot"],.advertisement,.ad_wrapper'],
    [['cricbuzz.com','espncricinfo.com','iplt20.com','espn.in','sports.ndtv.com','sportstar.thehindu.com'],'.cb-ad,.ad-unit,.ad-container,.cb-ad-unit,.cb-ad-container,.adslot,.ad-container,.ds-ad-wrapper,[data-ad-unit]'],
    [['amazon.in','flipkart.com','myntra.com'],'.AdHolder,[data-component-type="sp-sponsored-result"],.s-sponsored-info-icon,.s-result-item:has(.puis-sponsored-label-text),[data-sponsored="true"]'],
    [['aajtak.in','bhaskar.com','jagran.com','amarujala.com','eenadu.net','manoramaonline.com','mathrubhumi.com','vikatan.com','anandabazar.com','lokmat.com'],'.ad-wrap,.horz-ad.ad-sm,.ad-728-fblc,.ad-block-680,.ad-300-fblc,.ad-300-f-nt.addiv,.itgdAdsPlaceholder,.ad__sticky,.inner-ad-section,.ads-box,.ad_container,.advertisement,.adsbygoogle,[id^="div-gpt-ad"],.adHolder']
   ];
   for(const [sites,selector] of packs)if(sites.some(d=>belongs(d))){
     const style=document.createElement('style');style.dataset.quietleaf='india';style.disabled=prefs.india===false;globalThis.qlIndia=()=>{style.disabled=!!prefs.disabled||prefs.india===false};style.textContent=selector+'{display:none!important}';(document.head||document.documentElement).append(style);
   }
 }
 if(prefs.student&&host==='www.youtube.com'){
 const style=document.createElement('style');style.textContent='ytd-browse[page-subtype="home"] #contents,ytd-browse[page-subtype="trending"],ytd-guide-entry-renderer:has(a[href*="/feed/trending"]){display:none!important}';
 document.documentElement.append(style);
 }
 if(prefs.scam===false&&!prefs.family)return;
 let warning,shown=false;
 function warn(message,next){
   chrome.runtime.sendMessage({type:'record',key:'warnings'}).catch(()=>{});
   warning?.remove();
   const node=document.createElement('div');warning=node;
   node.dataset.quietleaf='warning';
   node.style.cssText='all:initial;position:fixed;top:12px;right:12px;z-index:2147483647;max-width:min(370px,90vw)';
   const root=node.attachShadow({mode:'closed'}),box=document.createElement('aside');
   box.setAttribute('role','alert');box.style.cssText='background:#123f36;color:white;font:15px/1.5 system-ui;padding:19px;border-radius:16px;box-shadow:0 6px 24px #0005;overflow-wrap:anywhere';
   const title=document.createElement('strong');title.textContent='QuietLeaf · Scam Shield';box.append(title);
   const p=document.createElement('p');p.textContent=message;box.append(p);
   if(prefs.senior){box.style.fontSize='21px';node.style.maxWidth='min(480px,94vw)'}
   function button(label,fn){const b=document.createElement('button');b.style.cssText='font-weight:bold;padding:9px;color:#123f36;background:#aff397;border:0;border-radius:12px;cursor:pointer;margin:3px';if(prefs.senior)b.style.fontSize='19px';b.textContent=label;b.onclick=e=>{if(!e.isTrusted)return;node.remove();fn?.()};box.append(b)}
   button('Dismiss');
   if(next&&!prefs.family)button('Continue to site',()=>location.assign(next));
   root.append(box);document.documentElement.append(node);
 }
 const brands=['google.com','amazon.in','flipkart.com','microsoft.com','paypal.com','sbi.co.in','hdfcbank.com','icicibank.com','paytm.com','youtube.com'];
 function risk(h){
   if(brands.some(b=>belongs(b,h)))return '';
   for(const b of brands){
     const label=b.split('.')[0];
     if(h.startsWith(b+'.')||h.includes('.'+b+'.')||h.split('.').some(part=>part!==label&&part.replace(/0/g,'o').replace(/[1l]/g,'i')===label.replace(/l/g,'i')))return 'The address '+h+' resembles '+b+' but is on another domain. Check it before entering information.';
   }
   if(/(^|\.)xn--/.test(h)&&/(login|verify|bank|account|payment)/i.test(h))return 'This address mixes encoded characters and account-related wording. Check the spelling of '+h+'.';
   return '';
 }
 const alert=risk(host);if(alert)warn(alert);
 function virus(){if(prefs.disabled||prefs.scam===false&&!prefs.family)return;
   if(shown||!document.body)return;
   for(const node of document.querySelectorAll('dialog[open],[role="alertdialog"],[role="dialog"],[role="alert"],.modal.show')){
    const t=node.textContent.slice(0,1600);
    if(/(virus detected|device is infected|trojan detected|infected with|वायरस मिला)/i.test(t)&&/(call|support|install|download|clean now|कॉल|डाउनलोड)/i.test(t)){
     shown=true;warn('This page claims your device is infected and asks you to call or install something. A page message is not proof of an infection.');break
    }
   }
 }
 let timer;const observer=new MutationObserver(records=>{if(timer||shown||document.hidden)return;
 if(!records.some(r=>r.addedNodes.length&&r.addedNodes[0].nodeType===1))return;
 timer=setTimeout(()=>{timer=null;virus();if(shown)observer.disconnect()},prefs.eco?4000:1800)});
 observer.observe(document.documentElement,{childList:true,subtree:true});virus();
 document.addEventListener('click',e=>{
   if(prefs.disabled||prefs.scam===false&&!prefs.family)return;
   const a=e.target.closest?.('a[href],button');if(!a)return;
   const u=typeof a.href==='string'&&a.href?new URL(a.href):null;
   if(prefs.india!==false&&u?.protocol==='upi:'&&u.hostname==='pay'){
     e.preventDefault();e.stopImmediatePropagation();warn('This link requests a UPI payment. Check the recipient and amount before paying. भुगतान से पहले नाम और रकम जाँचें।',u.href);return
   }
   if(u&&!/^https?:$/.test(u.protocol))return;
   let reason=u?risk(u.hostname):'';
   if(prefs.india!==false){
     const text=(a.innerText+' '+(a.closest('p,li,[role=dialog],article')?.innerText||'')).slice(0,600);
     if(/kyc|केवाईसी|delivery|courier|parcel|डिलीवरी|job offer|नौकरी|work from home|customer care|कस्टमर केयर/i.test(text)&&/urgent|suspend|blocked|registration fee|pay now|deposit|otp|pin|तुरंत|शुल्क|भुगतान|ओटीपी/i.test(text))
       reason='This message combines an account, parcel or job claim with pressure to pay or share a code. Verify through the official app. सावधान रहें।';
   }
   if(/download|डाउनलोड/i.test(a.innerText||a.title||'')&&(a.closest('[data-ad],[data-sponsored="true"],.sponsored,.ad-widget')||(u&&u.hostname!==host&&/\.(exe|msi|apk|scr|bat|cmd)$/i.test(u.pathname)))){
     reason='This download control is inside sponsored content or links to an installer on another host. Check the publisher before proceeding.';
   }
   if(reason){e.preventDefault();e.stopImmediatePropagation();warn(reason,u?.href)}
 },true);
})();

