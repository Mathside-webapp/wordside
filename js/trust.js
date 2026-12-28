const key='wordside:storage-notice', version='3';
const pages={
 center:{title:'Trust Center',sections:[
 ['Your safety and privacy','Wordside supports authorized English classroom instruction and assessment. Contact the teacher or school responsible for your account if you need help with classroom records, access or a privacy request.'],
 ['Report a concern','Tell a trusted adult, teacher or school safeguarding officer about unsafe content or conduct. For technical help, email the developer using the contact below. Do not email passwords, LRNs, student files or confidential records.']]},
 terms:{title:'Terms and Conditions',sections:[
 ['Who may use Wordside','Use Wordside for authorized educational activities. Teachers must have their school’s authorization to enroll learners and manage educational records. Students should use the account provided by their teacher and follow school rules.'],
 ['Accounts and responsible use','Keep your credentials private. Do not impersonate others, access another account, disrupt the service or share personal information without authority. Report suspected misuse promptly.'],
 ['Classroom work and content','Submit only your own work or material you are authorized to use. Respect copyright, classmates and teachers. Teachers remain responsible for assessment instructions, grading, accommodations and official records.'],
 ['Access and records','Classroom access may change when a class ends or an account is removed. Keep appropriate records according to school policy. If the service is unavailable, contact your teacher for an alternative way to submit work.'],
 ['Questions and rights','For account access, correction or removal requests, contact your school. These terms do not limit rights available under applicable law.']]},
 privacy:{title:'Privacy Policy',sections:[
 ['Information handled','Wordside handles account and profile information, classroom membership, assessment submissions, grades, feedback, notifications and attachments. Profile pictures and other files are handled when uploaded. Where authorized, schools may use student identifiers such as an LRN to manage enrollment.'],
 ['Purpose','This information supports authentication, classroom management, assessment, feedback, educational records and service operation. Teachers should collect only information necessary for their authorized educational purposes.'],
 ['Access and storage','Authorized teachers can view student work and records in their classes. Group assessments can share information with assigned members as directed by the classroom workflow. Account and academic records are stored in a database, while uploaded files are stored in private object storage.'],
 ['Browser storage and notifications','Your browser may retain a sign-in session, unfinished work, preferences and the cookie notice acknowledgment. Device notification permission is managed separately. Wordside does not use advertising or analytics cookies.'],
 ['Retention, safety and requests','Retention of classroom records must follow school policy and applicable requirements. Ask your school about its retention schedule, authorized recipients and privacy contact. You may request access, correction or appropriate removal and raise privacy concerns through your school or its privacy officer. Sign out on shared devices and clear local data only after confirming your work has been received.'],
 ['Privacy questions','Contact the school responsible for your account. You can also consult the National Privacy Commission (privacy.gov.ph) for information on Philippine data privacy rights.']]},
 cookies:{title:'Cookie Policy',sections:[
 ['Essential browser storage','Wordside uses browser storage to maintain sign-in, remember interface and notice preferences, and recover unfinished work. Some local information may remain after signing out.'],
 ['Optional cookies','Wordside does not use optional advertising or analytics cookies. Browser notification permissions and subscriptions are managed separately.'],
 ['Managing browser data','You can review the notice in Cookie Preferences. Use your browser’s site-data settings to remove stored information. Clearing site data may sign you out and remove unfinished work, so confirm submissions first.']]},
 preferences:{title:'Cookie Preferences',sections:[
 ['Essential storage','Always used when needed for account access, site operation and draft recovery.'],
 ['Optional advertising and analytics','Wordside does not use these cookies. There are no optional cookie categories to enable. Your acknowledgment is saved in this browser profile.']]},
 english:{title:'Student help · English',sections:[['Stay safe','Your teacher can see the work you submit. On a shared device, sign out when you finish. Never share your password. If you see a mistake or feel unsafe, tell your teacher or another trusted adult.']]},
 filipino:{title:'Gabay sa mag-aaral · Filipino',sections:[['Manatiling ligtas','Makikita ng guro mo ang gawaing ipinasa mo. Kung may ibang gumagamit ng device, mag-sign out pagkatapos. Huwag ibigay ang iyong password. Kung may mali o nakakaramdam ka ng panganib, sabihin ito sa iyong guro o sa nakatatandang pinagkakatiwalaan mo.']]}
};
const box=document.createElement('dialog');
box.id='trust-box';
box.setAttribute('aria-labelledby','trust-title');
box.addEventListener('click',e=>e.stopPropagation());
document.body.append(box);
let note=null,ack=false,choice=null;
try{choice=JSON.parse(localStorage.getItem(key));ack=choice?.version===version}catch{}
function accept(selection){
 ack=true;choice={version,selection};
 try{localStorage.setItem(key,JSON.stringify(choice))}catch{}
 note?.remove();note=null;
}
function notice(){
 if(ack||note)return;
 note=document.createElement('section');
 note.id='trust-note';
 note.setAttribute('role','region');
 note.setAttribute('aria-labelledby','storage-title');
 note.innerHTML='<div class="storage-copy"><strong id="storage-title">Cookies and browser storage</strong><p>Wordside uses essential storage to keep you signed in and save unfinished work. No optional advertising or analytics cookies are used. Either choice keeps essential storage available.</p><a href="#trust/cookies">Cookie policy</a> · <a href="#trust/preferences">Preferences</a></div><div class="storage-actions"><button type="button" class="storage-reject" data-choice="reject">Reject all</button><button type="button" data-choice="accept">Accept all</button></div>';
 note.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>accept(b.dataset.choice));
 document.body.append(note);
}
notice();
const mail='<a class="developer-mail" href="https://mail.google.com/mail/?view=cm&fs=1&to=learningmathside%40gmail.com&su=Wordside" target="_blank" rel="noopener noreferrer" aria-label="Email the developer in Gmail (opens in a new tab)" title="Email the developer in Gmail"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m4 6 7 5.5q1 .8 2 0L20 6"/></svg></a>';
function link(id,label){
 const a=document.createElement('a');a.href='#trust/'+id;a.textContent=label;return a;
}
function render(){
 const id=location.hash==='#trust/contact'?'center':location.hash.slice(7);
 if(!location.hash.startsWith('#trust/')||!Object.hasOwn(pages,id)){if(box.open)box.close();return}
 box.innerHTML='<div class="trust-top"><h2 id="trust-title" tabindex="-1"></h2><button type="button" aria-label="Close" title="Close">×</button></div><article></article>';
 box.querySelector('button').onclick=()=>box.close();
 box.querySelector('h2').textContent=pages[id].title;
 const el=box.querySelector('article');
 if(id!=='center'){
 const back=link('center','‹ Trust Center');back.className='trust-back';el.append(back);
 }
 for(const [heading,body] of pages[id].sections){
  const section=document.createElement('section');section.className='trust-section';
  const h=document.createElement('h3');h.textContent=heading;
  const p=document.createElement('p');p.textContent=body;
  section.append(h,p);el.append(section);
 }
 if(id==='center'){
 const list=document.createElement('nav');list.className='trust-documents';list.setAttribute('aria-label','Wordside policies');
 for(const k of ['terms','privacy','cookies','preferences','english','filipino']){
  const row=document.createElement('div');row.className='trust-document';
  const title=document.createElement('span');title.textContent=pages[k].title;
  const show=link(k,'Show');show.className='trust-show';show.setAttribute('aria-label','Show '+pages[k].title);
  row.append(title,show);list.append(row);
 }
 el.prepend(list);
 const contact=document.createElement('div');contact.className='trust-contact';contact.innerHTML='<span>Email the developer</span>'+mail;el.append(contact);
 }
 if(id==='preferences'){
 const status=document.createElement('p');status.className='trust-ack';status.textContent=ack?(choice.selection==='accept'?'Accept all saved in this browser.':'Reject all saved in this browser.'):'Choose your cookie preferences. Essential storage remains available either way.';
 const actions=document.createElement('div');actions.className='storage-actions';for(const [value,label] of [['reject','Reject all'],['accept','Accept all']]){const b=document.createElement('button');b.type='button';b.className=value==='reject'?'storage-reject':'';b.textContent=label;b.onclick=()=>{accept(value);box.close()};actions.append(b)}el.append(status,actions);
 }
 if(!box.open)box.showModal();
 box.scrollTop=0;box.querySelector('h2').focus({preventScroll:true});
}
box.addEventListener('close',()=>{if(!box.open&&location.hash.startsWith('#trust/'))history.replaceState(null,'',location.pathname+location.search)});
window.addEventListener('hashchange',render);
render();
