(async()=>{
 const c=await chrome.runtime.sendMessage('config');if(!c)return;
 document.addEventListener('click',e=>{
 const a=e.target.closest?.('a[href]');if(!a||c.clean===false||a.hasAttribute('download'))return;
 const u=new URL(a.href);if(!/^https?:$/.test(u.protocol)||[...u.searchParams.keys()].some(k=>/signature|token|^sig$|^code$/i.test(k)))return;
 let changed=false;for(const k of [...u.searchParams.keys()])if(/^(utm_.+|fbclid|gclid|msclkid|mc_eid|igshid|dclid)$/i.test(k)){changed=true;u.searchParams.delete(k)}
 if(changed)a.href=u.href
 },true);
})();