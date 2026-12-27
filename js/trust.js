const email='learningmathside@gmail.com', key='wordside:storage-notice', version='1'
const pages={
 english:['Student help · English','Your teacher can see the work you submit. On a shared device, sign out when you finish. If you see a mistake or feel unsafe, tell your teacher or another trusted adult. Never share your password.'],
 filipino:['Gabay sa mag-aaral · Filipino','Makikita ng guro mo ang gawaing ipinasa mo. Kung may ibang gumagamit ng device, mag-sign out pagkatapos. Kung may mali o nakakaramdam ka ng panganib, sabihin ito sa iyong guro o sa nakatatandang pinagkakatiwalaan mo. Huwag ibigay ang iyong password.'],
 center:['Trust Center','Wordside is a classroom pilot for fictional data pending school approval. For corrections, deletion or account access, contact the teacher or school administrator who provided your account. Report safety concerns privately to a trusted adult or school safeguarding officer.'],
 terms:['Terms and Conditions','Use Wordside for authorized classroom work. Keep credentials private and submit only work you have permission to share. This pilot is for fictional data pending school approval.'],
 privacy:['Privacy Policy','The pilot uses essential session storage and saves drafts on this device. The local demo stores fictional data in this browser. Connected classrooms store profiles, class work and grades in your school’s classroom database. Your teacher can read submitted work. Clear site data on shared devices after saving your work. No advertising or analytics cookies are used.'],
 cookies:['Cookie Policy','Sign-in storage keeps your session active. Local storage can hold drafts, assessment page position, alert preferences, the storage notice version and fictional demo data. Browser permissions control notifications separately. Local data can survive sign-out. Confirm your work was received before clearing site data.'],
 preferences:['Cookie Preferences','Only essential browser storage is used in this pilot. There are no optional advertising or analytics cookies to switch on. This acknowledgment applies to this browser profile. Clear site data in browser settings to remove saved preferences and drafts.'],
 contact:['Message the Developer','For sensitive reports, ask the school privately for a secure channel. Never email passwords, LRNs, confidential records or student files. Opening your email app creates a draft. You decide whether to send it.']
}
const box=document.createElement('dialog')
box.id='trust-box'
box.addEventListener('click',e=>e.stopPropagation())
box.setAttribute('aria-labelledby','trust-title')
document.body.append(box)
let note,ack=false
try{ack=localStorage.getItem(key)===version}catch{}
function accept(){
 ack=true
 try{localStorage.setItem(key,version)}catch{}
 note?.remove()
}
function notice(){
 if(ack||note||!document.querySelector('#trust-links'))return
 note=document.createElement('aside')
 note.id='trust-note'
 note.innerHTML='<span>Wordside uses essential browser storage for sign-in and drafts. On shared devices, sign out after use. <a href="#trust/preferences">Storage details</a></span><button>Got it</button>'
 note.querySelector('button').onclick=accept
 document.body.append(note)
}
const observer=new MutationObserver(()=>{
 if(!document.querySelector('#trust-links')){note?.remove();note=null}
 else notice()
})
observer.observe(document.querySelector('#page'),{childList:true})
notice()
function contact(el){
 el.insertAdjacentHTML('beforeend','<p>'+email+' <button type="button" aria-label="Copy email address">⧉</button></p><form><label>Subject<select></select></label><label>Message<textarea rows="4" maxlength="1200" required></textarea></label><button>Open email app</button></form><div role="status"></div>')
 const status=el.querySelector('[role=status]')
 el.querySelector('button').onclick=async()=>{
  try{await navigator.clipboard.writeText(email);status.textContent='Address copied.'}
  catch{status.textContent='Select the address above to copy it manually.'}
 }
 const form=el.querySelector('form')
 for(const label of ['General inquiry','Technical issue','Privacy concern','Data access request','Account assistance','Copyright complaint','Child safety concern','Accessibility issue','Suggestion'])form.querySelector('select').add(new Option(label))
 form.onsubmit=e=>{
  e.preventDefault();e.stopPropagation()
  const msg=form.querySelector('textarea').value.trim()
  if(!msg){status.textContent='Enter a message first.';return}
  status.textContent='If your email app does not open, copy the address above.'
  location.href='mailto:'+email+'?subject='+encodeURIComponent('Wordside • '+form.querySelector('select').value)+'&body='+encodeURIComponent(msg)
 }
}
function render(){
 const id=location.hash.slice(7)
 if(!location.hash.startsWith('#trust/')||!Object.hasOwn(pages,id)){box.close();return}
 box.innerHTML='<div class="trust-top"><h2 id="trust-title" tabindex="-1"></h2><button aria-label="Close">×</button></div><article><nav aria-label="Trust Center"></nav><p></p></article>'
 box.querySelector('button').onclick=()=>box.close()
 box.querySelector('h2').textContent=pages[id][0]
 const el=box.querySelector('article')
 el.querySelector('p').textContent=pages[id][1]
 for(const k of Object.keys(pages)){
  if(k===id||id!=='center'&&k!=='center'&&!(['terms','teacher','student'].includes(id)&&['terms','teacher','student'].includes(k))&&!(['privacy','english','filipino'].includes(id)&&['privacy','english','filipino'].includes(k)))continue
  const a=document.createElement('a');a.href='#trust/'+k;a.textContent=pages[k][0];el.querySelector('nav').append(a)
 }
 if(id==='contact')contact(el)
 else{
  const b=document.createElement('button')
  b.textContent=id==='preferences'?'Got it':'Print or save PDF'
  b.onclick=id==='preferences'?()=>{accept();box.close()}:()=>window.print()
  el.append(b)
 }
 if(!box.open)box.showModal()
 box.scrollTop=0
 box.querySelector('h2').focus({preventScroll:true})
}
box.addEventListener('close',()=>{if(!box.open&&location.hash.startsWith('#trust/'))history.replaceState(null,'',location.pathname+location.search)})
window.addEventListener('hashchange',render)
render()
// Drafts are available only in a local review build. Never fetch a draft on the public host.
if(['localhost','127.0.0.1'].includes(location.hostname)){
 fetch('./review-only.json').then(r=>r.ok?r.json():null).then(data=>{
  if(data){Object.assign(pages,data);render()}
 }).catch(()=>{})
}
