export function steps(f,source,validate){
 const pick=q=>f.querySelector(q),el=f.elements,dialog=f.closest("dialog");
 const details=f.firstElementChild,questions=pick(".questions"),actions=pick(".dialog-actions");
 const right=details.nextElementSibling;
 const pages=[details,...Array.from({length:3},()=>document.createElement("div"))];
 const titles=["Details","Schedule","Requirements","Icon & review"];
 const submit=actions.querySelector("button:not([type])");
 const alert=dialog.querySelector('[role="alert"]');
 const label=k=>el.namedItem(k).closest("label");
 f.classList.add("stepper");
 details.append(questions);
 pages[1].append(pick(".section-box"),label("timing"),label("release"),label("due_at"),right.lastElementChild,label("reminder_hours"));
 pages[2].append(pick(".choose-skill"),pick(".make-skill"),label("points"),pick(".rubric-editor"),pick("#group-mode"),label("output"),label("retry"));
 right.remove();
 const art=["School","Notebook","Theater","Inbox","Planner","Target","Books","Files","Owl"];
 const selected=source?.design_icon??(el.kind.value==="Activity"?1:2);
 pages[3].innerHTML='<strong>Choose the icon students will see</strong><div class="icon-picker">'+art.map((name,n)=>
  `<label><input type="radio" name="design_icon" value="${n}" ${selected===n?"checked":""}><span><i aria-hidden="true" style="background-position:${n%3*50}% ${Math.floor(n/3)*50}%"></i>${name}</span></label>`
 ).join("")+'</div><div class="work-summary"></div>';
 const track=document.createElement("div");
 track.className="step-track";
 track.innerHTML=titles.map((t,i)=>'<span><b>'+(i+1)+'</b>'+t+'</span>').join("");
 f.prepend(track);
 pages.forEach((box,i)=>{
  box.classList.add("work-page");
  box.querySelectorAll(".form-part").forEach(h=>{if(h.closest(".questions"))h.textContent="Questions";else h.remove()});
  actions.before(box);
 });
 actions.insertAdjacentHTML("afterbegin",'<button type="button" class="btn" data-prev>← Back</button>');
 actions.insertAdjacentHTML("beforeend",'<button type="button" class="btn primary" data-next>Next →</button>');
 const back=pick("[data-prev]"),next=pick("[data-next]");
 let at=0;
 function show(n){
  at=n;
  pages.forEach((box,i)=>{box.hidden=i!==n;track.children[i].setAttribute("aria-current",i===n?"step":"false")});
  back.hidden=n===0;submit.hidden=n!==3;next.hidden=n===3;
  if(n===3){
   const names=Array.from(f.querySelectorAll("input[name=class_id]:checked"),box=>box.parentElement.querySelector("strong").textContent);
   const when=key=>new Date(el[key].value).toLocaleString();
   pick(".work-summary").textContent=[el.namedItem("title").value,el.kind.value+" · "+el.points.value+" points · "+names.join(", "),
    el.timing.value==="later"?"Scheduled for "+when("release"):"Publish immediately","Due "+when("due_at")+" · "+Intl.DateTimeFormat().resolvedOptions().timeZone,el.output.value==="required"?"Attachment required":"Attachments optional"].join("\n")
  }
  dialog.scrollTop=0;
  if(n>0||document.activeElement!==el.namedItem("title")){
   track.tabIndex=-1;track.setAttribute("aria-label","Step "+(n+1)+" of 4, "+titles[n]);track.setAttribute("role","group");
   if(n>0)track.focus({preventScroll:true})
  }
 }
 function move(){
  alert.textContent="";
  if(at>=3)return;
  if(at===1){
   if(el.timing.value==="later"&&el.release.value){
    if(Date.parse(el.release.value)<=Date.now())el.release.setCustomValidity("Choose a future time.");
    if(Date.parse(el.release.value)>=Date.parse(el.due_at.value))el.due_at.setCustomValidity("Choose a deadline after publication.");
   }
   if(Date.parse(el.due_at.value)<=Date.now())el.due_at.setCustomValidity("Choose a future deadline.");
  }
  const invalid=pages[at].querySelector(":invalid:not(fieldset)");
  if(invalid){invalid.reportValidity();return}
  if(!at&&pick(".material-error").textContent){alert.textContent=pick(".material-error").textContent;return}
  if(at===2){
   try{
    for(const id of new FormData(f).getAll("class_id"))f.teamSettings(id);
    if(!validate(f))return;
   }catch(e){alert.textContent=e.message;return}
  }
  show(at+1)
 }
 next.onclick=move;
 back.onclick=()=>{alert.textContent="";if(at)show(at-1)};
 f.addEventListener("invalid",e=>{
  const i=pages.findIndex(page=>page.contains(e.target));
  if(i>=0&&i!==at)show(i)
 },true);
 f.addEventListener("submit",e=>{
  if(at!==3){e.preventDefault();e.stopPropagation();move()}
 });
 f.addEventListener("keydown",e=>{
  if(e.key==="Enter"&&e.target.matches("input:not([type=search],[type=file],[type=radio],[type=checkbox])")&&!e.isComposing){
   e.preventDefault();if(at<3)move()
  }
 });
 show(0)
}
