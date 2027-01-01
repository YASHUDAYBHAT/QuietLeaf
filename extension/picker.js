(async()=>{
 const cfg=await quietLeafConfig;if(!cfg)return;
 const style=document.createElement('style');document.documentElement.append(style);
 const paint=items=>style.textContent=items.map(x=>x+'{display:none!important}').join('\n');
 paint(cfg.picked||[]);
 let stop;
 chrome.runtime.onMessage.addListener((m,s,reply)=>{
 if(s.id!==chrome.runtime.id||!['pick','undoPick'].includes(m))return;
 stop?.();
 if(m==='undoPick'){chrome.runtime.sendMessage({type:m}).then(items=>{if(items)paint(items);reply(!!items)});return true}
 const box=document.createElement('div');
 box.style.cssText='all:initial;pointer-events:none;position:fixed;z-index:2147483647;outline:3px solid #39cd86;background:#36d07926';
 const hint=document.createElement('div');hint.style.cssText='all:initial;position:fixed;bottom:18px;left:12px;background:#123f36;color:white;padding:14px;font:16px Arial;pointer-events:none;z-index:2147483647';hint.textContent='QuietLeaf • Click to hide · Esc to cancel';
 document.documentElement.append(box,hint);
 const ctl=new AbortController(),opts={capture:true,signal:ctl.signal};
 stop=()=>{ctl.abort();box.remove();hint.remove()};
 window.addEventListener('keydown',e=>{if(e.key==='Escape')stop()},opts);
 window.addEventListener('pointermove',e=>{const r=e.target.getBoundingClientRect();Object.assign(box.style,{top:r.top+'px',left:r.left+'px',width:r.width+'px',height:r.height+'px'})},opts);
 window.addEventListener('click',async e=>{
 if(!e.isTrusted)return;e.preventDefault();e.stopImmediatePropagation();stop();
 let el=e.target;if(!el||el===document.body||el===document.documentElement)return;
 const path=[];
 while(el&&el!==document.documentElement){
 if(/^[a-zA-Z][\w-]*$/.test(el.id)&&document.querySelectorAll('#'+el.id).length===1){path.unshift('#'+el.id);break}
 let i=1;for(let n=el.previousElementSibling;n;n=n.previousElementSibling)if(n.localName===el.localName)i++;
 path.unshift(el.localName+':nth-of-type('+i+')');el=el.parentElement
 }
 const css=path.join(' > ');
 if(document.querySelectorAll(css).length!==1)return;
 const result=await chrome.runtime.sendMessage({type:'pick',css});if(result)paint(result)
 },opts);reply(true)
 })
})();
