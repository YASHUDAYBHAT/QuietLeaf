(async()=>{
 const prefs=await globalThis.qlSettings;if(!prefs)return;
 const style=document.createElement('style');
 function paint(){style.textContent=prefs.disabled?'':(prefs.cinema?'ytd-watch-flexy #secondary,ytd-watch-flexy #comments,.ytp-ce-element,.ytp-endscreen-content{display:none!important}ytd-watch-flexy #primary{max-width:100%!important}':'')+(prefs.blur?'ytd-thumbnail:not(:hover) img,yt-thumbnail-view-model:not(:hover) img{filter:blur(14px)!important}':'');
 }paint();document.documentElement.append(style);
 if(prefs.spam){
  const filter=new IntersectionObserver(rows=>{for(const row of rows)if(row.isIntersecting){
   const el=row.target;filter.unobserve(el);
   const t=el.textContent.slice(0,1500);
   if(/whats\s*app|telegram|t\.me\/|contact me/i.test(t)&&/winner|prize|giveaway|claim|guaranteed profit|इनाम/i.test(t))el.hidden=true;
  }});
  let root;
  const obs=new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1){
    if(n.matches('#content-text'))filter.observe(n);n.querySelectorAll('#content-text').forEach(x=>filter.observe(x))
  }});
  function connect(){const next=document.querySelector('ytd-comments');if(next===root)return;obs.disconnect();filter.disconnect();root=next;if(root){obs.observe(root,{subtree:true,childList:true});root.querySelectorAll('#content-text').forEach(x=>filter.observe(x))}}
  document.addEventListener('yt-navigate-finish',connect);document.addEventListener('yt-rendererstamper-finished',()=>{if(!root?.isConnected)connect()});document.addEventListener('yt-page-data-updated',connect);document.addEventListener('DOMContentLoaded',connect);connect()
 }
 globalThis.qlCinema=old=>{
  paint();
  if(['passive','resume','speed','volume'].some(k=>old[k]!==prefs[k])){
   serial++;id='';button?.remove();clearTimeout(timer);listen()
  }
 };
 document.addEventListener('ql-safe',()=>{serial++;clearTimeout(timer);button?.remove()},true);
 let id='',source='',last=0,timer,button,serial=0;
 const send=m=>chrome.runtime.sendMessage(m).catch(()=>null);
 function valid(v){
 const p=v.closest('#movie_player');
 return !prefs.passive&&document.documentElement.dataset.qlPlayback!=='compatibility'&&p&&!p.matches('.ad-showing,.ad-interrupting,.ytp-live,.ytp-remote')&&v.matches('video.html5-main-video')&&Number.isFinite(v.duration)&&v.duration>0&&location.pathname==='/watch'
 }
 async function event(e){
 const v=e.target;if(!v.matches?.('video')||!valid(v))return;
 const params=new URL(location.href).searchParams,video=params.get('v');if(!video)return;
 if(video!==id||source!==v.currentSrc){
  if(e.type!=='playing'&&e.type!=='loadedmetadata')return;
  const seq=++serial;id=video;source=v.currentSrc;last=performance.now();button?.remove();
  const data=await send({type:'readMedia',video});
  if(!data||serial!==seq||!valid(v)||new URL(location.href).searchParams.get('v')!==video)return;
  if(Number.isFinite(data.volume))v.volume=data.volume;
  if(data.speed)v.playbackRate=data.speed;
  if(data.time>v.currentTime+10&&data.time<v.duration-10&&!location.hash&&!['list','t','start','time_continue'].some(k=>params.has(k))){
    const b=document.createElement('button');button=b;b.textContent='QuietLeaf · Resume at '+Math.floor(data.time/60)+'m '+Math.floor(data.time%60)+'s';
    b.style.cssText='position:fixed;bottom:80px;left:24px;background:#153f36;color:white;border:0;padding:14px;border-radius:24px;z-index:9999;cursor:pointer';
    b.onclick=ev=>{if(ev.isTrusted&&valid(v)&&seq===serial&&new URL(location.href).searchParams.get('v')===video)v.currentTime=data.time;b.remove()};
    document.body.append(b);setTimeout(()=>b.remove(),12000)
  }
  return
 }
 if(e.type==='volumechange'||e.type==='ratechange'){
  clearTimeout(timer);timer=setTimeout(()=>{if(valid(v)&&id===video&&source===v.currentSrc)send({type:'writeMedia',video,speed:v.playbackRate,volume:v.volume})},650)
 }
 if(prefs.resume&&!v.seeking&&(e.type==='pause'||e.type==='ended'||performance.now()-last>15000)){
  last=performance.now();send({type:'writeMedia',video,time:v.duration-v.currentTime<10?0:v.currentTime})
 }
 }
 document.addEventListener('yt-navigate-start',()=>{serial++;button?.remove();id='';clearTimeout(timer)});
 function listen(){
 for(const type of ['playing','loadedmetadata','pause','ended','volumechange','ratechange','timeupdate'])document.removeEventListener(type,event,true);
 if(prefs.passive||(!prefs.resume&&!prefs.volume&&!prefs.speed))return;
 for(const type of ['playing','loadedmetadata','pause','ended','volumechange','ratechange',...(prefs.resume?['timeupdate']:[])])document.addEventListener(type,event,true)
 }listen()
})().catch(()=>{});
