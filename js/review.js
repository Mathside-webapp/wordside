export function reviewTools({data,btn,esc,person,show,submit,checked,api,load,render,modal,me,start,finish,ask,toast}){
 function controls(a,s,r){
  const primary=!s.sender||s.sender===s.student_id;
  const siblings=data.submissions.filter(b=>b.assignment_id===a.id&&b.version===s.version&&(s.sender?b.sender===s.sender:b.id===s.id));
  return '<section class="output-box">'+(primary?"":btn("Open shared submission","reviewWork",siblings.find(b=>b.student_id===s.sender)?.id||s.id))+
  (s.requested?btn("Decline request","decline",s.id):"")+
  (r?'<h3>Individual marks</h3>'+siblings.map(b=>{
    const m=data.reviews.find(x=>x.submission_id===b.id);
    return '<div class="member-line"><strong>'+person(b.student_id)+'</strong><span>'+esc(m?.score??"Not rated")+(m?.adjustment!=null?" · Override":"")+'</span>'+btn("Adjust","override",b.id)+'</div>';
  }).join(""):"")+btn(siblings.length>1?"Clear team submission":"Clear submission","clearAttempt",s.id,"btn danger")+'</section>';
 }
 async function action(op,id){
  if(op==="archiveWork"){
   const a=data.assignments.find(x=>x.id===id);
   if(!await ask(a.archived?"Reopen for missing learners?":"Archive this section’s work?",a.archived?"Only learners without a saved submission can respond. Existing attempts stay locked.":"This freezes submitted work, including pending reviews and revisions. Files, marks and feedback will be retained. Finish grading before archiving.",a.archived?"Reopen":"Archive"))return;
   start("archive");
   try{await checked(api.rpc("archive_work",{work_id:id,closing:!a.archived}));await load(me.role);render("Archive");toast(a.archived?"Reopened for missing learners":"Work archived")}finally{finish()}
   return;
  }
  const s=data.submissions.find(b=>b.id===id),a=data.assignments.find(x=>x.id===s.assignment_id),r=data.reviews.find(m=>m.submission_id===s.id);
  const adjust=op==="override",clear=op==="clearAttempt";
  show(adjust?"Individual score":clear?"Clear submission?":"Decline another attempt",'<form id="attempt-change"><p>'+person(s.student_id)+' · '+esc(a.title)+'</p>'+
  (adjust?'<label>Score out of '+a.points+'<input type="number" min="0" max="'+a.points+'" value="'+(r.adjustment??"")+'"></label><small>Leave blank to restore the calculated mark. Only this learner is affected.</small>':clear?"<p>All current attempts for this output leave the active record. This includes every team member. Previous attempts stay in history. A new attempt opens immediately.</p>":"")+
  '<label>Reason visible to the learner<textarea required maxlength="500"></textarea></label>'+submit(adjust?"Save individual mark":clear?"Clear and reopen":"Decline request")+'</form>');
  const form=modal.querySelector("#attempt-change");
  form.onsubmit=async e=>{
   e.preventDefault();e.stopPropagation();
   const score=form.querySelector("input")?.value;
   start(clear?"remove":"grade");
   try{
    await checked(api.rpc("manage_attempt",{sid:id,op:clear?"clear":op,reason:form.querySelector("textarea").value.trim(),points:score?Number(score):null}));
    modal.close();await load(me.role);render("Submissions");toast("Record updated");
   }catch{form.nextElementSibling.textContent="Check the reason and latest attempt, then retry."}finally{finish()}
  };
 }
 return {controls,action};
}
export function annotate(s,a,r,esc){
 const parts=a.questions?.length?a.questions.map((q,i)=>[q.text,s.answers?.[i]]):[["Written response",s.body]];
 return '<details><summary>Comments on individual answers</summary>'+parts.map(([title,text],i)=>'<label>'+esc(title)+'<small>'+esc(String(text||"").slice(0,180))+'</small><textarea data-comment="'+i+'" maxlength="500" placeholder="Feedback on this answer">'+esc(r?.annotations?.[i]||"")+'</textarea></label>').join("")+'</details>';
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
    const {data,error}=await api.storage.from("wordside-outputs").download(file.path);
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
