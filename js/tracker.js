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
   if(r&&!r.revise&&r.score!=null){row.graded++;row.earned+=r.score;row.possible+=a.points}
   row.items.push({a,s,r});
  }
 }
 return rows.map(row=>({...row,percent:row.possible?100*row.earned/row.possible:null}));
}
export function tracker(root,{data,esc,btn,show,submit,api,demo,refresh,fail}){
 if(!root||root.dataset.ready)return;
 root.dataset.ready="true";
 const notes=data.journal.filter(n=>n.section==="Competencies");
 const titles=[...new Set([...notes.map(n=>n.title),...data.assignments.flatMap(a=>[a.competency,...(a.extra_skills||[])])].filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const options=vals=>vals.map(([id,text])=>'<option value="'+esc(id)+'">'+esc(text)+'</option>').join("");
 const rooms=options(data.classes.map(c=>[c.id,c.grade+" · "+c.name+" · "+c.year]));
 const skills=options(titles.map(t=>[t,t]));
 root.innerHTML='<div class="skill-actions">'+btn("Link activities","linkWork","","btn primary","files")+
 '<span>'+titles.length+' competencies</span></div><section class="chapter-card"><div class="skill-filters">'+
 '<input type="search" aria-label="Search progress" placeholder="Search student, skill or task">'+
 '<select aria-label="Grade"><option value="">All grades</option>'+options([...new Set(data.classes.map(c=>c.grade))].sort((a,b)=>a-b).map(g=>[g,"Grade "+g]))+'</select>'+
 '<select aria-label="Section"><option value="">All sections</option>'+rooms+'</select>'+
 '<select aria-label="Competency"><option value="">All competencies</option>'+skills+'</select>'+
 '<select aria-label="Class status"><option value="active">Active classes</option><option value="archive">Archived classes</option><option value="all">All classes</option></select>'+
 '<select aria-label="Sort progress"><option value="name">Name A–Z</option><option value="low">Lowest score first</option><option value="high">Highest score first</option><option value="missing">Most outstanding work</option></select></div>'+
 '<p class="skill-summary" aria-live="polite"></p><div class="record-scroll"></div><small>Progress uses points earned out of graded points. Pending work and requested revisions stay out of the percentage.</small></section>';
 const [search,grade,section,skill,scope,sort]=root.querySelectorAll("input,select");
 let rows;
 function draw(){
  const q=search.value.trim().toLowerCase();
  const matches=rows.filter(r=>(!grade.value||String(r.room.grade)===grade.value)&&(!section.value||section.value===r.room.id)&&(!skill.value||r.skill===skill.value)&&[r.name,r.room.name,r.skill,...r.items.map(i=>i.a.title)].join(" ").toLowerCase().includes(q));
  matches.sort((a,b)=>{
   let delta=0;
   if(sort.value==="low")delta=(a.percent??101)-(b.percent??101);
   if(sort.value==="high")delta=(b.percent??-1)-(a.percent??-1);
   if(sort.value==="missing")delta=b.items.length-b.submitted-(a.items.length-a.submitted);
   return delta||a.name.localeCompare(b.name)||a.skill.localeCompare(b.skill);
  });
  root.querySelector(".skill-summary").textContent=matches.length+" student and competency matches";
  root.querySelector(".record-scroll").innerHTML=matches.length?'<table><thead><tr><th>Student</th><th>Competency</th><th>Submitted</th><th>Graded</th><th>Progress</th></tr></thead><tbody>'+matches.map((r,i)=>
   '<tr><th><button type="button" class="plain" data-evidence="'+i+'">'+esc(r.name)+'</button><small>'+esc(r.room.name)+'</small></th><td>'+esc(r.skill)+'</td><td>'+r.submitted+' / '+r.items.length+'</td><td>'+r.graded+'</td><td>'+(r.percent==null?"Pending":'<progress max="100" value="'+r.percent+'"></progress> '+Number(r.percent.toFixed(1))+'%')+'</td></tr>').join("")+'</tbody></table>':"<p>No matching progress yet. Link published work to a competency to track results.</p>";
  root.querySelectorAll("[data-evidence]").forEach(b=>b.onclick=()=>{
   const r=matches[+b.dataset.evidence];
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
  });
 }
 function compute(){rows=progressRows(data,scope.value);draw()}
 root.oninput=e=>{
  if(e.target===grade){
   for(const o of section.options)o.hidden=!!(o.value&&grade.value&&String(data.classes.find(c=>c.id===o.value)?.grade)!==grade.value);
   if(section.selectedOptions[0].hidden)section.value="";
  }
  e.target===scope?compute():draw();
 };
 compute();
 root.querySelector('[data-action="linkWork"]').onclick=()=>{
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
 };
}
