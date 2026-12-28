import {ask,progress,credentials} from "./dialogs.js?v=22";
import {start,finish} from "./access.js?v=moon22";
function studentImportCell(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/\s+/g, ' ').trim();
}

function normalizeImportedGender(value) {
  const text = studentImportCell(value).toLowerCase().replace(/\./g, '');
  if (['m', 'male', 'boy'].includes(text)) return 'Male';
  if (['f', 'female', 'girl'].includes(text)) return 'Female';
  if (text.includes('prefer not')) return 'Prefer not to say';
  return '';
}

function normalizeStudentNameKey(value) {
  return studentImportCell(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function looksLikeLrn(value) {
  return /^[0-9]{12}$/.test(studentImportCell(value));
}

function looksLikeStudentName(value) {
  const text = studentImportCell(value);
  if (text.length < 3 || !/[A-Za-zÀ-ÿÑñ]/.test(text)) return false;
  if (/^(name|student|learner|lrn|sex|gender|birth|age|address|father|mother|guardian|remarks|total)/i.test(text)) return false;
  return true;
}

function findStudentHeader(rows) {
  const limit = Math.min(rows.length, 200);
  for (let r = 0; r < limit; r += 1) {
    const cells = (rows[r] || []).map(studentImportCell);
    const normalized = cells.map(value => value.toLowerCase().replace(/\s+/g, ' ').trim());
    const lrnCol = normalized.findIndex(value => /^l[. ]?r[. ]?n\b|learner(?:'s)? reference (number|no)/.test(value));
    const nameCol = normalized.findIndex(value => /^(?:name(?:\s*\(|$| of (?:the )?(?:learner|student))|(?:student|learner)(?:'s)?\s+(?:full\s+)?name\b|full\s+name\b)/.test(value));
    const sexCol = normalized.findIndex(value => /^sex\b/.test(value) || /^gender\b/.test(value));
    const lastCol=normalized.findIndex(value=>/^(last name|surname|family name)\b/.test(value));
    const firstCol=normalized.findIndex(value=>/^(first name|given name)\b/.test(value));
    const middleCol=normalized.findIndex(value=>/^middle name\b/.test(value));
    if ((nameCol >= 0 || (lastCol>=0&&firstCol>=0)) && (lrnCol >= 0 || sexCol >= 0)) {
      return { row: r, lrnCol, nameCol, sexCol,lastCol,firstCol,middleCol };
    }
  }
  return null;
}

export function extractStudentRecordsFromRows(sourceRows) {
  const rows = (sourceRows || []).map(row => Array.isArray(row) ? row : []);
  const sampleText = rows.slice(0, 90).flat().map(studentImportCell).join(' ').toUpperCase();
  const header = findStudentHeader(rows);
  const isSf1 = sampleText.includes('SCHOOL FORM 1') || sampleText.includes('SCHOOL REGISTER') || /\bSF\s*1\b/.test(sampleText);
  const records = [];

  if (isSf1) {
    let groupGender = 'Male';
    const firstDataRow = header ? header.row + 1 : 0;
    for (let r = firstDataRow; r < rows.length; r += 1) {
      const row = rows[r] || [];
      const rowCells = row.map(studentImportCell);
      const rowText = rowCells.slice(0, (header?.nameCol ?? 5) + 1).join(' ').toUpperCase();
      if (/\bTOTAL\s+MALE\b|^\s*FEMALE(?: LEARNERS)?\s*$/.test(rowText)) {
        groupGender = 'Female';
        continue;
      }
      if (/\bTOTAL\s+FEMALE\b|\bCOMBINED\b/.test(rowText)) break;

      let lrnCol = header?.lrnCol ?? -1;
      if (lrnCol < 0) lrnCol = rowCells.findIndex(looksLikeLrn);
      if (lrnCol < 0 && !header) continue;

      let name = header?.nameCol >= 0 ? studentImportCell(rowCells[header.nameCol]) : '';
      if (!looksLikeStudentName(name) && header?.lastCol>=0 && header?.firstCol>=0) name=[rowCells[header.lastCol],rowCells[header.firstCol],header.middleCol>=0?rowCells[header.middleCol]:''].filter(Boolean).join(', ');
      if (!looksLikeStudentName(name) && !header) {
        for (let c = lrnCol + 1; c < Math.min(rowCells.length, lrnCol + 6); c += 1) {
          if (looksLikeStudentName(rowCells[c])) {
            name = studentImportCell(rowCells[c]);
            break;
          }
        }
      }
      if (!looksLikeStudentName(name)) continue;

      let gender = header?.sexCol >= 0 ? normalizeImportedGender(rowCells[header.sexCol]) : '';
      if (!gender) {
        gender = header?.sexCol >= 0 ? 'Not specified' : (rowCells.slice(lrnCol+1,lrnCol+9).map(normalizeImportedGender).find(Boolean) || groupGender);
      }
      records.push({ name, gender, lrn: studentImportCell(rowCells[lrnCol]) });
    }
    if (records.length) return { records, format: 'DepEd SF1' };
  }

  if (header && (header.nameCol>=0 || (header.lastCol>=0&&header.firstCol>=0))) {
    for (let r = header.row + 1; r < rows.length; r += 1) {
      const row = rows[r] || [];
      const name = header.nameCol>=0?studentImportCell(row[header.nameCol]):[row[header.lastCol],row[header.firstCol],header.middleCol>=0?row[header.middleCol]:''].map(studentImportCell).filter(Boolean).join(', ');
      if (!looksLikeStudentName(name)) continue;
      const gender = header.sexCol >= 0 ? normalizeImportedGender(row[header.sexCol]) : '';
      records.push({ name, gender: gender || 'Not specified',lrn:studentImportCell(row[header.lrnCol]) });
    }
    if (records.length) return { records, format: 'Excel list' };
  }

  return { records: [], format: 'Unknown' };
}


let library;
export function sheetJS(){
 return library??=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src=new URL("../vendor/sheetjs-0.20.3.js",import.meta.url).href;
  script.onload=()=>resolve(window.XLSX);
  script.onerror=()=>{library=null;reject(Error("Spreadsheet reader unavailable."))};
  document.head.append(script);
 });
}
export function rosterEditor(room,{esc,show,api,demo,data,refresh,excel}){
 show("Add students",`<form id="enrolSheet"><div class="sf1-import"><button type="button" class="btn sf1-attach" aria-label="Attach DepEd SF1 spreadsheet" title="Import DepEd SF1 (.xls or .xlsx)"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.4 11.6-8.8 8.8a6 6 0 0 1-8.5-8.5l9.5-9.5a4 4 0 0 1 5.7 5.7l-9.5 9.5a2 2 0 0 1-2.8-2.8l8.8-8.8"/></svg></button><input type="file" hidden aria-label="DepEd SF1 spreadsheet" accept=".xls,.xlsx"><span>DepEd SF1 · XLS or XLSX</span></div>
 <p>Enter or import each learner’s official 12-digit LRN to enable LRN sign-in. Without an LRN, students can use their generated username. Existing matching accounts keep their passwords.</p>
 <div class="members-list"></div>
 <button class="btn" type="button" id="addRow">+ Add learner</button>
 <details><summary>Paste multiple names</summary><textarea placeholder="One name per line"></textarea><button type="button" class="btn" id="pasteNames">Add names</button></details>
 <p role="status"></p><button class="btn primary" type="submit">Create accounts</button></form>`);
 const form=document.querySelector("#enrolSheet"),list=form.querySelector(".members-list"),status=form.querySelector("[role=status]"),upload=form.querySelector("[type=file]"),submit=form.querySelector("[type=submit]");
 form.querySelector(".sf1-attach").onclick=()=>upload.click();
 const names=new Set(data.enrollments.filter(e=>e.class_id===room).map(e=>normalizeStudentNameKey(data.profiles.find(p=>p.id===e.student_id)?.name)));
 function add({name="",gender="Not specified",lrn=""}={}){
  const line=document.createElement('div');line.className='learner-row';
  line.innerHTML=`<input aria-label="Student name" placeholder="Full name" maxlength="100" value="${esc(name)}"><select aria-label="Sex">${["Not specified","Male","Female","Prefer not to say"].map(g=>`<option ${g===gender?"selected":""}>${g}</option>`).join("")}</select><input aria-label="LRN" inputmode="numeric" placeholder="12-digit LRN" maxlength="12" autocomplete="off" pattern="[0-9]{12}" value="${esc(lrn)}"><button type="button" aria-label="Remove row">×</button><small></small>`;
  line.querySelector('button').onclick=()=>{line.remove();review()};
  list.append(line);
 }
 function review(){
  const seen=new Set(),seenNames=new Set(),rows=[];let invalid=false;
  for(const row of list.children){
   const [n,g,l]=row.querySelectorAll('input,select'),name=n.value.trim(),lrn=l.value.trim(),key=normalizeStudentNameKey(name);
   const hint=row.querySelector('small');hint.textContent="";
   if(!name&&!lrn)continue;
   if(!name||name.length>100||lrn&&(!looksLikeLrn(lrn)||seen.has(lrn))){invalid=true;hint.textContent='Check name or duplicate/invalid LRN.'}
   else if(names.has(key)||seenNames.has(key))hint.textContent="Similar name found. Check before creating.";
   if(lrn)seen.add(lrn);seenNames.add(key);rows.push({name,gender:g.value,lrn});
  }
  status.textContent=rows.length+' learners'+(invalid?' · Correct flagged rows before continuing.':'');
  submit.disabled=invalid||!rows.length;return rows;
 }
 add();review();list.oninput=review;
 form.querySelector('#addRow').onclick=()=>{add();list.lastElementChild.querySelector('input').focus()};
 form.querySelector('#pasteNames').onclick=()=>{const t=form.querySelector('textarea');t.value.split(/\r?\n/).filter(x=>x.trim()).forEach(name=>add({name}));t.value='';review()};
 upload.onchange=async()=>{
  const file=upload.files[0];if(!file)return;
  try{
   if(file.size>8388608||!/[.]xlsx?$/i.test(file.name))throw Error("Choose an XLS or XLSX file up to 8 MB.");
   status.textContent='Reading SF1…';submit.disabled=true;
   const XLSX=await sheetJS(),wb=XLSX.read(await file.arrayBuffer(),{type:"array",sheetRows:1000,cellHTML:false,cellFormula:false});
   const sheets=wb.SheetNames.map(name=>({name,...extractStudentRecordsFromRows(XLSX.utils.sheet_to_json(wb.Sheets[name],{header:1,defval:"",raw:false,blankrows:true}))})).filter(x=>x.records.length);
   if(!sheets.length)throw Error("No learners found. Check the LRN, Name and Sex headings.");
   const append=s=>{if(!review().length)list.replaceChildren();s.records.forEach(add);review();status.textContent+=" · "+s.name+" imported. Review before saving."};
   if(sheets.length===1)append(sheets[0]);else{
    const select=document.createElement("select");select.add(new Option("Choose a worksheet",""));sheets.forEach((s,i)=>select.add(new Option(s.name+" ("+s.records.length+")",i)));
    select.onchange=()=>{if(select.value!==""){append(sheets[+select.value]);select.remove()}};upload.after(select);review()
   }
  }catch(e){review();status.textContent=e.message}
  upload.value='';
 };
 form.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();if(submit.disabled)return;
  const rows=review();if(submit.disabled)return;
  if(demo){status.textContent="Preview only. Account creation requires a signed-in teacher.";return}
  if(!await ask("Create student accounts?","Process "+rows.length+" "+(rows.length===1?"learner":"learners")+" for this class? Matching LRNs and names will be enrolled without changing existing passwords.","Create accounts"))return;
  start("enrolling");
  form.inert=true;submit.disabled=true;
  const dlg=form.closest("dialog"),block=e=>e.preventDefault();
  dlg.addEventListener("cancel",block);dlg.querySelector(".close").disabled=true;
  const results=Array(rows.length).fill(null);
  let attemptedThrough=0, stopReason="Import stopped. Retry the remaining learners.";
  try{
   for(let i=0;i<rows.length;i+=2){
    const chunk=rows.slice(i,i+2);
    status.textContent="Processing "+(i+1)+"–"+Math.min(i+2,rows.length)+" of "+rows.length+"…";
    progress(status.textContent);
    // If the network fails, only the current request is uncertain. Later rows were not sent.
    attemptedThrough=i+chunk.length;
    const {data:batch,error}=await api.functions.invoke("enroll-roster",{body:{class_id:room,confirm:true,students:chunk}});
    if(error||!Array.isArray(batch?.results))break;
    for(const r of batch.results)if(Number.isInteger(r.index)&&r.index>=0&&r.index<chunk.length)results[i+r.index]=r;
    const stopped=batch.results.find(r=>[401,403,429,503].includes(r.status));
    if(batch.processed<batch.requested||stopped){
     attemptedThrough=i+Math.min(chunk.length,Math.max(0,Number(batch.processed)||0));
     if(stopped)stopReason=stopped.error||stopReason;
     break;
    }
   }
  }catch{
   // Preserve confirmed credentials when later batches are interrupted.
  }finally{
   dlg.removeEventListener("cancel",block);
   finish();
   credentials(show,esc,rows.map((r,i)=>{
    const out=results[i];
    return {name:r.name,lrn:out?.ok?r.lrn:"",username:out?.username,password:out?.ok?out.password:"",status:out?.ok&&out.existing?"Enrolled · existing password unchanged":out?.error||(i>=attemptedThrough?"Not attempted · "+stopReason:"Unconfirmed. Check the roster before retrying.")};
   }),excel);
   try{await refresh()}catch{dlg.querySelector("[role=alert]").textContent="Refresh the roster after saving these details."}
  }
 }
}

