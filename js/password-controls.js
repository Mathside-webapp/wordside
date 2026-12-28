export function passwordControls({api,show,modal,icon,role},mode='verify'){
 if(mode!=='forgot'&&role!=='teacher')return;
 const isRecovery=mode==='recover';
 const waitText=seconds=>{
 const mins=Math.max(1,Math.ceil(Number(seconds||0)/60)),h=Math.floor(mins/60),m=mins%60;
 return (h?h+' hour'+(h===1?'':'s'):'')+(h&&m?' and ':'')+(m?m+' minute'+(m===1?'':'s'):'');
 };
 const secret=(label,name,allowReveal=true)=>'<label class="password-control">'+label+'<span class="password-input"><input name="'+name+'" required type="password" autocomplete="'+(name==='old'?'current-password':'new-password')+'">'+(allowReveal?'<button class="password-eye" type="button" title="Show password" aria-label="Show password">'+icon('eye',20)+'</button>':'')+'</span></label>';
 function form(title,body,label,run){
 show(title,'<form id="password" class="password-controls">'+body+'<button class="btn primary" type="submit">'+label+'</button></form>');
 const f=modal.querySelector('form'),status=modal.querySelector('[role=alert]');
 f.querySelectorAll('.password-eye').forEach(b=>b.onclick=()=>{const i=b.previousElementSibling;i.type=i.type==='password'?'text':'password';const visible=i.type==='text';b.innerHTML=icon(visible?'eye-off':'eye',20);b.title=visible?'Hide password':'Show password';b.setAttribute('aria-label',b.title)});
 f.onsubmit=async e=>{
 e.preventDefault();e.stopPropagation();const b=f.querySelector('[type=submit]');if(b.disabled||f.dataset.busy==='1')return;f.dataset.busy='1';b.disabled=true;status.textContent='Please wait…';
 try{await run(Object.fromEntries(new FormData(f)),status,f)}catch{if(f.isConnected)status.textContent='Could not reach account services. Please retry.'}
 finally{if(f.isConnected){delete f.dataset.busy;b.disabled=false;f.dispatchEvent(new Event('input'))}}
 };
 return f;
 }
 function cooldown(data){return 'You can change your password once every 24 hours. Try again in '+waitText(data.retry_seconds)+'.'}
 if(mode==='forgot'){
 form('Teacher password recovery','<p>Enter your verified teacher email. Students should ask their teacher for a reset.</p><p>Three reset requests are allowed. After the third, wait five hours before requesting another.</p><label>Registered email<input name="email" type="email" required maxlength="254" autocomplete="email"></label>','Send reset link',async({email},status,f)=>{
 const {data,error}=await api.functions.invoke('teacher-recovery',{body:{email:email.trim()}});
 if(!f.isConnected)return;
 if(error||!data)return status.textContent='Could not request a reset link. Try again later.';
 if(!data.accepted){status.textContent='Reset limit reached. Try again in '+waitText(data.retry_seconds)+'.';return}
 status.textContent='If this email belongs to an eligible teacher, check your inbox. '+(data.remaining?'Requests remaining: '+data.remaining+'.':'Your five-hour cooldown has started.');
 });return;
 }
 function next(old){
 const f=form(isRecovery?'Reset password':'Choose a new password',secret('New password','fresh')+'<meter min="0" max="4" value="0" aria-label="Password strength"></meter><small>Use 12 or more characters, up to 72 bytes, without surrounding spaces.</small>'+secret('Confirm new password','confirm',false)+'<small class="password-match" aria-live="polite"></small>'+(!isRecovery?'<small>Only one verified change attempt per account every 24 hours.</small>':''),'Save password',async({fresh,confirm},status,form)=>{
 if(fresh!==confirm||!valid(fresh))return status.textContent='Enter matching passwords that meet the requirements.';
 let ok=false,warn=false;
 if(isRecovery){
 const {error}=await api.auth.updateUser({password:fresh});ok=!error;
 if(ok){const r=await api.auth.signOut({scope:'others'});warn=!!r.error}
 }else{
 const {data,error}=await api.functions.invoke('verify-password',{body:{action:'change',password:old,fresh,confirm}});
 if(data?.cooldown)return status.textContent=cooldown(data);
 if(error||!data?.ok)return status.textContent=data?.limited?'Too many verification attempts. Try later.':data?.changeFailed?'The change did not complete. The 24-hour cooldown applies to the verified attempt.':'Password not changed. Verify your current password again.';
 ok=true;warn=!data.sessionsRevoked;
 }
 if(!ok)return status.textContent='This recovery session could not change your password. Request a new link.';
 form.reset();old=undefined;
 try{await api.auth.signOut({scope:'local'})}catch{}
 show('Password updated','<p>Your password has been changed.</p>'+(warn?'<p>Other sessions may remain active. Contact your school if needed.</p>':'')+'<button type="button" class="btn primary" id="password-return">Return to sign in</button>');
 modal.querySelector('#password-return').onclick=()=>{history.replaceState(null,'','/');location.reload()};
 });
 const valid=v=>v.length>=12&&v.trim()===v&&new TextEncoder().encode(v).length<=72&&v!==old;
 const sync=()=>{
 const v=f.elements.fresh.value,confirm=f.elements.confirm.value;
 f.querySelector('meter').value=Number(v.length>=8)+Number(v.length>=12)+Number(v.length>=16)+Number(/[0-9]/.test(v)&&/[^a-z0-9]/i.test(v));
 f.querySelector('.password-match').textContent=confirm?(v===confirm?'Passwords match.':'Passwords do not match.'):'Re-enter the new password.';
 const b=f.querySelector('[type=submit]');b.disabled=f.dataset.busy==='1'||!valid(v)||!confirm||v!==confirm;
 };
 f.addEventListener('input',sync);sync();
 }
 if(isRecovery)return next();
 form('Verify current password',secret('Current password','old')+'<p>Verify your current password first. You may change it once every 24 hours.</p>'+(role==='teacher'?'<button type="button" class="textlink" data-action="forgot">Forgot password?</button>':'<small>If you forgot your password, contact your teacher.</small>'),'Verify password',async({old},status,f)=>{
 const {data,error}=await api.functions.invoke('verify-password',{body:{action:'verify',password:old}});
 if(!f.isConnected)return;
 if(data?.cooldown)return status.textContent=cooldown(data);
 if(error||!data?.ok)return status.textContent=data?.limited?'Too many verification attempts. Try again later.':error?'Could not verify your password. Try again.':'Incorrect current password. If you use Google only, continue signing in with Google.';
 f.reset();next(old);
 });
}
