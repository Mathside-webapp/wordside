export const modes={individual:"Individual",pair:"Pair",group:"Group",class:"Whole class"};
export const collaborative=a=>["pair","group","class"].includes(a.team_mode);
export function arrange(ids,mode,count,random=false){
 const order=ids.slice();
 if(random)for(let i=order.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));
  [order[i],order[j]]=[order[j],order[i]];
 }
 const n=mode==="class"?1:mode==="pair"?Math.ceil(ids.length/2):Math.max(1,Math.min(count,ids.length));
 return order.map((member,i)=>({member,num:i%n+1,leads:i<n}));
}
export function planner(f,data,api,esc){
 const root=f.querySelector("#group-mode"),plans=new Map();
 root.innerHTML='<legend>Submission mode</legend><div class="mode-tabs">'+Object.entries(modes).map(([k,v])=>'<label><input type="radio" name="collab" value="'+k+'" '+(k==="individual"?"checked":"")+'><span>'+v+'</span></label>').join("")+'</div><label class="formation">Teams selected by<select><option value="students">Students</option><option value="teacher">Teacher</option></select></label><label class="limit">Maximum group size<select>'+Array.from({length:9},(_,i)=>'<option '+(i===2?'selected':'')+'>'+(i+2)+'</option>').join('')+'</select></label><p class="team-note"></p><div class="team-sections"></div>';
 const get=q=>root.querySelector(q),mode=()=>f.elements.collab.value, manual=()=>mode()==="class"||(mode()==="group"&&get("select").value==="teacher");
 const people=new Map(data.profiles.map(p=>[p.id,p.name]));
 const name=id=>people.get(id)||"Learner";
 const selected=()=>Array.from(f.querySelectorAll('[name="class_id"]:checked'),n=>n.value);
 function render(){
  const type=mode(),area=get(".team-sections");
  get(".limit").hidden=type!=="group"||manual();
  get(".formation").hidden=type!=="group";
  area.replaceChildren();
  get(".team-note").textContent=type==="individual"?"Each learner submits separately.":type==="class"?"Choose one representative per section to submit for the whole class.":manual()?"Review teams and select one leader per team. Only the leader submits.":type==="group"?"Students select available classmates and choose their own leader. Only that leader submits and rates teammates.":"Students select an available partner. One submission is shared.";
  if(type==="individual"||!manual())return;
  if(!selected().length)area.textContent="Select a section above to set up teams.";
  for(const id of selected()){
   const c=data.classes.find(c=>c.id===id);
   const ids=data.enrollments.filter(e=>e.class_id===id).map(e=>e.student_id).sort((a,b)=>name(a).localeCompare(name(b)));
   const box=document.createElement("section");area.append(box);
   box.innerHTML="<strong>"+esc(c.name)+" · "+ids.length+" learners</strong>";
   if(!ids.length){box.append(" · Add students before publishing.");continue}
   const key=type+id;
   if(!plans.has(key))plans.set(key,arrange(ids,type,Math.ceil(ids.length/4)));
   const prior=data.assignments.filter(a=>a.class_id===id&&a.team_mode===type);
   if(type==="group")box.insertAdjacentHTML("beforeend",'<label>Number of groups<select class="group-count">'+ids.map((_,i)=>'<option '+(i+1===Math.max(...plans.get(key).map(r=>r.num))?"selected":"")+'>'+(i+1)+'</option>').join("")+'</select></label>');
   if(type!=="class")box.insertAdjacentHTML("beforeend",'<button class="btn shuffle" type="button">Shuffle</button>');
   if(prior.length)box.insertAdjacentHTML("beforeend",'<label>Reuse previous teams<select class="reuse"><option value="">Choose a task</option>'+prior.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.title)+'</option>').join("")+'</select></label><small role="status"></small>');
   const list=document.createElement("div");box.append(list);
   const count=box.querySelector(".group-count");
   function draw(){
    const rows=plans.get(key);
    list.innerHTML=[...new Set(rows.map(r=>r.num))].map(n=>{
     const members=rows.filter(r=>r.num===n);
     return '<div class="team-line"><label>'+(type==="class"?"Class representative":modes[type]+" "+n+" · Leader")+'<select data-number="'+n+'">'+members.map(m=>'<option value="'+m.member+'" '+(m.leads?"selected":"")+'>'+esc(name(m.member))+'</option>').join("")+'</select></label><small>'+members.map(m=>esc(name(m.member))).join(" · ")+'</small></div>';
    }).join("");
    list.onchange=e=>{for(const r of rows)if(r.num===+e.target.dataset.number)r.leads=r.member===e.target.value};
   }
   draw();
   const reset=shuffle=>{plans.set(key,arrange(ids,type,Number(count?.value||1),shuffle));draw()};
   if(count)count.onchange=()=>reset(false);
   const shuffle=box.querySelector(".shuffle");if(shuffle)shuffle.onclick=()=>reset(true);
   const reuse=box.querySelector(".reuse");
   if(reuse)reuse.onchange=async()=>{
    if(!reuse.value)return;
    const status=box.querySelector("[role=status]");
    const {data:rows,error}=await api.rpc("team_roster",{work_id:reuse.value});
    if(!box.isConnected)return;
    if(error||rows.length!==ids.length||rows.some(r=>!r.num||!ids.includes(r.member))||rows.some(r=>!rows.some(p=>p.num===r.num&&p.leads))){
      status.textContent="This roster has changed or is incomplete. Current teams kept.";return;
    }
    plans.set(key,rows.map(({member,num,leads})=>({member,num,leads})));
    if(count)count.value=new Set(rows.map(r=>r.num)).size;
    status.textContent="Previous teams loaded.";draw();
   };
  }
 }
 root.addEventListener("change",e=>{if(e.target.name==="collab"||e.target===get("select"))render()});
 f.addEventListener("sectionschange",render);
 render();
 return id=>{
  if(f.elements.kind.value!=="Performance task"||mode()==="individual")return {team_mode:"individual"};
  if(!data.enrollments.some(e=>e.class_id===id))throw Error("Add students to every selected section first.");
  return {team_mode:mode(),member_limit:+get(".limit select").value,student_formed:!manual(),team_plan:manual()?plans.get(mode()+id):null};
 };
}

export async function manageTeam(a,{show,api,me,esc,teacher,closed,refresh,submit,checked}){
 const rows=await checked(api.rpc("team_roster",{work_id:a.id}));
 const group=rows.find(r=>r.member===me.id)?.num;
 const formTeam=!teacher&&!closed&&a.student_formed&&!group;
 const peers=rows.filter(r=>r.member!==me.id);
 const teams=[...new Set(rows.map(r=>r.num))];
 const role=a.team_mode==="class"?"Representative":"Leader";
 const ratingMode=["group","class"].includes(a.team_mode);
 const flexible=a.team_mode==="group"&&a.student_formed;
 const chooseLead=flexible&&!teacher&&!closed&&!!group&&!rows.some(r=>r.leads);
 const rate=ratingMode&&!teacher&&!closed&&rows.some(r=>r.member===me.id&&r.leads)&&peers.length>0;
 const marks=ratingMode&&(teacher||rate)?await checked(api.rpc("participation_marks",{work_id:a.id})):[];
 const mark=id=>marks.find(x=>x.member===id)?.mark;
 const ratings=["Minimal","Limited","Satisfactory","Strong","Excellent"];
 const inputs=rate?`<h3>Rate participation</h3>
 <div class="rating-key">${ratings.map((label,i)=>`<span><b>${i+1}</b> ${label}</span>`).join("")}</div>
 <p>Rate each teammate’s contribution. Only you and your teacher see the ratings. ${a.adjust_members?"Each point below 5 reduces the member’s score by one (minimum zero). Unrated members remain pending.":"This task keeps shared marks."}</p>
 ${peers.map(p=>`<fieldset class="participation-rating"><legend>${esc(p.display_name)}</legend>
 <div>${ratings.map((label,i)=>`<label><input type="radio" required name="rating-${p.member}" data-peer="${p.member}" value="${i+1}" aria-label="${i+1} · ${label}" ${Number(mark(p.member))===i+1?"checked":""}><span>${i+1}</span></label>`).join("")}</div></fieldset>`).join("")}
 ${submit("Save ratings")}`:"";
 const representative=rows.find(r=>r.leads);
 const summary=a.team_mode==="class"&&!teacher?(rate?"":"<p>Representative · "+(representative?esc(representative.display_name):"Not yet selected")+"</p>"):teams.map(n=>{
  const list=rows.filter(r=>r.num===n),leader=list.find(r=>r.leads);
  return '<section class="team-line"><strong>'+(n?modes[a.team_mode]+(a.team_mode==="class"?"":" "+n):"Not yet grouped")+'</strong><ul class="team-members">'+list.map(r=>'<li>'+esc(r.display_name)+(r.leads?' <b class="team-leader">'+role+'</b>':teacher&&n&&ratingMode?' <small>'+ (mark(r.member)?mark(r.member)+"/5":"Not rated")+'</small>':"")+'</li>').join("")+'</ul>'+
   (n&&flexible&&!leader?'<small>Choose a leader before submitting.</small>':"")+
   (teacher&&n&&!closed&&!flexible?'<label>'+role+'<select data-lead="'+n+'">'+(!leader?'<option value="">Not selected</option>':"")+list.map(r=>'<option value="'+r.member+'" '+(r.leads?"selected":"")+'>'+esc(r.display_name)+'</option>').join("")+'</select></label>':"")+'</section>';
 }).join("");
 const choices=peers.map(p=>'<label class="team-choice"><input type="'+(a.team_mode==="pair"?"radio":"checkbox")+'" name="peer" value="'+p.member+'"><span>'+esc(p.display_name)+'</span></label>').join("");
 const leaderSelect='<label>Group leader<select required name="chosen"><option value="">Choose a leader</option></select></label>';
 const chooseForm=chooseLead?'<p>Choose your group leader together. Once chosen, only that person can submit and rate participation.</p><label>Group leader<select required name="elected"><option value="">Select a member</option>'+rows.map(r=>'<option value="'+r.member+'">'+esc(r.display_name)+'</option>').join("")+'</select></label>'+submit("Confirm leader"):"";
 show(modes[a.team_mode]+" · "+a.title,'<form id="team-dialog">'+(formTeam?'<p>Choose '+(a.team_mode==="pair"?"one available partner":"up to "+(a.member_limit-1)+" available classmates")+'. Your selection is final.</p><div class="room-scroll team-choices">'+(choices||"You are the last ungrouped learner. You can submit individually.")+'</div>'+(flexible?leaderSelect+"<small>Only the chosen leader submits for the entire group and rates teammates.</small>":"<small>You submit for both partners.</small>")+submit("Confirm team"):summary+(teacher&&!closed&&!flexible&&teams.some(Boolean)?submit("Save leaders"):chooseForm||inputs))+'</form>');
 const form=document.querySelector("#team-dialog");
 const chosen=form.elements.namedItem("chosen");
 if(chosen){
  function updateChoices(){
   const old=chosen.value,ids=new FormData(form).getAll("peer");
   chosen.replaceChildren(new Option("Choose a leader",""),new Option("Me · "+me.name,me.id),...peers.filter(p=>ids.includes(p.member)).map(p=>new Option(p.display_name,p.member)));
   if([...chosen.options].some(x=>x.value===old))chosen.value=old;
  }
  updateChoices();form.addEventListener("change",e=>{if(e.target.name==="peer")updateChoices()});
 }
 form.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();
  const save=e.submitter;if(!save||save.disabled)return;
  const error=form.nextElementSibling;
  save.disabled=true;error.textContent="";
  try{
   if(formTeam){
    const classmates=new FormData(form).getAll("peer");
    if(peers.length&&!classmates.length){error.textContent="Select a classmate.";return}
    if(a.team_mode==="group"&&classmates.length>=a.member_limit){error.textContent="Select up to "+(a.member_limit-1)+" classmates.";return}
    if(flexible&&!chosen?.value){error.textContent="Choose your group leader.";return}
    await checked(api.rpc("create_student_team",{work_id:a.id,classmates,chosen:chosen?.value||null}));
   }else if(chooseLead){
    const elected=form.elements.namedItem("elected").value;if(!elected){error.textContent="Choose a leader first.";return}
    await checked(api.rpc("choose_group_leader",{work_id:a.id,chosen:elected}));
   }else if(rate){
    const ratings=Array.from(form.querySelectorAll("[data-peer]:checked"),el=>({member:el.dataset.peer,mark:Number(el.value)}));
    await checked(api.rpc("rate_participation",{work_id:a.id,ratings}));
   }else if(teacher&&!closed){
    for(const field of form.querySelectorAll("[data-lead]")){
     if(field.value&&!rows.some(r=>r.member===field.value&&r.leads))await checked(api.rpc("set_team_leader",{work_id:a.id,chosen:field.value}));
    }
   }else return;
   await refresh();
  }catch{error.textContent="Could not save the team or ratings. Reopen the list to check availability."}
  finally{save.disabled=false}
 };
}
