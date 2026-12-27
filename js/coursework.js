import {sheetJS} from "./sf1.js?v=21";
import {shuffleArray,parseQuestions,rubricRows} from "./assessment.js?v=21";
import { planner } from "./teams.js?v=21";
import { sectionPicker } from "./sections.js?v=18";
import { api, data, demo, me, save } from "./data.js?v=moon20";
import { icon } from "./home.js?v=moon15";
import { start, finish } from "./access.js?v=moon19";
const bucket = "wordside-materials";
const formats = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const categories = [
  "Reading",
  "Writing",
  "Grammar",
  "Vocabulary",
  "Literature",
  "Listening",
  "Standard",
];
const demoFiles = new Map();
export const scheduled = (a) => Date.parse(a.publish_at) > Date.now();
export function coursework({
  esc,
  btn,
  field,
  area,
  select,
  submit,
  show,
  tool,
  toast,
}) {
  const opts = (items) =>
    items.map((item) => `<option>${esc(item)}</option>`).join("");
  function prose(source) {
    return esc(source)
      .split("\n")
      .map((line) => {
        const text = line
          .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
          .replace(/\*([^*]+)\*/g, "<em>$1</em>");
        return text.startsWith("## ") ? "<h3>" + text.slice(3) + "</h3>" : text;
      })
      .join("\n");
  }
  const part = (number, title) =>
    `<h3 class="form-part"><span>${number}</span>${title}</h3>`;
  function compose(kind, room, source=null, editing=[], keys=[]) {
    const edit=editing.length>0, locked=edit&&[...data.submissions,...(data.cleared||[])].some(s=>editing.some(a=>a.id===s.assignment_id));
    const classes = data.classes
      .filter((c) => !c.archived)
      .sort((a, b) => Number(b.id === room) - Number(a.id === room));
    const comps = [
      ...new Set(
        data.journal
          .filter((j) => j.section === "Competencies")
          .map((j) => j.title),
      ),
    ];
    show(
      edit?"Edit "+kind.toLowerCase():kind ? "Create " + kind.toLowerCase() : "Create classwork",
      `<form id="assign" class="workspace">
 <div>${part(1, "Details")}
 ${kind ? `<input type="hidden" name="kind" value="${kind}">` : select("Type", "kind", ["Activity", "Performance task"])}
 ${field("Title", "title", "text", 'autofocus maxlength="180"')}
 <div data-activity>${select("Category", "category", categories)}</div>
 ${area("Instructions", "prompt", "", 'maxlength="8000" required')}
 <div class="passage-area">
 <label for="passage">Passage or reference (optional)</label>
 <div class="text-tools">${tool("Heading", "format", "## ", "type") + tool("Bold", "format", "**", "bold") + tool("Italic", "format", "*", "italic") + btn("Preview", "preview", "", "plain", "eye")}</div>
 <textarea id="passage" aria-label="Passage" placeholder="Write or paste a passage, or attach a file below." name="passage" maxlength="50000"></textarea>
 <article class="prose" hidden></article></div>
 <label class="clip-control" title="Attach files or images"><svg class="ico" width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11 12 20a6 6 0 0 1-8.5-8.5L13 2a4 4 0 0 1 5.7 5.7l-9.5 9.5a2 2 0 0 1-2.8-2.8l9-9"/></svg>
 <input aria-label="Attach files or images" type="file" multiple accept="${formats.join(",")}"></label><small>Up to 3 files · 10 MB each · PDF, DOCX, TXT or images</small><div class="file-list"></div>
 </div><div>${part(2, "Class and scoring")}
 <fieldset class="section-box"><legend>Sections</legend><div class="section-picker"></div></fieldset>
 <div class="choose-skill"><label>Competency (optional)<select name="competency"><option value="">None selected</option>${opts(comps)}</select></label>${btn("New", "newSkill", "", "btn", "plus")}</div>
 <div class="make-skill" hidden><label>New competency<input maxlength="180" placeholder="Identify supporting evidence"></label>${btn("Add competency", "saveSkill", "", "btn", "check")}</div>
 ${field("Total points", "points", "number", 'min="1" max="1000" value="20"')}
 <label>Essay rubric (optional)<textarea name="criteria" maxlength="5000" placeholder="Evidence | 5&#10;Organization | 5"></textarea><small>One criterion per line. Points must match the total.</small></label>
 <fieldset id="group-mode"></fieldset>
 ${part(3, "Publishing")}
 <label>Student attachments<select name="output"><option value="optional">Optional</option><option value="required">Require at least one file</option></select></label>
 <label>Another attempt<select name="retry"><option value="yes">With teacher approval</option><option value="no">Single attempt</option></select></label>
 <label>Post to students<select name="timing"><option value="now">Immediately</option><option value="later">Schedule for later</option></select></label>
 <label hidden>Publish at (local time)<input name="release" type="datetime-local" disabled></label>
 <label>Deadline reminder<select name="reminder_hours"><option value="0">Off</option><option value="24">24 hours before</option><option value="48">48 hours before</option><option value="72">72 hours before</option></select></label>
 ${field("Deadline (local time)", "due_at", "datetime-local")}
 <small>${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}</small></div>
 <div class="questions" data-activity>${part(4, "Questions")}<label><input type="checkbox" name="shuffle"> Randomize questions and choices per learner</label>
 <label class="btn">Import questions<input type="file" accept=".xls,.xlsx,.csv" id="question-file"></label>
 <small>Questions sheet · Question, Type, Option A–D, Correct Answer, Points. Imports append to your list.</small>
 <div class="question-list"></div>
 ${btn("Add question", "addQuestion", "", "btn", "plus")}<small> Without questions, students can submit text or a file.</small></div>
 <div class="dialog-actions">${btn("Cancel", "close") + submit("Publish to sections")}</div></form>`,
    );
    const f = document.getElementById("assign"),
      el = f.elements,
      get = (q) => f.querySelector(q);
    const files = get("[type=file]"),
      editor = get("#passage"),
      preview = get("article");
    if(edit){
     get(".section-box").textContent="Editing · "+editing.map(a=>classes.find(c=>c.id===a.class_id)?.name).join(", ")+" · Existing attachments and teams stay in place.";
     files.closest("label").hidden=true;files.closest("label").nextElementSibling.hidden=true;
    }else sectionPicker(get(".section-picker"),classes,"wordside:"+me.id+":new:"+kind,esc,null,room||(classes.length===1?classes[0].id:null));
    f.teamSettings=planner(f,data,api,esc);
    const updateKind = () => {
      const task = el.kind.value === "Performance task";
      get("#group-mode").hidden=!task;
      f.querySelectorAll("[data-activity]").forEach((box) => {
        box.hidden = task;
        box
          .querySelectorAll("input,select,textarea")
          .forEach((input) => (input.disabled = task));
      });
    };
    updateKind();
    function timing() {
      const later = el.timing.value === "later";
      el.release.disabled = el.release.closest("label").hidden = !later;
      el.release.required = later;
      get("button:not([type])").innerHTML =
        icon(later ? "clock" : "send", 17) +
        (later ? "Schedule post" : "Publish to sections");
    }
    function option(set) {
      const line = document.createElement("div");
      line.className = "option-line";
      line.innerHTML =
        '<input required aria-label="Answer choice" placeholder="Answer choice" maxlength="400">' +
        tool("Remove choice", "removeOption", "", "minus");
      set.append(line);
    }
    function total(){
     if(f.locked)return;
     const boxes=[...f.querySelectorAll(".q-points")];
     el.points.readOnly=!!boxes.length&&el.kind.value==="Activity";
     if(el.points.readOnly)el.points.value=boxes.reduce((sum,input)=>sum+Number(input.value),0);
    }
    function renumber() {
      total();
      f.querySelectorAll(".q-card").forEach(
        (card, i) =>
          (card.querySelector("legend").textContent = "Question " + (i + 1)),
      );
    }
    f.onchange = (e) => {
      const t = e.target;
      if (t === el.kind) {updateKind();total()}
      if (t === el.timing) timing();
      if (t.matches(".q-type")) {
        t.closest("fieldset").querySelector(".key-line").hidden=t.value==="Essay";
        const box = t.closest("fieldset").querySelector(".choice-area");
        box.hidden = t.value !== "Multiple choice";
        box.querySelectorAll("input").forEach((i) => (i.disabled = box.hidden));
      }
      if (t === files) {
        const list = Array.from(files.files);
        files.setCustomValidity(
          list.length > 3 ||
            list.some(
              (file) =>
                !formats.includes(file.type) ||
                file.size > 10485760 ||
                !file.size,
            )
            ? "Select up to three supported files, no larger than 10 MB each."
            : "",
        );
        files.reportValidity();
        get(".file-list").innerHTML = list
          .map((file) => "<small>" + esc(file.name) + "</small>")
          .join("");
      }
    };
    f.oninput = () => {total();
      el.release.setCustomValidity("");
      el.due_at.setCustomValidity("");
      f.querySelectorAll(".option-line input").forEach((i) =>
        i.setCustomValidity(""),
      );
    };
    f.onclick = async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const a = b.dataset.action;
      if (a === "format") {
        const token = b.dataset.value,
          start = editor.selectionStart,
          end = editor.selectionEnd;
        const h = token === "## ",
          from = h ? editor.value.lastIndexOf("\n", start - 1) + 1 : start;
        editor.setRangeText(
          token + editor.value.slice(from, end) + (h ? "" : token),
          from,
          end,
        );
        editor.hidden = false;
        preview.hidden = true;
        get("[data-action=preview]").innerHTML = icon("eye") + " Preview";
        editor.focus();
        editor.setSelectionRange(start + token.length, end + token.length);
      }
      if (a === "preview") {
        preview.innerHTML = prose(editor.value) || "No passage yet.";
        preview.hidden = !preview.hidden;
        editor.hidden = !preview.hidden;
        b.innerHTML = preview.hidden
          ? icon("eye") + " Preview"
          : icon("pencil") + " Edit";
      }
      if (a === "newSkill") {
        const box = get(".make-skill");
        box.hidden = !box.hidden;
        box.querySelector("input").focus();
      }
      if (a === "saveSkill") {
        const input = get(".make-skill input"),
          name = input.value.trim();
        if (!name) {
          input.focus();
          return;
        }
        start("journal");
        b.disabled = true;
        get("button:not([type])").disabled = true;
        try {
          if (
            !Array.from(el.competency.options).some((o) => o.value === name)
          ) {
            const entry = await save("journal", {
              section: "Competencies",
              title: name,
              body: name,
            });
            data.journal.push(entry);
            el.competency.add(new Option(name, name));
          }
          el.competency.value = name;
          get(".make-skill").hidden = true;
          input.value = "";
        } catch {
          document.querySelector("#modal [role=alert]").textContent =
            "Could not save the competency. Try again.";
        } finally {
          finish();
          b.disabled = false;
          get("button:not([type])").disabled = false;
        }
      }
      if (a === "addQuestion") {
        if (f.querySelectorAll(".q-card").length >= 50) return;
        const card = document.createElement("fieldset");
        card.className = "q-card";
        card.innerHTML = `<legend></legend><div class="option-line"><select class="q-type" aria-label="Response format">${opts(["Multiple choice", "Short answer", "Essay"])}</select>${tool("Remove question", "removeQuestion", "", "trash-2")}</div>
     <label>Points<input type="number" class="q-points" required min="1" max="1000" value="1"></label><label>Question<textarea required maxlength="2000" placeholder="What would you like students to answer?"></textarea></label>
     <label class="key-line">Accepted answers (optional)<textarea maxlength="2000" placeholder="One per line. Use the exact choice text."></textarea><small>Case and surrounding spaces are ignored. Key every question for automatic scoring with individual points.</small></label>
     <div class="choice-area"><div class="choices"></div>${btn("Add choice", "option", "", "plain", "plus")}</div>`;
        get(".question-list").append(card);
        renumber();
        option(card.querySelector(".choices"));
        option(card.querySelector(".choices"));
        card.querySelector("textarea").focus();
      }
      if (a === "removeQuestion") {
        b.closest("fieldset").remove();
        renumber();
      }
      if (a === "option") {
        const set = b.previousElementSibling;
        if (set.children.length < 8) option(set);
      }
      if (a === "removeOption") {
        const line = b.closest(".option-line");
        if (line.parentElement.children.length > 2) line.remove();
      }
    };
    function append(q){
     get("[data-action=addQuestion]").click();
     const card=get(".question-list").lastElementChild;
     card.querySelector("textarea").value=q.text;
     card.querySelector(".q-type").value=q.type;
     card.querySelector(".q-points").value=q.points;
     card.querySelector(".key-line textarea").value=(q.accepted||[]).join("\n");
     for(let i=2;i<q.choices.length;i++)card.querySelector("[data-action=option]").click();
     q.choices.forEach((v,i)=>card.querySelectorAll(".choices input")[i].value=v);
     card.querySelector(".q-type").dispatchEvent(new Event("change",{bubbles:true}));
     total();
    }
    get("#question-file").addEventListener("change",async e=>{
     const input=e.target,file=input.files[0];if(!file)return;
     const send=get("button:not([type])");send.disabled=true;
     try{
      if(file.size>8388608)throw Error("Use a workbook under 8 MB.");
      const X=await sheetJS(),book=X.read(await file.arrayBuffer(),{type:"array",sheetRows:1000,cellHTML:false,cellFormula:false});
      const sheet=book.Sheets[book.SheetNames.find(n=>n.trim().toLowerCase()==="questions")||book.SheetNames[0]];
      const rows=parseQuestions(X.utils.sheet_to_json(sheet,{header:1,raw:false,defval:""}));
      if(!rows.length||rows.length+f.querySelectorAll(".q-card").length>50)throw Error("Use 1 to 50 questions in total.");
      if(f.isConnected)rows.forEach(append);
     }catch(err){f.closest("dialog")?.querySelector("[role=alert]")?.replaceChildren(err.message)}
     finally{send.disabled=false;input.value=""}
    });
    if(source){
     f.editing=editing;f.locked=locked;
     const local=v=>new Date(Date.parse(v)-new Date(v).getTimezoneOffset()*60000).toISOString().slice(0,16);
     for(const field of ["title","category","prompt","passage","points","competency","reminder_hours"]){
      const input=el.namedItem(field),v=source[field]??"";
      if(input.tagName==="SELECT"&&v&&![...input.options].some(o=>o.value===String(v)))input.add(new Option(v,v));
      input.value=v;
     }
     el.criteria.value=(source.rubric||[]).map(c=>c.text+" | "+c.points).join("\n");
     el.shuffle.checked=source.shuffle;
     el.retry.value=source.allow_retry===false?"no":"yes";el.output.value=source.require_output?"required":"optional";
     if(edit)el.due_at.value=local(source.due_at);
     if(edit&&scheduled(source)){el.timing.value="later";el.release.value=local(source.publish_at);timing()}
     else if(edit)el.timing.closest("label").hidden=true;
     if(!edit){el.namedItem("title").value=("Copy · "+source.title).slice(0,180);if(source.attachments?.length) get(".file-list").textContent="Reattach any materials needed for this copy."}
     if(edit)get("#group-mode").hidden=true;
     if(!edit&&["group","pair","class"].includes(source.team_mode)){
      el.collab.value=source.team_mode;get("#group-mode select").value=source.student_formed?"students":"teacher";get(".limit select").value=source.member_limit;get("#group-mode select").dispatchEvent(new Event("change",{bubbles:true}));
     }
     const n=(source.questions||[]).length;
     (source.questions||[]).forEach((q,i)=>append({...q,points:q.points??Math.max(1,Math.round((i+1)*source.points/n)-Math.round(i*source.points/n)),accepted:keys?.[i]}));
     if(locked){
      el.points.value=source.points;
      for(const node of [get(".questions"),el.points,el.criteria,el.output,editor])node.inert=true;
      get(".questions").querySelectorAll("input,textarea,select").forEach(input=>input.disabled=true);
      get(".section-box").append(" Submissions exist. Questions, points, passage, rubric and file requirements are locked.");
     }
     if(edit)get("button:not([type])").textContent="Save changes";
     f.closest("dialog").scrollTop=0;
    }
  }
  function validate(f) {
    const el = f.elements;
    if (el.timing.value === "later") {
      const pub = Date.parse(el.release.value);
      if (pub <= Date.now()&&!f.editing?.length)
        el.release.setCustomValidity("Choose a future time.");
      if (pub >= Date.parse(el.due_at.value))
        el.due_at.setCustomValidity("Choose a deadline after publication.");
    }
    if (!f.locked&&el.kind.value === "Activity")
      for (const set of f.querySelectorAll(".choices")) {
        const vals = new Set();
        for (const inp of set.querySelectorAll("input:enabled")) {
          const v = inp.value.trim().toLowerCase();
          inp.setCustomValidity(
            !v || vals.has(v) ? "Enter a distinct answer choice." : "",
          );
          vals.add(v);
        }
      }
    return f.reportValidity();
  }
  async function publish(f, x) {
    const task = x.kind === "Performance task";
    const questions = task||f.locked
      ? []
      : Array.from(f.querySelectorAll(".q-card"), (card) => ({
          type: card.querySelector("select").value,
          accepted: card.querySelector("select").value==="Essay"?[]:card.querySelector(".key-line textarea").value.split(/\n/).map(v=>v.trim()).filter(Boolean),
          text: card.querySelector("textarea").value.trim(),
          points:+card.querySelector(".q-points").value,
          choices: Array.from(card.querySelectorAll(".choices input:enabled"), (i) =>
            i.value.trim(),
          ),
        }));
    for(const q of questions)if(q.choices.length&&q.accepted.some(v=>!q.choices.some(c=>c.toLowerCase()===v.toLowerCase())))throw Error("Each accepted answer must match a choice.");
    if (JSON.stringify(questions).length > 99000)
      throw Error("Please shorten the questions or choices before publishing.");
    const rubric=f.locked?[]:rubricRows(x.criteria||""),link_id=crypto.randomUUID();
    if(+x.points>1000||rubric.length&&rubric.reduce((n,c)=>n+c.points,0)!==+x.points)throw Error("Check the point total and rubric.");
    if(f.editing?.length){
     const changes={title:x.title,prompt:x.prompt,category:task?"Standard":x.category,competency:x.competency,allow_retry:x.retry==="yes",reminder_hours:+x.reminder_hours,due_at:new Date(x.due_at).toISOString(),publish_at:x.timing==="later"?new Date(x.release).toISOString():null,versions:Object.fromEntries(f.editing.map(a=>[a.id,a.revision]))};
     if(!f.locked)Object.assign(changes,{questions,points:+x.points,shuffle:!!x.shuffle,passage:x.passage,rubric,require_output:x.output==="required"});
     const {error}=await api.rpc("revise_work",{ids:f.editing.map(a=>a.id),changes});if(error)throw error;
     return;
    }
    const rows=[], uploaded=[];
    const targets=[...new Set(new FormData(f).getAll("class_id"))];
    if(!targets.length)throw Error("Select a section.");
    const settings=new Map(targets.map(id=>[id,f.teamSettings(id)]));
    let inserting=false;
    try {
      for(const class_id of targets){
      const attachments=[];
      for (const file of f.querySelector("[type=file]").files) {
        const path = me.id + "/" + crypto.randomUUID();
        if (demo) demoFiles.set(path, file);
        else {
          const { error } = await api.storage
            .from(bucket)
            .upload(path, file, { contentType: file.type });
          if (error) throw error;
        }
        uploaded.push({path}); attachments.push({
          path,
          name: file.name.slice(-200),
          type: file.type,
        });
      }
      rows.push({
        class_id,
        ...settings.get(class_id),
        title: x.title,
        kind: x.kind,
        category: task ? "Standard" : x.category,
        passage:x.passage,rubric,shuffle:!!x.shuffle,link_id,
        prompt: x.prompt,
        competency: x.competency,
        points: +x.points,
        require_output:x.output==="required",allow_retry:x.retry!=="no",reminder_hours:Number(x.reminder_hours||0),
        due_at: new Date(x.due_at).toISOString(),
        publish_at:
          x.timing === "later" ? new Date(x.release).toISOString() : null,
        questions,
        attachments,
      });
      }
      inserting=true;
      if(demo){for(const row of rows)await save("assignments",row)}
      else {
        const {error,status}=await api.from("assignments").insert(rows);
        if(error){if(status>=400&&status<500)await cleanup(uploaded);throw error}
      }
    } catch (err) {
      if(!inserting)await cleanup(uploaded);
      throw err;
    }
  }
  async function cleanup(files) {
    const paths = files
      .map((file) => file.path)
      .filter((path) => path?.startsWith(me.id + "/"));
    if (demo) {
      paths.forEach((path) => demoFiles.delete(path));
      return true;
    }
    try {
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await api.storage
          .from(bucket)
          .remove(paths.slice(i, i + 100));
        if (error) return false;
      }
      return true;
    } catch {
      return false;
    }
  }
  async function download(a, i) {
    const file = a.attachments[i];
    const blob = demo
      ? demoFiles.get(file.path)
      : (await api.storage.from(bucket).download(file.path)).data;
    if (!blob) return toast("File unavailable. Refresh and try again.");
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    if (["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      show(
        "Attached image",
        '<img style="width:100%" alt="" src="' +
          url +
          '"><p>' +
          esc(file.name) +
          "</p>",
      );
      document
        .getElementById("modal")
        .addEventListener("close", () => URL.revokeObjectURL(url), {
          once: true,
        });
    } else {
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }
  }
  function materials(a) {
    return (a.attachments || [])
      .map((file, i) =>
        btn(
          file.name,
          "material",
          a.id + ":" + i,
          "btn attached",
          file.type.startsWith("image/") ? "image" : "file-text",
        ),
      )
      .join("");
  }
  function answers(a, values, edit) {
    const ids=a.questions.map((_,i)=>i),random=a.shuffle&&edit;
    return (random?shuffleArray(ids,"mathside-qorder-v1|"+a.id+"|"+me.id):ids)
      .map((i,pos) => {
        const q=a.questions[i];
        const val = values?.[i] || "";
        const choices = (random?shuffleArray(q.choices,"mathside-option-order-v1|"+a.id+"|"+i+"|"+me.id):q.choices)
          .map((c) =>
            edit
              ? `<label class="choice"><input type="radio" required name="q${i}" value="${esc(c)}" ${val === c ? "checked" : ""}>${esc(c)}</label>`
              : "<li>" + esc(c) + "</li>",
          )
          .join("");
        return `<fieldset class="q-card"><legend>${pos + 1} · ${esc(q.type)}${q.points?" · "+q.points+" pts":""}</legend><p class="prose">${esc(q.text)}</p>${edit ? choices || area("Answer", "q" + i, val, 'required maxlength="' + (q.type === "Essay" ? 10000 : 600) + '"') : values ? '<strong class="prose">' + esc(val) + "</strong>" : "<ol>" + choices + "</ol>"}</fieldset>`;
      })
      .join("");
  }
  function libraryFiles() {
    return data.assignments.flatMap((assignment) =>
      (assignment.attachments || []).map((file, index) => ({
        assignment,
        file,
        index,
      })),
    );
  }
  return {
    compose,
    validate,
    publish,
    cleanup,
    download,
    materials,
    libraryFiles,
    prose,
    answers,
  };
}

