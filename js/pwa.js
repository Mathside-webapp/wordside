// Web Push and service-worker lifecycle for the installable website.
let registered;
const supported=()=>Boolean(navigator.serviceWorker&&window.PushManager&&window.Notification)
const ownerKey="wordside:alerts";
let syncedOwner="",syncedAt=0,inFlight=null;
export function startWorker(){
 if(window.wordsideAndroid||!("serviceWorker" in navigator))return Promise.resolve(null)
 if(!registered)registered=navigator.serviceWorker.register("/sw.js",{scope:"/",updateViaCache:"none"}).catch(error=>{registered=null;throw error})
 return registered;
}
async function worker(){
 await startWorker();
 // Registration.ready can wait indefinitely on a failed install.
 let timeout;
 try{return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("Wordside installation is not ready. Reopen the app and try again.")),12000)})])}
 finally{clearTimeout(timeout)}
}
export function deviceEnabled(id){return supported()&&Notification.permission==="granted"&&localStorage.getItem(ownerKey)===id}
function publicKey(key){
 if(typeof key!=="string"||!key)throw Error("Notification service is unavailable.")
 const encoded=key.replace(/-/g,"+").replace(/_/g,"/");
 return Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length/4)*4,"=")),c=>c.charCodeAt(0));
}
async function toggleInternal(call,id,enable,ask,isCurrent){
 if(!supported())throw Error("On iPhone or iPad, install Wordside on the Home Screen first (iOS 16.4+). On Android, use a browser that supports notifications.")
 if(enable){
  if(Notification.permission!=="granted"){
   if(!ask)throw Error("Device notification permission is disabled.");
   // Request permission straight from the user's tap.
   if(await Notification.requestPermission()!=="granted")throw Error("Allow Wordside notifications in your device or browser settings first.")
  }
 }
 const reg=await worker();
 let sub=await reg.pushManager.getSubscription()
 if(!enable){
  if(sub){
   const saved=sub.toJSON();
   // Disable locally even when the server is unavailable.
   try{await sub.unsubscribe()}finally{await call({action:"remove",sub:saved}).catch(()=>{})}
  }
  localStorage.removeItem(ownerKey);syncedOwner="";return;
 }
 if(!isCurrent())throw Error("Your account changed. Please try again.")
 const {publicKey:key}=await call({action:"key"});
 const bytes=publicKey(key)
 if(sub&&sub.options?.applicationServerKey){
  const previous=new Uint8Array(sub.options.applicationServerKey)
  if(previous.length!==bytes.length||previous.some((value,i)=>value!==bytes[i])){
   const saved=sub.toJSON();await sub.unsubscribe();await call({action:"remove",sub:saved}).catch(()=>{});sub=null;
  }
 }
 if(!isCurrent())throw Error("Your account changed. Please try again.")
 if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes})
 if(!isCurrent()){await sub.unsubscribe();throw Error("Your account changed. Please try again.")}
 await call({action:"register",sub:sub.toJSON()})
 if(!isCurrent()){await sub.unsubscribe();throw Error("Your account changed. Please try again.")}
 localStorage.setItem(ownerKey,id);syncedOwner=id;syncedAt=Date.now();
}
export function toggle(call,id,enable,isCurrent=()=>true,ask=true){
 if(inFlight){if(!enable)return inFlight.catch(()=>{}).then(()=>toggle(call,id,false,isCurrent,ask));return Promise.reject(Error("Wordside is already updating device notifications. Wait a moment and try again."))}
 const job=toggleInternal(call,id,enable,ask,isCurrent);
 inFlight=job;return job.finally(()=>{if(inFlight===job)inFlight=null})
}
export async function repair(call,id,isCurrent){
 if(!id||!deviceEnabled(id)||inFlight||!navigator.onLine)return
 if(syncedOwner===id&&Date.now()-syncedAt<300000)return;
 try{await toggle(call,id,true,isCurrent,false)}catch{}
}
export async function test(call,id,isCurrent){
 if(!deviceEnabled(id)||!isCurrent())throw Error("Enable device notifications first.")
 // Confirm the current subscription and ownership before sending a test.
 const reg=await worker();
 const sub=await reg.pushManager.getSubscription();
 if(!sub)throw Error("Your device is not registered. Disable and enable device notifications again.")
 if(!isCurrent())throw Error("Your account changed. Please try again.")
 await call({action:"register",sub:sub.toJSON()})
 await call({action:"test",sub:{endpoint:sub.endpoint}})
}
// A new page does not depend on the worker successfully finishing an update.
export async function prepareUpdate(){
 if(!("serviceWorker" in navigator))return;
 let timeout;
 try{
  await Promise.race([
   startWorker().then(reg=>reg?.update()).catch(()=>{}),
   new Promise(resolve=>{timeout=setTimeout(resolve,2500)})
  ]);
 }finally{clearTimeout(timeout)}
}
export async function latestRelease(){
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),8000);
 try{
  const url=new URL("/version.json",location.origin);
  url.searchParams.set("check",Date.now()+"-"+Math.random().toString(36).slice(2));
  const response=await fetch(url,{cache:"no-store",signal:controller.signal});
  if(!response.ok)throw Error("Version check unavailable");
  const v=await response.json();
  if(!Number.isSafeInteger(v.release)||v.release<1)throw Error("Invalid version");
  return v.release;
 }finally{clearTimeout(timeout)}
}
