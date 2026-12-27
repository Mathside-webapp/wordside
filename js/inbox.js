export function inbox({api,current,icon,show,esc,fmt,toast,settings,openWork}){
 let owner="",rows=[],job=null,initialized=false;
 function badge(){
  const num=rows.filter(r=>!r.seen).length;
  const bell=document.querySelector(".word-bell");
  if(!bell)return;
  bell.querySelector("span").textContent=num?String(num):"";
  bell.setAttribute("aria-label","Notifications"+(num?", "+num+" unread":""));
 }
 function paint(){
  const list=document.querySelector("#notice-list");
  if(!list)return;
  const dlg=list.closest("dialog");if(dlg){dlg.querySelector("[data-read]").disabled=!rows.some(n=>!n.seen);dlg.querySelector("[data-clear-read]").disabled=!rows.some(n=>n.seen&&!n.essential);const count=dlg.querySelector("[data-unread]");if(count)count.textContent=rows.filter(n=>!n.seen).length+" unread"}
  list.innerHTML=rows.map(n=>'<article class="notice-entry '+(n.seen?"":"unread")+'"><button type="button" data-notice="'+n.id+'"><strong>'+esc(n.heading)+'</strong><span>'+esc(n.detail)+'</span><small>'+esc(fmt(n.available))+'</small></button>'+(n.essential?'':'<button type="button" title="Delete notification" aria-label="Delete notification" data-dismiss="'+n.id+'">'+icon("trash-2",17)+'</button>')+'</article>').join("")||"<p>No notifications in the past seven days.</p>";
 }
 async function sync(force=false){
  if(!owner||!api||document.hidden||current()!==owner)return;
  if(job){await job;if(!force)return;}
  const id=owner;
  const request=(async()=>{
   const {data:items,error}=await api.from("notices").select("id,work,response,heading,detail,available,seen").eq("recipient",id).order("available",{ascending:false}).limit(60);
   if(current()!==id||owner!==id)return;
   if(error)throw error;
   const security=await api.from("account_alerts").select("id,heading,detail,available,seen").eq("recipient",id).order("available",{ascending:false}).limit(30);
   if(current()!==id||owner!==id)return;
   if(security.error)throw security.error;
   const data=[...items,...security.data.map(n=>({...n,essential:true}))].sort((a,b)=>Date.parse(b.available)-Date.parse(a.available));
   const fresh=initialized&&data.find(x=>!x.seen&&!rows.some(y=>y.id===x.id));
   rows=data;initialized=true;badge();
   if(document.querySelector("#notice-list")?.closest("dialog")?.open)paint();
   else if(fresh&&!document.querySelector("dialog[open]"))toast(fresh.detail);
  })();
  job=request;
  try{await request}finally{if(job===request)job=null}
 }
 function bell(){
  if(!api||!current())return "";
  if(owner!==current()){rows=[];job=null;initialized=false;owner=current()}
  queueMicrotask(()=>{badge();sync().catch(()=>{})});
  return '<button class="word-bell" type="button" title="Notifications" aria-label="Notifications" data-action="inbox">'+icon("bell",22)+'<span></span></button>';
 }
 async function open(){
  show("Notifications",'<div class="notice-toolbar"><span data-unread aria-live="polite">Notifications</span><div class="notice-actions"><button type="button" class="notice-tool" title="Mark all read" aria-label="Mark all read" data-read disabled>'+icon("check-check",20)+'</button><button type="button" class="notice-tool notice-delete" title="Delete read notifications" aria-label="Delete read notifications" data-clear-read disabled>'+icon("trash-2",20)+'</button>'+settings(true)+'</div></div><div id="notice-list" aria-live="polite">Checking notifications…</div>');
  const list=document.querySelector("#notice-list"),dlg=list.closest("dialog");
  paint();
  dlg.querySelector("[data-read]").onclick=async e=>{
    const button=e.currentTarget;button.disabled=true;
    const error=(await Promise.all(["notices","account_alerts"].map(t=>api.from(t).update({seen:true}).eq("recipient",owner).eq("seen",false)))).some(r=>r.error);
    if(!error){rows.forEach(n=>n.seen=true);badge();paint()}else dlg.querySelector("[role=alert]").textContent="Unable to mark notifications read.";
    if(error)button.disabled=false;
  };
  dlg.querySelector("[data-clear-read]").onclick=async e=>{
   const button=e.currentTarget,ids=rows.filter(n=>n.seen&&!n.essential).map(n=>n.id);if(!ids.length)return;
   button.disabled=true;
   const {error}=await api.from("notices").delete().eq("recipient",owner).eq("seen",true).in("id",ids);
   if(!error){rows=rows.filter(n=>!ids.includes(n.id));badge();paint()}else {dlg.querySelector("[role=alert]").textContent="Unable to delete read notifications.";button.disabled=false}
  };
  list.onclick=async e=>{
   const b=e.target.closest("button");if(!b)return;
   const n=rows.find(x=>x.id===(b.dataset.notice||b.dataset.dismiss));if(!n)return;
   try{
    b.disabled=true;
    const {error}=await (b.dataset.dismiss?api.from("notices").delete():api.from(n.essential?"account_alerts":"notices").update({seen:true})).eq("recipient",owner).eq("id",n.id).select("id").single();
    if(error)throw error;
    if(b.dataset.dismiss)rows=rows.filter(x=>x.id!==n.id);else n.seen=true;
    badge();paint();
    if(!n.essential&&!b.dataset.dismiss&&list.isConnected&&dlg.open)await openWork(n);
   }catch{if(dlg.open)dlg.querySelector("[role=alert]").textContent=b.dataset.dismiss?"Could not delete this notification. Try again.":"Could not open this update. Refresh your classroom.";else toast("Unable to open this update.")}
   finally{b.disabled=false}
  };
  try{await sync(true);paint()}catch{list.textContent="Unable to load notifications. Check your connection."}
 }
 setInterval(()=>sync().catch(()=>{}),18000);
 document.addEventListener("visibilitychange",()=>sync().catch(()=>{}));
 return {bell,open,reset(){rows=[];owner="";job=null;initialized=false}};
}

// A section can appear only once in a display group. The underlying IDs remain independent.
export function groupWork(items){
 const buckets=new Map(),groups=[];
 for(const a of items){
  const key=a.link_id||JSON.stringify([a.created_at,a.kind,a.title.trim(),a.category,a.prompt?.trim(),a.passage,a.competency,a.points,a.publish_at,a.due_at,a.reminder_hours,a.questions,a.attachments?.map(f=>[f.name,f.type]),a.team_mode,a.student_formed,a.member_limit]);
  if(!buckets.has(key))buckets.set(key,[]);
  const candidates=buckets.get(key);
  let group=candidates.find(rows=>!rows.some(r=>r.class_id===a.class_id));
  if(!group){group=[];candidates.push(group);groups.push(group)}
  group.push(a);
 }
 return groups;
}

