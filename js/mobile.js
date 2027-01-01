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

// A PWA is installed by the browser, not downloaded as a separately signed APK.
let installPrompt=null
const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event})
window.addEventListener('appinstalled',()=>{
 installPrompt=null
 document.querySelector('.ws-download-row')?.remove()
 const d=document.querySelector('#ws-pwa-install')
 if(d?.open) d.close()
})
const downloadIcon='<svg class="ico" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>'
const androidIcon='<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="currentColor"><path d="m6.2 6.2-1.8-3a.6.6 0 0 1 1-.6l1.9 3.1a11 11 0 0 1 9.4 0l1.9-3.1a.6.6 0 0 1 1 .6l-1.8 3A10.5 10.5 0 0 1 23 15H1a10.5 10.5 0 0 1 5.2-8.8Z"/><circle cx="7.4" cy="11" r="1.1" fill="#fff"/><circle cx="16.6" cy="11" r="1.1" fill="#fff"/><rect x="3" y="16.5" width="18" height="4.5" rx="2"/></svg>'
const appleIcon='<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="currentColor"><path d="M15.9 2c.1 1.5-.5 2.8-1.4 3.7-.8.9-2 1.5-3.2 1.4-.2-1.4.5-2.7 1.4-3.5A5.6 5.6 0 0 1 15.9 2ZM20.8 17c-.6 1.3-.9 1.9-1.7 3-.9 1.2-2 2-3.2 2-1.1 0-2-.7-3.6-.7-1.6 0-2.6.7-3.7.7-1.2 0-2.2-1-3.1-2.2C3.3 17 2.2 13.5 3.8 10.2c.9-1.9 2.6-3.1 4.5-3.1 1.4 0 2.6.8 3.8.8 1 0 2.4-.9 4-.8 1.5 0 3 .8 4.1 2.2-2.9 1.7-2.7 5.8.6 7.7Z"/></svg>'
export function installButton(){
 const actions=document.querySelector('.sky-copy .entries')
 if(native||!actions||installed()||actions.querySelector('.ws-download-row'))return
 actions.classList.add('ws-install-entries')
 const accountRow=document.createElement('div')
 accountRow.className='ws-account-row'
 accountRow.append(...actions.children)
 actions.append(accountRow)
 const row=document.createElement('div')
 row.className='ws-download-row'
 const button=document.createElement('button')
 button.type='button';button.className='btn ws-download';button.innerHTML=downloadIcon+'Download Wordside'
 row.append(button);actions.append(row)
 button.onclick=showInstall
}
function showInstall(){
 if(document.querySelector('#ws-pwa-install'))return
 const d=document.createElement('dialog')
 d.className='ws-install ws-platform-dialog';d.id='ws-pwa-install'
 d.setAttribute('aria-labelledby','ws-pwa-title')
 d.innerHTML='<button type="button" class="ws-install-close" aria-label="Close">×</button><img class="ws-install-owl" src="./assets/sky/owl.webp" alt=""><h2 id="ws-pwa-title">Download Wordside</h2><div class="ws-install-content"></div>'
 d.querySelector('.ws-install-close').onclick=()=>d.close()
 const content=d.querySelector('.ws-install-content')
 function choose(){
  content.innerHTML='<p>Choose your device to install Wordside.</p><div class="ws-platforms"><button type="button" class="btn ws-platform android">'+androidIcon+'<span>Android</span></button><button type="button" class="btn ws-platform ios">'+appleIcon+'<span>iOS</span></button></div>'
  content.querySelector('.android').onclick=async()=>{
   if(installed()){guide('Already installed','<p>Wordside is already installed on this device.</p>');return}
   if(installPrompt){
    const prompt=installPrompt;installPrompt=null
    try{await prompt.prompt();const result=await prompt.userChoice;if(result.outcome==='accepted'){d.close();return}}catch{}
   }
   guide('Install on Android','<ol><li>Open Wordside in Chrome or another browser that supports web app installation.</li><li>Open the browser menu <strong>⋮</strong>.</li><li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>, then confirm.</li><li>Open Wordside from your Home screen and enable device notifications in Account.</li></ol>')
  }
  content.querySelector('.ios').onclick=()=>guide('Install on iPhone or iPad','<ol><li>Open Wordside in <strong>Safari</strong>.</li><li>Tap <strong>Share</strong> (the square with an upward arrow).</li><li>Choose <strong>Add to Home Screen</strong>. Turn on <strong>Open as Web App</strong> if shown, then tap Add.</li><li>Open Wordside from your Home Screen, sign in, and enable device notifications in Account.</li></ol><small>Push notifications require iOS / iPadOS 16.4 or newer.</small>')
 }
 function guide(title,html){
  d.querySelector('h2').textContent=title
  content.innerHTML=html+'<button type="button" class="btn ws-install-back">Back</button><button type="button" class="btn primary ws-install-done">Done</button>'
  content.querySelector('.ws-install-back').onclick=()=>{d.querySelector('h2').textContent='Download Wordside';choose()}
  content.querySelector('.ws-install-done').onclick=()=>d.close()
 }
 choose();d.onclose=()=>{d.remove();if(document.contains(document.querySelector('.ws-download')))document.querySelector('.ws-download')?.focus()}
 document.body.append(d);d.showModal()
}
