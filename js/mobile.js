const native=window.wordsideAndroid
const marker='wordside:alerts'
let client,ready,last=0,checking=false,queued,handler
export function attach(api,open){
 if(!native||!api)return
 client=api
 const {App,push,release}=native
 let oauthBusy=false;
 const resumeUpdates=async()=>{
  if((await push.checkPermissions()).receive==='granted')await release.subscribeUpdates().catch(()=>{});
  if(!document.hidden)void updates(false);
 };
 App.addListener('appStateChange',({isActive})=>{if(isActive)resumeUpdates().catch(()=>{})});
 resumeUpdates().catch(()=>{});
 const oauth=async url=>{
  if(!url||oauthBusy)return
  let callback;try{callback=new URL(url)}catch{return}
  if(callback.protocol!=='com.wordside.app:'||callback.hostname!=='auth'||callback.pathname!=='/callback')return
  oauthBusy=true
  try{
   await native.Browser.close().catch(()=>{})
   const code=callback.searchParams.get('code')
   if(!code)throw Error('Sign-in was cancelled or could not return to Wordside.')
   const {error}=await api.auth.exchangeCodeForSession(code)
   if(error)throw error
   location.reload()
  }catch{alert('Google sign-in could not be completed. Try again.');oauthBusy=false}
 }
 App.addListener('appUrlOpen',e=>oauth(e.url))
 App.getLaunchUrl().then(e=>oauth(e?.url))
 App.addListener('backButton',({canGoBack})=>{
  const dlg=document.querySelector('dialog[open]')
  if(dlg)dlg.requestClose?dlg.requestClose():dlg.close()
  else if(canGoBack)history.back()
  else App.minimizeApp()
 })
 push.createChannel({id:'classroom',name:'Classroom updates',importance:4,vibration:true,sound:'default'})
 push.addListener('pushNotificationActionPerformed',e=>{
  if(e.notification.data?.kind==='app_update'){last=0;void updates(false);return}
  queued=e.notification.data?.notice
  deliver()
 })
 async function deliver(){
  if(!queued||!ready||document.querySelector('dialog[open],#answer,#grade,.workspace'))return
  const id=queued;queued=null
  if(!/^[a-f0-9-]{36}$/i.test(id))return
  const owner=ready
  const {data}=await api.from('notices').select('work,response').eq('id',id).eq('recipient',owner).lte('available',new Date().toISOString()).maybeSingle()
  if(owner===ready&&data)await open(data,owner)
 }
 setInterval(()=>deliver().catch(()=>{}),1500)
 push.addListener('pushNotificationReceived',e=>{
  if(e.data?.kind==='app_update'){last=0;void updates(false);return}
  if(!ready||localStorage[marker]!==ready)return
  const b=document.createElement('button')
  b.className='btn primary'
  b.style.cssText='position:fixed;top:5rem;left:10%;width:80%;z-index:9999'
  b.textContent=e.data?.test==='1'?'Test notification received':'Classroom update · View'
  b.onclick=()=>{b.remove();queued=e.data?.notice;deliver()}
  document.body.append(b);setTimeout(()=>b.remove(),7000)
 })
 push.addListener('registration',({value})=>handler?.(value))
 push.addListener('registrationError',()=>handler?.(null))
 release.addListener('progress',({percent})=>{
  const bar=document.querySelector('#ws-release progress')
  if(bar)bar.value=percent
 })
 api.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT'){ready=null;queued=null;handler=null;localStorage.removeItem(marker);push.unregister().catch(()=>{})}})
}
export function signedIn(id){
 if(!native||id===ready)return
 ready=id
 if(localStorage[marker]===id)toggle(true,id,false).catch(()=>{})
}
export async function toggle(enable,id,ask=true){
 const {push}=native
 async function save(action,token){
  const {error}=await client.functions.invoke('wordside-fcm',{body:{action,token}})
  if(error)throw Error('Android device registration could not reach Wordside. Please try again after the notification service is available.')
 }
 const old=localStorage['ws-device']
 if(!enable){
  if(old)await save('remove',old)
  handler=null
  await push.unregister()
  localStorage.removeItem(marker);localStorage.removeItem('ws-device')
  return
 }
 let {receive}=await push.checkPermissions()
 if(receive!=='granted'&&ask)({receive}=await push.requestPermissions())
 if(receive!=='granted')throw Error('Allow Wordside notifications in Android Settings.')
 return new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>{handler=null;reject(Error('Device registration timed out. Check your internet connection.'))},25000)
  handler=async token=>{
   try{
    if(!token||ready!==id)throw Error('Device unavailable.')
    await save('register',token)
    await native.release.subscribeUpdates().catch(()=>{})
    if(old&&old!==token)await save('remove',old)
    localStorage[marker]=id;localStorage['ws-device']=token;resolve()
   }catch(e){reject(e)}finally{handler=null;clearTimeout(timeout)}
  }
  push.register().catch(e=>{handler=null;clearTimeout(timeout);reject(e)})
 })
}
export async function testNotification(id){
 if(!native||ready!==id||localStorage[marker]!==id||!localStorage['ws-device'])throw Error('Enable device notifications first.')
 const {error}=await client.functions.invoke('wordside-fcm',{body:{action:'test',token:localStorage['ws-device']}})
 if(error)throw Error('Could not send a test notification. Check the connection or wait one minute and retry.')
}
function panel(title,body){
 const d=document.createElement('dialog')
 d.className='ws-install'
 d.innerHTML='<img width="84" src="./assets/sky/owl.webp" alt=""><h2></h2><p></p><div role="status"></div><button class="btn">Close</button>'
 d.querySelector('h2').textContent=title
 d.querySelector('p').textContent=body
 d.querySelector('button').onclick=()=>d.close()
 d.onclose=()=>d.remove()
 document.body.append(d);d.showModal();return d
}
export async function updates(manual){
 if(checking||document.querySelector('#ws-release')||(!manual&&(Date.now()-last<300000||document.querySelector('dialog[open],.workspace'))))return
 checking=true;last=Date.now()
 try{
  const {release:r,current,code}=await native.release.check()
  if(!r){if(manual)panel('Up to date','Wordside '+current);return}
  if(!Number.isInteger(r.minimum)||r.minimum<1||r.minimum>r.versionCode||typeof r.notes!=='string')throw Error()
  const required=code<r.minimum
  const d=panel(required?'Update required':'Wordside update available',current+' → '+r.versionName+' • '+(r.size/1048576).toFixed(1)+' MB\nWhat’s new\n'+r.notes+'\nAllow installation from Wordside if Android asks, then confirm.')
  d.id='ws-release'
  const close=d.querySelector('button'),status=d.querySelector('div')
  const start=document.createElement('button')
  start.className='btn primary';start.textContent='Update now';close.before(start)
  close.textContent=required?'Exit app':'Remind me later'
  if(required){d.oncancel=e=>e.preventDefault();close.onclick=()=>native.App.exitApp()}
  start.onclick=async()=>{
   start.disabled=true
   status.innerHTML='<progress max="100"></progress><button class="btn">Cancel download</button>'
   status.querySelector('button').onclick=()=>native.release.cancel()
   try{await native.release.install({version:r.versionCode});status.textContent='Confirm installation in Android.'}
   catch(e){status.textContent=e.message;if(required){close.textContent='Close and retry later';close.onclick=()=>d.close()}}
   finally{start.disabled=false;start.textContent='Retry'}
  }
  d.addEventListener('close',()=>{if(start.disabled)native.release.cancel()})
 }catch{if(manual)panel('Unable to check for updates','No verified release could be reached. Check your connection and try again.');else last=Date.now()-240000}
 finally{checking=false}
}
export function installButton(){
 const actions=document.querySelector('.sky-copy .entries')
 if(native||!actions||matchMedia('(display-mode: standalone)').matches||navigator.standalone)return
 const button=document.createElement('button')
 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
 button.className='btn';button.textContent=apple?'Install Wordside on iPhone / iPad':'Download Wordside'
 actions.after(button)
 button.onclick=async()=>{
  if(apple)return panel('Install Wordside','1. Open Wordside in Safari.\n2. Tap Share, then Add to Home Screen.\n3. Tap Add and open Wordside from your Home Screen.\n4. For notifications on iOS / iPadOS 16.4+, sign in and enable device notifications in Account.')
  if(!/Android/i.test(navigator.userAgent))return panel('Install Wordside','Choose Install from your browser menu if available, or continue using Wordside here.')
  const d=panel('Wordside for Android','Checking for the latest release…')
  try{
   const r=await (await fetch('/mobile/latest.json',{cache:'no-store'})).json()
   if(r.status!=='published'||r.packageName!=='com.wordside.app'||r.apk!=='https://wordside.pages.dev/mobile/'+Number(r.versionCode)+'.apk')throw Error()
   d.querySelector('p').textContent='Open the APK after downloading. If prompted, allow this browser to install apps, then confirm installation.'
   const a=document.createElement('a')
   a.href=r.apk;a.className='btn primary';a.textContent='Download '+r.versionName+' · '+(r.size/1048576).toFixed(1)+' MB'
   d.querySelector('button').before(a)
  }catch{d.querySelector('p').textContent='The signed Android release is being prepared. You can keep using Wordside here while it is being tested.'}
 }
}
