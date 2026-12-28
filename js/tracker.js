export function progressRows(data,scope){
 const names=new Map(data.profiles.map(p=>[p.id,p.name]));
 const classes=new Map(data.classes.map(c=>[c.id,c]));
 const marks=new Map(data.reviews.map(r=>[r.submission_id,r]));
 const submissions=new Map(), index=new Map();
 for(const s of data.submissions){
  const key=s.student_id+"/"+s.assignment_id;
  if(!submissions.has(key)||submissions.get(key).version<s.version)submissions.set(key,s);
 }
 for(const work of data.assignments){
  for(const competency of new Set([work.competency,...(work.extra_skills||[])])){
  const a={...work,competency};
  if(!a.competency||Date.parse(a.publish_at)>Date.now())continue;
  if(!index.has(a.class_id))index.set(a.class_id,[]);
  index.get(a.class_id).push(a);
  }
 }
 const rows=[];
 for(const e of data.enrollments){
  const c=classes.get(e.class_id);
  if(!c)continue;
  const skills=new Map();
  for(const a of index.get(c.id)||[]){
   if(scope==="active"&&(c.archived||a.archived)||scope==="archive"&&!(c.archived||a.archived))continue;
   let row=skills.get(a.competency);
   if(!row){
    row={learner:e.student_id,note:data.skill_notes?.find(n=>n.room===c.id&&n.learner===e.student_id&&n.skill===a.competency),name:names.get(e.student_id)||"Learner",room:c,skill:a.competency,earned:0,possible:0,graded:0,submitted:0,items:[]};
    skills.set(a.competency,row);rows.push(row);
   }
   const s=submissions.get(e.student_id+"/"+a.id),r=s&&marks.get(s.id);
   if(s)row.submitted++;
   if(r&&!r.revise&&r.score!=null&&Number.isFinite(Number(r.score))&&Number(a.points)>0){row.graded++;row.earned+=Number(r.score);row.possible+=Number(a.points)}
   row.items.push({a,s,r});
  }
 }
 return rows.map(row=>({...row,percent:row.possible?100*row.earned/row.possible:null}));
}
export function competencyOverview(data,{grade="",section="",scope="all",skill=""}={}){
 const rooms=data.classes.filter(c=>(!grade||String(c.grade)===grade)&&(!section||c.id===section)&&(scope==="all"||scope==="active"&&!c.archived||scope==="archive"&&(c.archived||data.assignments.some(a=>a.class_id===c.id&&a.archived))));
 const ids=new Set(rooms.map(c=>c.id));
 const learnerIds=new Set(data.enrollments.filter(e=>ids.has(e.class_id)).map(e=>e.student_id));
 const work=data.assignments.filter(a=>ids.has(a.class_id)&&!(Date.parse(a.publish_at)>Date.now())&&(scope==="all"||scope==="active"&&!a.archived&&!rooms.find(c=>c.id===a.class_id)?.archived||scope==="archive"&&(a.archived||rooms.find(c=>c.id===a.class_id)?.archived)));
 const tags=a=>[...new Set([a.competency,...(a.extra_skills||[])].filter(Boolean))];
 const map=new Map();
 const add=title=>{if(!map.has(title))map.set(title,{title,work:[],learners:new Map()});return map.get(title)};
 for(const a of work)for(const title of tags(a))if(!skill||title===skill)add(title).work.push(a);
 if(!grade&&!section&&scope==="all")for(const n of data.journal.filter(n=>n.section==="Competencies"))if(!skill||n.title===skill)add(n.title);
 const individual=progressRows(data,scope).filter(r=>ids.has(r.room.id)&&(!skill||r.skill===skill));
 for(const r of individual){
  const c=map.get(r.skill);if(!c||!r.possible)continue;
  const e=c.learners.get(r.learner)||{earned:0,possible:0};e.earned+=Number(r.earned);e.possible+=Number(r.possible);c.learners.set(r.learner,e);
 }
 const round=n=>Math.round(n*10)/10;
 const pct=r=>round(Math.max(0,Math.min(100,100*r.earned/r.possible)));
 const perLearner=new Map();
 const list=[...map.values()].map(c=>{
  const scores=[...c.learners].map(([id,r])=>{const percent=pct(r);if(!perLearner.has(id))perLearner.set(id,[]);perLearner.get(id).push(percent);return percent});
  const mean=scores.length?round(scores.reduce((a,b)=>a+b,0)/scores.length):null;
  return {...c,mean,assessed:scores.length,mastered:scores.filter(v=>v>=85).length};
 }).sort((a,b)=>a.title.localeCompare(b.title));
 const overall=[...perLearner.values()].map(v=>round(v.reduce((a,b)=>a+b,0)/v.length));
 return {list,individual,learnerIds,assessed:overall.length,overall:overall.length?round(overall.reduce((a,b)=>a+b,0)/overall.length):null,mastered:overall.filter(v=>v>=85).length};
}
const masteryStatus=v=>v===null?["Not assessed","pending"]:v>=85?["Mastered","mastered"]:v>=60?["In Progress","developing"]:["Needs Support","support"];
export function tracker(root,{data,esc,btn,show,submit,api,demo,refresh,fail}){
 if(!root||root.dataset.ready)return;
 root.dataset.ready="true";
 const notes=data.journal.filter(n=>n.section==="Competencies");
 const titles=[...new Set([...notes.map(n=>n.title),...data.assignments.flatMap(a=>[a.competency,...(a.extra_skills||[])])].filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const options=vals=>vals.map(([id,text])=>'<option value="'+esc(id)+'">'+esc(text)+'</option>').join("");
 const rooms=options(data.classes.map(c=>[c.id,c.grade+" · "+c.name+" · "+c.year]));
 const skills=options(titles.map(t=>[t,t]));
 root.innerHTML='<section class="chapter-card ct-dashboard"><div class="skill-actions">'+btn("Add competency","note","","btn primary","plus")+btn("Link activities","linkWork","","btn","files")+'</div><div class="skill-filters">'+
 '<select aria-label="Grade"><option value="">All grades</option>'+options([...new Set(data.classes.map(c=>c.grade))].sort((a,b)=>a-b).map(g=>[g,"Grade "+g]))+'</select>'+
 '<select aria-label="Section"><option value="">All sections</option>'+rooms+'</select>'+
 '<select aria-label="Competency"><option value="">All competencies</option>'+skills+'</select>'+
 '<select aria-label="Class status"><option value="all">All classes</option><option value="active">Active classes</option><option value="archive">Archived classes</option></select></div>'+
 '<div class="ct-tabs" role="group" aria-label="Competency views"><button type="button" data-ct-tab="list" aria-pressed="true">Competency List</button><button type="button" data-ct-tab="student" aria-pressed="false">Student Mastery</button><button type="button" data-ct-tab="summary" aria-pressed="false">Class Summary</button></div>'+
 '<div class="ct-student-picker" hidden><label>Search student<input type="search" placeholder="Type a student’s name" autocomplete="off"></label><label>Student<select aria-label="Student"><option value="">Choose a student</option></select></label></div><div class="ct-metrics"></div><div class="ct-results"></div><small>Mastery is the mean of assessed learners’ competency scores. Pending work and requested revisions are excluded; archived scores are included when available.</small></section>';
 const [grade,section,skill,scope]=root.querySelectorAll(".skill-filters select");
 const picker=root.querySelector(".ct-student-picker"),search=picker.querySelector("input"),student=picker.querySelector("select"),results=root.querySelector(".ct-results"),metrics=root.querySelector(".ct-metrics");
 let mode="list",page=1,overview,selected="",evidenceRows=[];
 const pct=v=>v===null?"—":v+"%";
 const status=v=>{const [label,key]=masteryStatus(v);return '<span class="ct-pill '+key+'">'+label+'</span>'};
 const bar=v=>'<div class="ct-mastery"><strong>'+pct(v)+'</strong>'+(v===null?'':'<progress max="100" value="'+v+'"></progress>')+'</div>';
 const stat=(n,label,key)=>'<div class="ct-stat '+key+'"><strong>'+n+'</strong><span>'+label+'</span></div>';
 function openEvidence(r){
  show(r.name,"<h3>"+esc(r.skill)+"</h3><p>"+esc(r.room.name)+" · "+r.earned+" / "+r.possible+" graded points</p>"+r.items.map(({a,s,r})=>'<div class="member-line"><span>'+esc(a.title)+'</span><b>'+(r?r.revise?"Revise":r.score==null?"Not rated":r.score+" / "+a.points:s?"Awaiting review":Date.parse(a.due_at)<Date.now()?"Missed":"To do")+'</b>'+(s?btn("View","reviewWork",s.id):"")+'</div>').join(""));
  if(!demo&&!r.room.archived){
   const form=document.createElement("form");
   form.innerHTML='<label>Teacher judgment<select name="level">'+options(["Beginning","Developing","Proficient","Advanced"].map(x=>[x,x]))+'</select></label><label>Evidence or next step<textarea required maxlength="1000" name="reason"></textarea></label>'+submit("Save judgment");
   if(r.note){form.elements.level.value=r.note.level;form.elements.reason.value=r.note.reason}
   document.querySelector("#modal [role=alert]").before(form);
   form.onsubmit=async e=>{
    e.preventDefault();e.stopPropagation();e.submitter.disabled=true;
    const {error}=await api.from("skill_notes").upsert({learner:r.learner,room:r.room.id,skill:r.skill,level:form.elements.level.value,reason:form.elements.reason.value},{onConflict:"room,learner,skill"});
    if(error){fail(error);e.submitter.disabled=false}else await refresh();
   };
  }
 }
 function fillStudents(){
  const q=search.value.toLowerCase().trim();
  const matches=data.profiles.filter(p=>overview.learnerIds.has(p.id)&&(!q||p.name.toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name));
  student.innerHTML='<option value="">Choose a student</option>'+options(matches.map(p=>[p.id,p.name]));
  if(matches.some(p=>p.id===selected))student.value=selected;else selected="";
 }
 function draw(){
  const list=overview.list;
  metrics.innerHTML=stat(list.length,"Competencies","total")+stat(list.filter(c=>c.mean!==null&&c.mean>=85).length,"Mastered · 85%+","mastered")+stat(list.filter(c=>c.mean!==null&&c.mean>=60&&c.mean<85).length,"In Progress · 60% to below 85%","developing")+stat(list.filter(c=>c.mean!==null&&c.mean<60).length,"Needs Support · Below 60%","support");
  root.querySelectorAll("[data-ct-tab]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.ctTab===mode)));picker.hidden=mode!=="student";
  if(mode==="student"){
   const name=data.profiles.find(p=>p.id===selected)?.name;
   evidenceRows=overview.individual.filter(r=>r.learner===selected).sort((a,b)=>a.skill.localeCompare(b.skill)||a.room.name.localeCompare(b.room.name));
   if(!name){results.innerHTML='<p class="ct-empty">Choose a student to view their competency progress.</p>';return}
   const percents=list.flatMap(c=>{const r=c.learners.get(selected);return r?.possible?[Math.round(1000*r.earned/r.possible)/10]:[]});
   const overall=percents.length?Math.round(10*percents.reduce((a,b)=>a+b,0)/percents.length)/10:null;
   results.innerHTML='<div class="ct-student-head"><h3>'+esc(name)+'</h3><strong>'+pct(overall)+' overall mastery</strong></div>'+(evidenceRows.length?'<div class="record-scroll"><table><thead><tr><th>Learning competency</th><th>Section</th><th>Graded work</th><th>Mastery</th><th>Status</th></tr></thead><tbody>'+evidenceRows.map((r,i)=>'<tr><th><button type="button" class="plain" data-ct-evidence="'+i+'">'+esc(r.skill)+'</button></th><td>'+esc(r.room.name)+'</td><td>'+r.graded+' / '+r.items.length+'</td><td>'+bar(r.percent===null?null:Math.round(r.percent*10)/10)+'</td><td>'+status(r.percent===null?null:Math.round(r.percent*10)/10)+'</td></tr>').join("")+'</tbody></table></div>':'<p class="ct-empty">No linked work for this learner.</p>');
   return;
  }
  if(mode==="summary"){
   results.innerHTML='<div class="ct-metrics ct-class-totals">'+stat(overview.learnerIds.size,"Students","total")+stat(pct(overview.overall),"Average overall mastery","total")+stat(overview.mastered+"/"+overview.assessed,"Assessed students at 85%+","mastered")+stat(list.filter(c=>c.work.length).length,"Linked competencies","total")+'</div><h3>Combined competency tracker</h3>'+ (list.length?list.map(c=>'<div class="ct-summary-row"><div><strong>'+esc(c.title)+'</strong><small>'+c.assessed+' assessed · '+c.mastered+' mastered</small></div>'+bar(c.mean)+status(c.mean)+'</div>').join(""):'<p class="ct-empty">No competencies in this selection.</p>');return;
  }
  const pages=Math.max(1,Math.ceil(list.length/5));page=Math.max(1,Math.min(page,pages));const start=(page-1)*5;
  results.innerHTML='<div class="record-scroll"><table><thead><tr><th>Learning competency</th><th>Linked work</th><th>Mastery</th><th>Status</th><th>Actions</th></tr></thead><tbody>'+ (list.length?list.slice(start,start+5).map((c,i)=>'<tr><th>'+esc(c.title)+'</th><td>'+c.work.length+'</td><td>'+bar(c.mean)+'</td><td>'+status(c.mean)+'</td><td><div class="ct-row-actions"><button type="button" class="btn" data-ct-view="'+(start+i)+'">View</button><button type="button" class="btn" data-ct-link="'+(start+i)+'">Link</button></div></td></tr>').join(""):'<tr><td colspan="5">No competencies in this selection.</td></tr>')+'</tbody></table></div><div class="ct-pagination"><small>Showing '+(list.length?start+1:0)+'–'+Math.min(start+5,list.length)+' of '+list.length+' competencies</small><div><button type="button" class="btn" data-ct-page="-1" '+(page===1?"disabled":"")+'>‹</button> <span>Page '+page+' of '+pages+'</span> <button type="button" class="btn" data-ct-page="1" '+(page===pages?"disabled":"")+'>›</button></div></div>';
 }
 function compute(){overview=competencyOverview(data,{grade:grade.value,section:section.value,scope:scope.value,skill:skill.value});fillStudents();draw()}
 root.onchange=e=>{
  if(e.target===student){selected=student.value;draw();return}
  if(e.target===grade){
   for(const o of section.options)o.hidden=!!(o.value&&grade.value&&String(data.classes.find(c=>c.id===o.value)?.grade)!==grade.value);
   if(section.selectedOptions[0]?.hidden)section.value="";
  }
  if(e.target.closest(".skill-filters")){page=1;compute()}
 };
 search.oninput=()=>{fillStudents();draw()};
 root.onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.ctTab){mode=b.dataset.ctTab;draw();return}
  if(b.dataset.ctPage){page+=Number(b.dataset.ctPage);draw();return}
  if(b.dataset.ctEvidence!==undefined){openEvidence(evidenceRows[+b.dataset.ctEvidence]);return}
  if(b.dataset.ctLink!==undefined){openLinks(overview.list[+b.dataset.ctLink].title);return}
  if(b.dataset.ctView!==undefined){
   const c=overview.list[+b.dataset.ctView];show(c.title,'<p>'+c.assessed+' assessed learners · '+c.mastered+' mastered</p>'+bar(c.mean)+status(c.mean)+'<h3>Linked assessments</h3>'+(c.work.map(a=>'<div class="member-line"><span>'+esc(a.title)+'</span><small>'+esc(data.classes.find(x=>x.id===a.class_id)?.name||"")+' · '+esc(a.kind)+(a.archived?' · Archived':'')+'</small></div>').join("")||'<p>No linked assessments.</p>'));return;
  }
 };
 compute();
 root.querySelector('[data-action="linkWork"]').onclick=()=>openLinks();
 function openLinks(preselected=""){
  const work=data.assignments.filter(a=>data.classes.some(c=>c.id===a.class_id&&!c.archived));
  if(!work.length)return show("Link activities","<p>Create an activity or performance task first.</p>");
  show("Link activities",'<form id="linkSkills"><label>Competency<select name="skill" multiple required size="5">'+skills+'<option value="__unlink__">Remove all links</option></select></label><input type="search" aria-label="Find work" placeholder="Search task or section"><p>Select one or more competencies to replace the links for each checked task.</p><div class="room-scroll">'+work.map(a=>'<label><input name="work" type="checkbox" value="'+esc(a.id)+'"><strong>'+esc(a.title)+'</strong><small>'+esc(data.classes.find(c=>c.id===a.class_id).name)+' · '+esc(a.kind)+' · '+esc([a.competency,...(a.extra_skills||[])].filter(Boolean).join(", ")||"Unlinked")+'</small></label>').join("")+'</div>'+submit("Save links")+'</form>');
  const f=document.querySelector("#linkSkills");
  f.querySelector("[type=search]").oninput=e=>f.querySelectorAll(".room-scroll label").forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(e.target.value.toLowerCase().trim()));
  f.onsubmit=async e=>{
   e.preventDefault();e.stopPropagation();
   const ids=new FormData(f).getAll("work"),field=f.elements.skill;
   if(!ids.length||demo){f.nextElementSibling.textContent=demo?"Sign in to save links.":"Select at least one task.";return}
   e.submitter.disabled=true;
   try{
    const chosen=new FormData(f).getAll("skill");
    if(chosen.includes("__unlink__")&&chosen.length>1){f.nextElementSibling.textContent="Choose links or remove all.";return}
    const {error,data:changed}=await api.from("assignments").update({competency:chosen[0]==="__unlink__"?"":chosen[0],extra_skills:chosen.slice(1)}).in("id",ids).select("id");
    if(error)throw error;
    if(changed.length!==ids.length)throw Error("Some tasks were unavailable.");
    await refresh();
   }catch(error){fail(error)}finally{e.submitter.disabled=false}
  };
 const field=f.elements.skill;
 if(preselected)for(const opt of field.options)opt.selected=opt.value===preselected;
 }
}
