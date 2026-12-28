import './account-controls.css';
const common={deadline:'Upcoming deadlines',team:'Group and partner updates',class:'Classroom updates',system:'System announcements',other:'Other classroom notices'};
const teacher={submission:'New student submissions',late:'Late submissions',retry:'Resubmission requests',resubmitted:'Work resubmitted',reply:'Responses to feedback'};
const student={activity:'New activities',performance:'New performance tasks',missed:'Missed assessments',grade:'Assessment grades',feedback:'Teacher feedback',decision:'Resubmission decisions',cancel:'Assessment cancellation'};
export async function preferences({api,me,show,modal,device}){
 show('Notification settings','<section class="account-controls" aria-live="polite">Loading settings…</section>');
 const box=modal.querySelector('.account-controls'),id=me.id;
 const {data,error}=await api.from('alert_options').select('*').eq('recipient',id);
 if(!box.isConnected)return;
 if(error){box.textContent='Could not load your notification settings. Reopen settings to retry.';return}
 const rows=Object.entries({...me.role==='teacher'?teacher:student,...common});
 const channels=['in_app','push'];
 box.innerHTML='<div class="account-tools"><button type="button" data-all="yes">Enable all</button><button type="button" data-all="no">Disable all</button>'+device+'</div><div class="switch-line"><strong>Optional updates</strong><span>In-app</span><span>Push</span></div>'+rows.map(([k,label])=>'<div class="switch-line"><span>'+label+'</span>'+channels.map(c=>'<input type="checkbox" role="switch" aria-label="'+label+' '+(c==='push'?'push':'in app')+'" data-key="'+k+'" data-channel="'+c+'" '+(data.find(x=>x.category===k)?.[c]===false?'':'checked')+'>').join('')+'</div>').join('')+'<small>Push also requires permission on this device. Security and required privacy notices stay on.</small><output></output>';
 const inputs=[...box.querySelectorAll('input')],out=box.querySelector('output');
 async function save(changed,value){
 const before=inputs.map(i=>i.defaultChecked);
 if(changed)inputs.forEach(i=>i.checked=value);
 const controls=box.querySelectorAll('input,button');controls.forEach(i=>i.disabled=true);out.textContent='Saving…';
 try{
 const payload=rows.filter(([k])=>changed||k===value).map(([category])=>({recipient:id,category,...Object.fromEntries(inputs.filter(i=>i.dataset.key===category).map(i=>[i.dataset.channel,i.checked]))}));
 const {error}=await api.from('alert_options').upsert(payload);if(error)throw error;
 inputs.forEach(i=>i.defaultChecked=i.checked);out.textContent='Saved to your account.';
 }catch{inputs.forEach((i,n)=>i.checked=before[n]);out.textContent='Settings were not saved. Please retry.'}
 finally{controls.forEach(i=>i.disabled=false)}
 }
 box.onchange=e=>save(false,e.target.dataset.key);
 box.querySelectorAll('[data-all]').forEach(b=>b.onclick=()=>save(true,b.dataset.all==='yes'));
}
export function credentials({api,modal,show,icon,signOut,role},mode='verify'){
 const recovery=mode==='recover';
 const field=(label,name)=>'<label>'+label+'<span class="secret-row"><input type="password" required name="'+name+'" autocomplete="'+(name==='old'?'current-password':'new-password')+'"><button type="button" title="Show password" aria-label="Show password">'+icon('eye',20)+'</button></span></label>';
 function form(title,html,submit,run){
 show(title,'<form class="account-controls">'+html+'<button class="btn" type="submit">'+submit+'</button></form>');
 const f=modal.querySelector('form'),status=modal.querySelector('[role=alert]');
 f.querySelectorAll('.secret-row button').forEach(b=>b.onclick=()=>{const i=b.previousElementSibling;i.type=i.type==='password'?'text':'password';b.title=i.type==='text'?'Hide password':'Show password';b.setAttribute('aria-label',b.title)});
 f.onsubmit=async e=>{e.preventDefault();e.stopPropagation();const b=f.querySelector('[type=submit]');if(b.disabled)return;b.disabled=true;status.textContent='Please wait…';
 try{await run(Object.fromEntries(new FormData(f)),status,f)}catch{status.textContent='Could not reach account services. Please retry.'}finally{b.disabled=false}};
 return f;
 }
 if(mode==='forgot'){
 form('Teacher password recovery','<label>Verified teacher email<input required type="email" autocomplete="email" maxlength="254" name="email"></label><small>Students should ask their teacher for a password reset.</small>','Send reset link',async({email},status,f)=>{
 const {error}=await api.functions.invoke('teacher-recovery',{body:{email:email.trim()}});
 status.textContent=error?'Could not request a reset link. Please try again later.':'If this email belongs to an eligible teacher, a reset link will arrive shortly.';
 if(!error)f.querySelector('button[type=submit]').hidden=true;
 });return;
 }
 function next(old){
 const f=form(recovery?'Reset password':'Choose a new password',field('New password','fresh')+'<meter min="0" max="4" value="0" aria-label="Password strength"></meter><small>Use at least 12 characters, up to 72 bytes, without surrounding spaces.</small>'+field('Confirm password','confirm'),'Save password',async({fresh,confirm},s,form)=>{
 if(fresh!==confirm)return s.textContent='Passwords do not match.';
 if(fresh===old||fresh.length<12||fresh.trim()!==fresh||new TextEncoder().encode(fresh).length>72)return s.textContent='Choose a different password that meets the requirements.';
 const {error}=await api.auth.updateUser({password:fresh,...old?{current_password:old}:{}});
 if(error)return s.textContent='Password was not changed. Verify your sign-in again or request a fresh link.';
 form.reset();old=undefined;
 const result=await api.auth.signOut({scope:'others'});
 if(!form.isConnected)return;
 show('Password updated','<section class="account-controls"><p>'+(result.error?'Other sessions could not be signed out. Review your account security.':'Your new password is ready.')+'</p><button type="button" class="btn" data-action="logout">Return to sign in</button></section>');
 });
 f.elements.fresh.oninput=e=>{const v=e.target.value;f.querySelector('meter').value=Number(v.length>=8)+Number(v.length>=12)+Number(v.length>=16)+Number(/[0-9]/.test(v)&&/[^a-z0-9]/i.test(v))};
 }
 if(recovery)return next();
 form('Verify your password',field('Current password','old')+(role==='student'?'<small>Forgot your password? Ask your teacher for a reset.</small>':'<button type="button" data-action="forgot">Forgot password?</button>'),'Verify password',async({old},s,f)=>{
 const {data:{user}}=await api.auth.getUser();
 if(!user?.email)return s.textContent='Sign in again to continue.';
 const {data,error}=await api.functions.invoke('verify-password',{body:{password:old}});
 if(!f.isConnected)return;
 if(error||data?.id!==user.id)return s.textContent=data?.limited?'Too many attempts. Wait before retrying.':error?'Verification unavailable. Please retry.':'Incorrect current password.';
 if((await api.auth.getUser()).data.user?.id!==user.id)return s.textContent='Sign in again to continue.';f.reset();next(old);
 });
}
