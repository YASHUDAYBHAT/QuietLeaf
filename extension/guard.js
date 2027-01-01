(() => {
 let last=-Infinity;const nativeOpen=window.open, ask=window.Notification?.requestPermission;
 let config={},installed=false;
 document.addEventListener('ql-options',event=>{
   if(typeof event.detail!=='string')return;
   try{config=JSON.parse(event.detail)}catch{return}
   if(!installed&&config){installed=true;install()}
 });
 function count(key){document.dispatchEvent(new CustomEvent('ql-guard',{detail:key}))}
 function install(){
 window.open=function(...args){
   if(config?.popups && (!navigator.userActivation.isActive||performance.now()-last<(config.fortress?1500:750)||(config.fortress&&/^\s*(javascript|data):/i.test(String(args[0])))||(config.family&&(!args[0]||!String(args[0]).startsWith(location.origin+'/')))) && !['_self','_parent','_top'].includes(args[1])){
     count('popup');return null;
   }
   last=performance.now();return Reflect.apply(nativeOpen,this,args);
 };
 if(ask)Notification.requestPermission=function(callback){
   if((config?.quiet||config?.family)&&config.notifications&&Notification.permission==='default'){
     count('notice');if(typeof callback==='function')queueMicrotask(()=>callback('default'));
     return Promise.resolve('default');
   }
   return Reflect.apply(ask,this,arguments);
 };
 }
})();
