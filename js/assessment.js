  function hashString(value) {
    let h = 2166136261;
    for (const char of String(value || '')) {
      h ^= char.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function randomFrom(seed) {
    let s = seed >>> 0;
    return function () {
      s += 0x6D2B79F5;
      let t = s;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
export function shuffleArray(rows, seed) {
    const copy = rows.slice();
    const rng = randomFrom(hashString(seed));
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

export function parseQuestions([header,...rows]){
 if(!header)throw Error("The Questions sheet is empty.");
 const keys=header.map(v=>String(v).trim().toLowerCase().replace(/\s+/g,"_"));
 if(!keys.includes("question"))throw Error("Add a Question column on the Questions sheet.");
 return rows.map(row=>Object.fromEntries(keys.map((k,i)=>[k,String(row[i]??"").trim()]))).filter(r=>r.question).map(r=>{
  const type=/multiple|mcq/i.test(r.type||r.question_type)?"Multiple choice":/essay/i.test(r.type||r.question_type)?"Essay":"Short answer";
  const choices=type==="Multiple choice"?Array.from("abcdefgh",k=>r["option_"+k]).filter(Boolean):[];
  const points=Number(r.points||1),key=r.correct_answer||r.answer||"";
  if(type==="Multiple choice"&&choices.length<2||!Number.isInteger(points)||points<1||points>1000||r.question.length>2000||choices.some(c=>c.length>400)||key.length>2000)throw Error("Check question length, choices and whole points.");
  const answer=/^[a-h]$/i.test(key)&&!choices.includes(key)?choices[key.toUpperCase().charCodeAt(0)-65]||key:key;
  return {text:r.question,type,choices,points,accepted:type==="Essay"?[]:[answer]};
 });
}
export function rubricRows(text){
 return text.split("\n").filter(s=>s.trim()).map(s=>{
  const i=s.lastIndexOf("|"),points=Number(s.slice(i+1)),text=s.slice(0,i).trim();
  if(i<1||!text||points<1||!Number.isInteger(points))throw Error("Use one criterion per line, such as Evidence | 5");
  return {text,points};
 });
}
export function questionItems(a){
 const n=a.questions?.length||0;
 return (a.questions||[]).map((q,i)=>({text:q.text,type:q.type,points:q.points??(Math.round((i+1)*a.points/n)-Math.round(i*a.points/n)),question:i+1}));
}
export function rubricFor(a){
 const rubric=a.rubric||[];
 if(a.kind==="Performance task")return rubric;
 const essays=questionItems(a).filter(q=>q.type==="Essay");
 if(!essays.length)return [];
 const total=essays.reduce((n,q)=>n+q.points,0);
 return rubric.reduce((n,r)=>n+Number(r.points),0)===total?rubric:[];
}
export function itemsFor(a){
 const rubric=rubricFor(a),questions=questionItems(a);
 return rubric.length?[...questions.filter(q=>q.type!=="Essay"),...rubric]:questions;
}
export function markSheet(a,r,esc){
 const rubric=rubricFor(a),questions=questionItems(a),objective=rubric.length?questions.filter(q=>q.type!=="Essay"):questions;
 const oldMarks=r?.annotations?.find(v=>Array.isArray(v?.marks))?.marks;
 const items=itemsFor(a),marks=oldMarks?.length===items.length&&(!a.rubric?.length||rubric.length)?oldMarks:[];
 if(!items.length)return "";
 const numeric=(item,i,label)=>'<div class="mark-row"><label><span>'+label+esc(item.text)+(item.description?'<small>'+esc(item.description)+'</small>':"")+'</span><span class="mark-value"><input type="number" aria-label="Points for '+esc(item.text)+'" min="0" max="'+item.points+'" step="1" data-mark value="'+(Number.isFinite(marks?.[i])?marks[i]:"")+'"> / '+item.points+'</span></label></div>';
 let html=objective.length?'<fieldset class="mark-sheet"><legend>Question scores</legend>'+objective.map((q,i)=>numeric(q,i,"Question "+q.question+" · ")).join("")+'</fieldset>':"";
 if(rubric.length){
  const offset=objective.length,holistic=rubric[0]?.kind==="holistic"&&Array.isArray(rubric[0].levels);
  html+='<fieldset class="mark-sheet"><legend>'+(holistic?"Holistic rubric":"Analytic rubric")+(a.kind==="Activity"?" · Essay":"")+'</legend>';
  if(holistic){html+='<label>Overall performance<select data-mark required><option value="">Select performance level</option>'+rubric[0].levels.map(l=>'<option value="'+Number(l.points)+'" '+(marks?.[offset]===l.points?"selected":"")+'>'+esc(l.text)+' ('+l.points+' points)'+(l.description?" — "+esc(l.description):"")+'</option>').join("")+'</select></label>'}
  else html+=rubric.map((item,i)=>numeric(item,offset+i,(i+1)+". ")).join("");
  html+='</fieldset>';
 }
 return html+'<output class="grade-total" aria-live="polite"></output>';
}
export function bindMarks(form){
 const fields=[...form.querySelectorAll("[data-mark]")];if(!fields.length)return;
 const score=form.elements.score,live=form.querySelector(".grade-total"),holistic=fields.some(i=>i.tagName==="SELECT");
 function update(){
  const active=fields.some(i=>i.value!=="");
  fields.forEach(i=>i.required=active||holistic);
  score.readOnly=active||holistic;
  if(active)score.value=fields.reduce((n,i)=>n+Number(i.value),0);
  live.textContent=active?"Score · "+score.value+" / "+score.max:holistic?"Select a performance level and enter any question scores.":"Enter a total or score each item.";
 }
 fields.forEach(i=>{i.oninput=update;i.onchange=update});
 update();
}
export function paginate(f,key){
 const pages=[...f.querySelectorAll(".q-card")];if(!pages.length)return;
 const send=f.querySelector("button:not([type=button])"),attachments=f.querySelectorAll(".output-box");
 const nav=document.createElement("div");
 nav.className="page-turn";
 nav.innerHTML='<output aria-live="polite"></output><progress></progress><button type="button">Previous</button><button type="button">Next</button>';
 pages[0].before(nav);
 const [prev,next]=nav.querySelectorAll("button");
 let i=Math.max(0,Math.min(pages.length-1,Number(localStorage.getItem(key+":page"))||0));
 const answered=p=>[...p.querySelectorAll("textarea,input")].some(v=>v.type==="radio"?v.checked:v.value.trim());
 function progress(){
  const n=pages.filter(answered).length;
  nav.firstChild.textContent="Question "+(i+1)+" of "+pages.length+" · "+n+" answered";
  nav.children[1].max=pages.length;nav.children[1].value=n;
 }
 function draw(){
  pages.forEach((p,j)=>p.hidden=i!==j);
  prev.disabled=i===0;next.hidden=i===pages.length-1;send.hidden=!next.hidden;
  attachments.forEach(v=>v.hidden=!next.hidden);
  progress();try{localStorage.setItem(key+":page",i)}catch{}
 }
 prev.onclick=()=>{if(i>0)i--;draw()};
 next.onclick=()=>{if(i<pages.length-1)i++;draw()};
 f.addEventListener("input",progress);
 f.addEventListener("invalid",e=>{const j=pages.indexOf(e.target.closest(".q-card"));if(j>=0&&j===pages.findIndex(p=>p.querySelector(":invalid"))){i=j;draw()}},true);
 f.addEventListener("submit",e=>{if(!next.hidden){e.preventDefault();e.stopPropagation();next.click()}});
 draw();
}
export function status(a,s,r,now=Date.now()){
 if(s&&!r?.revise)return Date.parse(s.created_at)>Date.parse(a.due_at)?"Late":"Submitted";
 return Date.parse(a.due_at)<now?"Missed":"To Do";
}
