import {filesIn} from "./r2-storage.js";
// Suggested feedback is editable and never published automatically.
export const FEEDBACK_PRESETS={
 "General":[
  "Excellent effort! Keep building on your strengths.",
  "You are making progress. Review the feedback and try the next steps.",
  "Good start. Add more specific details to develop your response.",
  "Please read the instructions carefully and address every part of the task."
 ],
 "Reading and comprehension":[
  "Support your interpretation with relevant details from the text.",
  "Explain how the evidence connects to your answer.",
  "Review the passage and identify its main idea before answering."
 ],
 "Writing and language":[
  "Organize your ideas into clear paragraphs with smooth transitions.",
  "Strengthen your response by adding specific examples and explanations.",
  "Check your grammar, punctuation, spelling, and sentence structure.",
  "Revise for clarity and use more precise vocabulary.",
  "Make sure your conclusion connects to your main idea."
 ],
 "Performance tasks":[
  "Develop your output further using the rubric criteria as a guide.",
  "Review the requirements and complete the missing parts of your output.",
  "Reflect on your contribution and how you can support your team."
 ]
};
export const CLEAR_REASONS={
 unclear_photo:"Blurry or unreadable output",
 incomplete_work:"Incomplete answers or written output",
 wrong_file:"Wrong file or activity submitted",
 missing_attachment:"Missing required attachment",
 instructions:"Submission does not follow the instructions",
 resubmission:"Teacher requests a corrected submission",
 other:"Other reason"
};
export function feedbackPicker(esc){
 return '<label class="feedback-picker">Quick feedback<select aria-label="Select ready-made feedback" data-feedback-preset><option value="">Choose feedback…</option>'+Object.entries(FEEDBACK_PRESETS).map(([group,items])=>'<optgroup label="'+esc(group)+'">'+items.map(item=>'<option value="'+esc(item)+'">'+esc(item)+'</option>').join("")+'</optgroup>').join("")+'</select></label>';
}
export function bindFeedback(form){
 const picker=form.querySelector("[data-feedback-preset]"),field=form.elements.feedback;
 if(!picker||!field)return;
 picker.onchange=()=>{
  const phrase=picker.value;picker.value="";
  if(!Object.values(FEEDBACK_PRESETS).flat().includes(phrase))return;
  const next=field.value.trimEnd()+(field.value.trim()?"\n":"")+phrase;
  if(next.length>field.maxLength){field.focus();return}
  field.value=next;field.dispatchEvent(new Event("input",{bubbles:true}));field.focus();
 };
}
export function clearingReason(code,note){
 const reason=CLEAR_REASONS[code],extra=String(note||"").trim();
 if(!reason||!Object.hasOwn(CLEAR_REASONS,code)||extra.length>280||(code==="other"&&!extra))return "";
 return code==="other"?extra:reason+(extra?" · "+extra:"");
}
export function reviewTools({data,btn,esc,person,show,submit,checked,api,load,render,modal,me,start,finish,ask,toast}){
 function clearButton(a,s){
  const siblings=data.submissions.filter(b=>b.assignment_id===a.id&&b.version===s.version&&(s.sender?b.sender===s.sender:b.id===s.id));
  return btn(siblings.length>1?"Clear team submission":"Clear submission","clearAttempt",s.id,"btn danger");
 }
 function controls(a,s,r,includeClear=true){
  const primary=!s.sender||s.sender===s.student_id;
  const siblings=data.submissions.filter(b=>b.assignment_id===a.id&&b.version===s.version&&(s.sender?b.sender===s.sender:b.id===s.id));
  const body=(primary?"":btn("Open shared submission","reviewWork",siblings.find(b=>b.student_id===s.sender)?.id||s.id))+
  (s.requested?btn("Decline request","decline",s.id):"")+
  (r?'<h3>Individual marks</h3>'+siblings.map(b=>{
    const m=data.reviews.find(x=>x.submission_id===b.id);
    return '<div class="member-line"><strong>'+person(b.student_id)+'</strong><span>'+esc(m?.score??"Not rated")+(m?.adjustment!=null?" · Override":"")+'</span>'+btn("Adjust","override",b.id)+'</div>';
  }).join(""):"")+(includeClear?clearButton(a,s):"");
  return body?'<section class="output-box">'+body+'</section>':"";
 }
 async function action(op,id){
  if(op==="archiveWork"){
   const a=data.assignments.find(x=>x.id===id);
   if(!await ask(a.archived?"Reopen for missing learners?":"Archive this section’s work?",a.archived?"Only learners without a saved submission can respond. Existing attempts stay locked.":"This freezes submitted work, including pending reviews and revisions. Files, marks and feedback will be retained. Finish grading before archiving.",a.archived?"Reopen":"Archive"))return;
   start(a.archived?"restoreWork":"archiveWork");
   try{await checked(api.rpc("archive_work",{work_id:id,closing:!a.archived}));await load(me.role);render("Archive");toast(a.archived?"Reopened for missing learners":"Work archived")}finally{finish()}
   return;
  }
  const s=data.submissions.find(b=>b.id===id),a=data.assignments.find(x=>x.id===s.assignment_id),r=data.reviews.find(m=>m.submission_id===s.id);
  const adjust=op==="override",clear=op==="clearAttempt";
  const reasonChoices=Object.entries(CLEAR_REASONS).map(([code,label])=>'<option value="'+code+'">'+esc(label)+'</option>').join("");
  show(adjust?"Individual score":clear?"Clear submission?":"Decline another attempt",'<form id="attempt-change"><p>'+person(s.student_id)+' · '+esc(a.title)+'</p>'+
  (adjust?'<label>Score out of '+a.points+'<input type="number" min="0" max="'+a.points+'" value="'+(r.adjustment??"")+'"></label><small>Leave blank to restore the calculated mark. Only this learner is affected.</small>':clear?'<p class="cleared-notice">The current answers or output, score and feedback will be removed from active records. Previous attempts and files remain in private history. The '+esc(a.kind.toLowerCase())+' itself stays published. All affected team members will be notified.</p>':"")+
  (clear?'<label>Reason shown to students<select name="reasonCode" required><option value="">Select a reason</option>'+reasonChoices+'</select></label><label>Additional teacher note <textarea name="reasonNote" maxlength="280" placeholder="Optional, required for Other reason"></textarea></label><small data-reason-count aria-live="polite">0 / 280 characters</small><div class="clear-actions">'+btn("Cancel","close")+'<button type="submit" class="btn danger-action" disabled>Clear and notify</button></div>':'<label>Reason visible to the learner<textarea required maxlength="500"></textarea></label>'+submit(adjust?"Save individual mark":"Decline request"))+'</form>');
  const form=modal.querySelector("#attempt-change");
  const confirm=form.querySelector('button[type="submit"]');
  let busy=false;
  function updateReason(){
   if(!clear)return;
   const code=form.elements.reasonCode.value,note=form.elements.reasonNote;
   note.required=code==="other";
   form.querySelector("[data-reason-count]").textContent=note.value.length+" / 280 characters";
   confirm.disabled=busy||!clearingReason(code,note.value);
  }
  if(clear){form.addEventListener("input",updateReason);form.addEventListener("change",updateReason);updateReason()}
  form.onsubmit=async e=>{
   e.preventDefault();e.stopPropagation();
   if(busy)return;
   const score=form.querySelector("input")?.value;
   const reason=clear?clearingReason(form.elements.reasonCode.value,form.elements.reasonNote.value):form.querySelector("textarea").value.trim();
   if(!reason)return;
   busy=true;updateReason();start(clear?"clearWork":adjust?"score":"decline");
   let saved=false;
   try{
    await checked(api.rpc("manage_attempt",{sid:id,op:clear?"clear":op,reason,points:score?Number(score):null}));
    saved=true;modal.close();await load(me.role);render("Submissions");toast(clear?"Submission cleared and students notified.":"Record updated");
   }catch{if(saved)toast("Record saved. Refresh to see the latest submissions.");else form.nextElementSibling.textContent="Unable to update the record. Check the latest attempt and try again."}finally{busy=false;updateReason();finish()}
  };
 }
 return {clearButton,controls,action};
}
export function annotate(s,a,r,esc){
 const parts=a.questions?.length?a.questions.map((q,i)=>[q.text,s.answers?.[i]]):[["Written response",s.body]];
 return '<details class="individual-comments"><summary>Comments on individual answers</summary>'+parts.map(([title,text],i)=>'<label>'+esc(title)+'<small>'+esc(String(text||"").slice(0,180))+'</small><textarea rows="2" data-comment="'+i+'" maxlength="500" placeholder="Feedback on this answer">'+esc(r?.annotations?.[i]||"")+'</textarea></label>').join("")+'</details>';
}

// Draw in normalized image coordinates so feedback follows the page on mobile.
export function reviewImages(el,s,r,api,editing){
 const saved=(r?.annotations||[]).filter(x=>x&&typeof x==="object"&&Array.isArray(x.ink));
 const form=document.getElementById("grade");
 if(form)form.ink=saved.slice();
 for(const [i,file] of (s.outputs||[]).entries()){
  if(!/\.(jpe?g|webp|png)$/i.test(file.name))continue;
  const item=document.createElement("details"),summary=document.createElement("summary");
  summary.textContent=(editing?"Annotate · ":"View · ")+file.name;
  item.append(summary);el.append(item);
  let ready=false;
  item.ontoggle=async()=>{
   if(!item.open||ready)return;
   ready=true;
   const msg=document.createElement("p");
   msg.textContent="Opening image…";item.append(msg);
   try{
    const {data,error}=await filesIn(api,"wordside-outputs").download(file.path);
    if(error)throw error;
    const img=await createImageBitmap(data);
    if(!item.isConnected){img.close();return}
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    const scale=Math.min(1600/img.width,2200/img.height,1);
    canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.style.width="100%";
    const layer=saved.find(x=>x.file===i)||{file:i,ink:[]};
    if(form&&!form.ink.includes(layer))form.ink.push(layer);
    function draw(){
     ctx.drawImage(img,0,0,canvas.width,canvas.height);
     ctx.lineCap="round";ctx.lineJoin="round";ctx.lineWidth=Math.max(2,canvas.width/320);
     for(const stroke of layer.ink){
      ctx.strokeStyle=stroke.color;ctx.beginPath();
      for(const [x,y] of stroke.points)ctx.lineTo(x*canvas.width/1000,y*canvas.height/1000);
      ctx.stroke();
     }
    }
    msg.remove();draw();
    if(editing&&form){
     const bar=document.createElement("div");
     bar.innerHTML='<label>Ink<select><option value="#c21f48">Red</option><option value="#097150">Green</option><option value="#643cc7">Violet</option></select></label><button type="button" class="btn">Undo stroke</button><small>Publish feedback to save these marks.</small>';
     bar.querySelector("button").onclick=()=>{layer.ink.pop();draw()};
     item.append(bar);canvas.style.touchAction="none";
     let pen;
     canvas.onpointerdown=e=>{
      if(!e.isPrimary)return;
      canvas.setPointerCapture(e.pointerId);
      pen={color:bar.querySelector("select").value,points:[]};
      layer.ink.push(pen);canvas.onpointermove(e);
     };
     canvas.onpointermove=e=>{
      if(!pen||!canvas.hasPointerCapture(e.pointerId))return;
      const b=canvas.getBoundingClientRect();
      const x=Math.round(1000*(e.clientX-b.left)/b.width),y=Math.round(1000*(e.clientY-b.top)/b.height);
      const last=pen.points.at(-1);
      if(!last||Math.hypot(last[0]-x,last[1]-y)>3){pen.points.push([x,y]);draw()}
     };
     canvas.onlostpointercapture=()=>pen=null;
    }
    item.append(canvas);
   }catch{msg.textContent="Image preview unavailable. Download the original attachment."}
  };
 }
}

