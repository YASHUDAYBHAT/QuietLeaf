const QL=(()=>{
const paths={grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',shield:'M12 2 21 6v6q0 6-9 10-9-4-9-10V6zM8 12l3 3 5-6',chart:'M4 20V10m8 10V4m8 16v-7',play:'M3 5h18v14H3zM10 9l5 3-5 3z',globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',sliders:'M3 6h4m4 0h10M3 18h10m4 0h4M7 4h4v4H7zM13 16h4v4h-4z',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',heart:'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5z',pick:'M4 3l16 9-7 2-4 7z',tool:'M20 4l-4 4-3-3 3-3q-8-1-7 7L2 17l4 4 8-8q9 1 6-9z',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',leaf:'M5 18Q0 6 20 3q2 18-13 16M3 22l12-12',arrow:'M4 12h16m-6-6 6 6-6 6',coffee:'M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 9h2a3 3 0 0 1 0 6h-2M7 3v2m5-2v2M3 22h17',power:'M12 2v10M6 5a9 9 0 1 0 12 0'};
function icon(k){const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',paths[k]);s.append(p);return s}
const local=chrome.storage.local,media=matchMedia('(prefers-color-scheme: dark)');
async function paint(){
 const {skin,dark,accent='#aff397'}=await local.get(['skin','dark','accent']),k=skin||(dark?'midnight':'forest'),r=document.documentElement;
 r.dataset.skin=k==='system'?(media.matches?'midnight':'forest'):k;
 r.style.removeProperty('--accent');r.style.removeProperty('--contrast');
 if(k==='custom'&&/^#[a-f0-9]{6}$/i.test(accent)){
 const [a,b,c]=accent.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(v=>v<.04045?v/12.92:((v+.055)/1.055)**2.4);
 r.style.setProperty('--accent',accent);r.style.setProperty('--contrast',.2126*a+.7152*b+.0722*c>.18?'#000':'#fff')
 }}
paint();media.addEventListener('change',paint);chrome.storage.onChanged.addListener((c,a)=>{if(a==='local'&&(c.skin||c.accent||c.dark))paint()});
const levels={basic:[],balanced:[],strict:['strict'],ghost:['strict','ghost'],fortress:['strict','ghost','fortress']};
async function setMode(level,opts={}){
 if(!await unlocked())throw Error('Unlock Family Mode first.');
 const {prefs={},family}=await local.get(['prefs','family']);
 if(family&&level==='basic')throw Error('Family Mode requires page protection.');
 const enabled=levels[level],net=chrome.declarativeNetRequest,previous=await net.getEnabledRulesets();
 const apply=ids=>net.updateEnabledRulesets({enableRulesetIds:levels.fortress.filter(x=>ids.includes(x)),disableRulesetIds:levels.fortress.filter(x=>!ids.includes(x))});
 await apply(enabled);try{await local.set({prefs:{...prefs,...opts,level}})}catch(e){await apply(previous);throw e}
}
const profiles={Everyday:['balanced',{}],Privacy:['ghost',{}],Study:['balanced',{student:true,quiet:true,shorts:true,related:true,autoplay:true}],Work:['strict',{quiet:true,notifications:true,news:true}],Streaming:['balanced',{gentle:true,stream:true,cinema:true}],Family:['strict',{popups:true,scam:true,redirects:true}]};
async function profile(k){const [level,opts]=profiles[k];await setMode(level,{quiet:false,student:false,cinema:false,news:false,...opts})}
document.addEventListener('DOMContentLoaded',()=>document.querySelectorAll('[data-icon]').forEach(n=>n.prepend(icon(n.dataset.icon))));
return {icon,levels,setMode,profiles,profile}
})();
