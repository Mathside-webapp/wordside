const common={deadline:'Upcoming deadlines',other:'Other classroom updates'};
const teacher={submission:'New student submissions',late:'Late submissions',retry:'Resubmission requests',resubmitted:'Work resubmitted'};
const student={activity:'New activities',performance:'New performance tasks',activity_update:'Activity updates',performance_update:'Performance task updates',feedback:'Grades and teacher feedback',decision:'Resubmission decisions',cleared:'Submission cleared'};
export async function notificationOptions({api,me,show,modal,device}){
 show('Notification settings','<section class="notice-preferences" aria-live="polite">Opening preferences…</section>');
 const box=modal.querySelector('.notice-preferences'),id=me.id;
 let data;
 try{const result=await api.from('alert_options').select('*').eq('recipient',id);if(result.error)throw result.error;data=result.data}catch{if(box.isConnected)box.textContent='Could not load your preferences. Reopen settings to retry.';return}
 if(!box.isConnected)return;
 const rows=Object.entries({...me.role==='teacher'?teacher:student,...common});
 const channels=['in_app','push'];
 box.innerHTML='<div class="notice-preference-actions"><button type="button" data-all="yes">Enable all</button><button type="button" data-all="no">Disable all</button></div><div class="notice-switch"><strong>Classroom notifications</strong><span>In-app</span><span>Push</span></div>'+rows.map(([k,label])=>'<div class="notice-switch"><span>'+label+'</span>'+channels.map(c=>'<input type="checkbox" role="switch" aria-label="'+label+' '+(c==='push'?'push':'in app')+'" data-key="'+k+'" data-channel="'+c+'" '+(data.find(x=>x.category===k)?.[c]===false?'':'checked')+'>').join('')+'</div>').join('')+'<small>Changes apply to future alerts. Existing history is kept. Push also needs device permission.</small><div class="notice-device">'+device+'</div><output aria-live="polite"></output>';
 const inputs=[...box.querySelectorAll('input')],out=box.querySelector('output');
 async function save(all,value){
 if(box.dataset.busy)return;box.dataset.busy='1';
 const before=inputs.map(i=>i.defaultChecked);
 if(all)inputs.forEach(i=>i.checked=value);
 const controls=box.querySelectorAll('input,button');controls.forEach(i=>i.disabled=true);out.textContent='Saving…';
 try{
 const payload=rows.filter(([k])=>all||k===value).map(([category])=>({recipient:id,category,...Object.fromEntries(inputs.filter(i=>i.dataset.key===category).map(i=>[i.dataset.channel,i.checked]))}));
 const {error}=await api.from('alert_options').upsert(payload);if(error)throw error;
 inputs.forEach(i=>i.defaultChecked=i.checked);out.textContent='Saved to your account.';
 }catch{inputs.forEach((i,n)=>i.checked=before[n]);out.textContent='Settings were not saved. Retry when connected.'}
 finally{delete box.dataset.busy;controls.forEach(i=>i.disabled=false)}
 }
 box.onchange=e=>save(false,e.target.dataset.key);
 box.querySelectorAll('[data-all]').forEach(b=>b.onclick=()=>save(true,b.dataset.all==='yes'));
}
