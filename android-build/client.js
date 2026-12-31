import {registerPlugin} from '@capacitor/core'
import {App} from '@capacitor/app'
import {PushNotifications as push} from '@capacitor/push-notifications'
import {Browser} from '@capacitor/browser'
window.wordsideAndroid={App,push,Browser,release:registerPlugin('Release')}

// Internal Android test build only. Remove this control before public distribution.
// This diagnostic registers with FCM directly without changing classroom records.
function installNotificationTest(){
 const slot=document.querySelector('.sky-copy .entries')
 if(!slot||document.querySelector('#android-notification-test'))return
 const b=document.createElement('button')
 b.id='android-notification-test'
 b.type='button'
 b.className='btn'
 b.textContent='Test notifications'
 slot.after(b)
 b.onclick=async()=>{
  if(document.querySelector('#android-test-dialog'))return
  const d=document.createElement('dialog')
  d.id='android-test-dialog'
  d.className='ws-install'
  d.innerHTML='<img width="84" src="./assets/sky/owl.webp" alt=""><h2>Android notification test</h2><p>Allow notifications, then copy the device token into Firebase Messaging’s Send test message dialog. Use a generic test message only.</p><div role="status" aria-live="polite">Registering this phone…</div><textarea aria-label="Firebase device token" readonly hidden rows="3" style="width:100%;box-sizing:border-box"></textarea><button type="button" class="btn primary" hidden>Copy device token</button><button type="button" class="btn">Close</button>'
  const status=d.querySelector('[role=status]'),token=d.querySelector('textarea'),[copy,close]=d.querySelectorAll('button')
  close.onclick=()=>d.close()
  let listeners=[],closed=false
  let timeout=setTimeout(()=>{if(!closed)status.textContent='Registration timed out. Check internet access and try again.'},30000)
  d.addEventListener('close',()=>{closed=true;clearTimeout(timeout);for(const l of listeners)void l.remove();token.value='';d.remove()},{once:true})
  document.body.append(d);d.showModal()
  async function listen(name,fn){
   const listener=await push.addListener(name,fn)
   if(closed){await listener.remove();return}
   listeners.push(listener)
  }
  try{
   let p=await push.checkPermissions()
   if(p.receive!=='granted')p=await push.requestPermissions()
   if(closed)return
   if(p.receive!=='granted')throw Error('Notification permission was not granted. Enable it in Android Settings.')
   await push.createChannel({id:'classroom',name:'Classroom updates',importance:4,vibration:true,sound:'default'})
   await listen('registration',({value})=>{
    if(closed)return
    clearTimeout(timeout)
    token.value=value;token.hidden=false;copy.hidden=false
    status.textContent='Phone registered with Firebase. Copy the token privately to Firebase Console.'
   })
   await listen('registrationError',()=>{clearTimeout(timeout);status.textContent='Firebase registration failed. Check connection and configuration.'})
   await listen('pushNotificationReceived',()=>{status.textContent='Test notification received successfully.'})
   copy.onclick=async()=>{
    try{await navigator.clipboard.writeText(token.value);status.textContent='Token copied. Paste it only into Firebase Console.'}
    catch{token.focus();token.select();status.textContent='Select and copy the token manually.'}
   }
   if(!closed)await push.register()
  }catch(e){clearTimeout(timeout);if(!closed)status.textContent=e.message||'Notification setup failed.'}
 }
}
function startDiagnostic(){
 installNotificationTest()
 new MutationObserver(installNotificationTest).observe(document.body,{childList:true,subtree:true})
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',startDiagnostic,{once:true})
else startDiagnostic()
