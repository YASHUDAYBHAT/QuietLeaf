(()=>{
 let dirty=false,timer,revision=0,requested=false;
 const original=location.href;
 const streaming=["netflix.com", "primevideo.com", "disneyplus.com", "hotstar.com", "jiostar.com", "jiocinema.com", "sonyliv.com", "zee5.com", "mxplayer.in", "aha.video", "sunnxt.com", "erosnow.com", "discoveryplus.com", "hoichoi.tv", "altbalaji.com", "lionsgateplay.com", "manoramamax.com", "ottplay.com", "hulu.com", "peacocktv.com", "paramountplus.com", "max.com", "hbomax.com", "tubitv.com", "pluto.tv", "therokuchannel.roku.com", "plex.tv", "crunchyroll.com", "twitch.tv", "dailymotion.com", "vimeo.com", "itv.com", "channel4.com", "rakuten.tv", "sling.com", "fubo.tv", "tv.apple.com", "tv.youtube.com", "play.google.com", "watch.sling.com"].some(h=>location.hostname===h||location.hostname.endsWith('.'+h));
 for(const type of ['input','change','submit','beforeinput','compositionstart','drop'])
  addEventListener(type,()=>{dirty=true},{capture:true,passive:true});
 function safe(){
  const nav=performance.getEntriesByType('navigation')[0];
  return !streaming&&!dirty&&document.visibilityState==='visible'&&document.readyState==='complete'&&
   location.href===original&&['navigate','reload'].includes(nav?.type)&&!nav.redirectCount&&document.designMode!=='on'&&
   !/(?:pay|bank|checkout|cart|wallet|billing|auth|login|sign[-_]?in|order|invoice|transfer|transaction|secure|editor|compose|meeting|conference|youtube|netflix|hotstar|primevideo|spotify)/i.test(location.hostname+location.pathname+location.search)&&
   !document.querySelector('video,audio,iframe,object,embed,form,input,textarea,select,[contenteditable],[role=textbox],dialog[open],canvas')&&
   navigator.mediaSession?.playbackState!=='playing'&&!document.pictureInPictureElement&&!document.fullscreenElement
 }
 chrome.runtime.onMessage.addListener((m,s)=>{
  if(s.id!==chrome.runtime.id||m?.type!=='smartApply'||m.url!==location.href)return;
  const token=++revision;clearTimeout(timer);
  requested=m.auto&&(requested||m.refresh);
  timer=setTimeout(async()=>{
   try{
    const next=await chrome.runtime.sendMessage('config');
    if(token!==revision||location.href!==m.url)return;
    const need=requested;requested=false;
    globalThis.qlSettings=Promise.resolve(next);
    globalThis.qlApply?.(next);
    if(need&&safe())location.reload()
   }catch{}
  },350)
 });
 addEventListener('pagehide',()=>{revision++;clearTimeout(timer);requested=false})
})();

