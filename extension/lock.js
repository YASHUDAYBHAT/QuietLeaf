async function unlocked(){
 const {family}=await chrome.storage.local.get('family');
 if(!family)return true;
 const {until=0}=await chrome.storage.session.get('until');
 return Date.now()<until;
}
async function digest(pin,salt){
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']);
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new Uint8Array(salt),iterations:600000,hash:'SHA-256'},material,256);
 return Array.from(new Uint8Array(bits));
}
async function familyPanel(){
 const box=document.getElementById('familyPanel');if(!box)return;
 const store=chrome.storage.local,temp=chrome.storage.session;
 const {family}=await store.get('family'),open=await unlocked();
 const pin=document.getElementById('pin'),confirm=document.getElementById('confirmPin'),action=document.getElementById('pinAction'),off=document.getElementById('endFamily');
 confirm.hidden=!!family;pin.hidden=!!family&&open;
 action.textContent=!family?'Set PIN and lock':open?'Lock now':'Unlock for 5 minutes';
 off.hidden=!family||!open;
 document.getElementById('lockState').textContent=!family?'Off':open?'On · unlocked':'On · settings locked';
 document.querySelectorAll('main button,main input,main textarea').forEach(n=>{if(!box.contains(n))n.disabled=!open});
 off.onclick=async()=>{if(await unlocked()){await store.remove('family');await temp.remove('until');location.reload()}};
 action.onclick=async()=>{
  action.disabled=true;
  const value=pin.value,repeat=confirm.value;pin.value=confirm.value='';
  try{
   if(family&&open){await temp.remove('until');location.reload();return}
   if(!/^\d{6,12}$/.test(value))throw Error('Choose 6 to 12 digits.');
   if(!family){
     if(value!==repeat)throw Error('PINs do not match.');
     const salt=Array.from(crypto.getRandomValues(new Uint8Array(16)));
     await temp.remove('until');
     await store.set({family:{salt,hash:await digest(value,salt)}});
     const net=chrome.declarativeNetRequest;
     const all=await net.getSessionRules();
     if(all.length)await net.updateSessionRules({removeRuleIds:all.map(r=>r.id)});
   }else{
     const {delay=0,failures=0}=await temp.get(['delay','failures']);
     if(Date.now()<delay)throw Error('Wait before trying again.');
     const hash=await digest(value,family.salt);
     if(hash.some((n,i)=>n!==family.hash[i])){
       await temp.set({failures:failures+1,delay:Date.now()+Math.min(60000,1000*2**failures)});
       throw Error('Incorrect PIN. Try again later.');
     }
     await temp.set({failures:0,delay:0,until:Date.now()+300000});
   }
   location.reload();
  }catch(e){document.getElementById('pinError').textContent=e.message;action.disabled=false}
 };
}
familyPanel();
