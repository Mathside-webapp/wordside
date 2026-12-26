import { planner } from "./teams.js?v=20";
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
  function compose(kind, room) {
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
      kind ? "Create " + kind.toLowerCase() : "Create classwork",
      `<form id="assign" class="workspace">
 <div>${part(1, "Details")}
 ${kind ? `<input type="hidden" name="kind" value="${kind}">` : select("Type", "kind", ["Activity", "Performance task"])}
 ${field("Title", "title", "text", 'autofocus maxlength="180"')}
 <div data-activity>${select("Category", "category", categories)}</div>
 ${area("Instructions", "prompt", "", 'maxlength="8000" required')}
 <div data-activity class="passage-area">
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
 <fieldset id="group-mode"></fieldset>
 ${part(3, "Publishing")}
 <label>Student attachments<select name="output"><option value="optional">Optional</option><option value="required">Require at least one file</option></select></label>
 <label>Another attempt<select name="retry"><option value="yes">With teacher approval</option><option value="no">Single attempt</option></select></label>
 <label>Post to students<select name="timing"><option value="now">Immediately</option><option value="later">Schedule for later</option></select></label>
 <label hidden>Publish at (local time)<input name="release" type="datetime-local" disabled></label>
 <label>Deadline reminder<select name="reminder_hours"><option value="0">Off</option><option value="24">24 hours before</option><option value="48">48 hours before</option><option value="72">72 hours before</option></select></label>
 ${field("Deadline (local time)", "due_at", "datetime-local")}
 <small>${esc(Intl.DateTimeFormat().resolvedOptions().timeZone)}</small></div>
 <div class="questions" data-activity>${part(4, "Questions")}<div class="question-list"></div>
 ${btn("Add question", "addQuestion", "", "btn", "plus")}<small> Without questions, students can submit text or a file.</small></div>
 <div class="dialog-actions">${btn("Cancel", "close") + submit("Publish to sections")}</div></form>`,
    );
    const f = document.getElementById("assign"),
      el = f.elements,
      get = (q) => f.querySelector(q);
    const files = get("[type=file]"),
      editor = get("#passage"),
      preview = get("article");
    sectionPicker(get(".section-picker"),classes,"wordside:"+me.id+":new:"+kind,esc,null,room||(classes.length===1?classes[0].id:null));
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
    function renumber() {
      f.querySelectorAll(".q-card").forEach(
        (card, i) =>
          (card.querySelector("legend").textContent = "Question " + (i + 1)),
      );
    }
    f.onchange = (e) => {
      const t = e.target;
      if (t === el.kind) updateKind();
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
    f.oninput = () => {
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
     <label>Question<textarea required maxlength="2000" placeholder="What would you like students to answer?"></textarea></label>
     <label class="key-line">Accepted answers (optional)<textarea maxlength="2000" placeholder="One per line. Use the exact choice text."></textarea><small>Case and surrounding spaces are ignored. Key every question for automatic scoring with equal points.</small></label>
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
  }
  function validate(f) {
    const el = f.elements;
    if (el.timing.value === "later") {
      const pub = Date.parse(el.release.value);
      if (pub <= Date.now())
        el.release.setCustomValidity("Choose a future time.");
      if (pub >= Date.parse(el.due_at.value))
        el.due_at.setCustomValidity("Choose a deadline after publication.");
    }
    if (el.kind.value === "Activity")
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
    const questions = task
      ? []
      : Array.from(f.querySelectorAll(".q-card"), (card) => ({
          type: card.querySelector("select").value,
          accepted: card.querySelector("select").value==="Essay"?[]:card.querySelector(".key-line textarea").value.split(/\n/).map(v=>v.trim()).filter(Boolean),
          text: card.querySelector("textarea").value.trim(),
          choices: Array.from(card.querySelectorAll("input:enabled"), (i) =>
            i.value.trim(),
          ),
        }));
    for(const q of questions)if(q.choices.length&&q.accepted.some(v=>!q.choices.some(c=>c.toLowerCase()===v.toLowerCase())))throw Error("Each accepted answer must match a choice.");
    if (JSON.stringify(questions).length > 99000)
      throw Error("Please shorten the questions or choices before publishing.");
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
        passage: task ? "" : x.passage,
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
    return a.questions
      .map((q, i) => {
        const val = values?.[i] || "";
        const choices = q.choices
          .map((c) =>
            edit
              ? `<label class="choice"><input type="radio" required name="q${i}" value="${esc(c)}" ${val === c ? "checked" : ""}>${esc(c)}</label>`
              : "<li>" + esc(c) + "</li>",
          )
          .join("");
        return `<fieldset class="q-card"><legend>${i + 1} · ${esc(q.type)}</legend><p class="prose">${esc(q.text)}</p>${edit ? choices || area("Answer", "q" + i, val, 'required maxlength="' + (q.type === "Essay" ? 10000 : 600) + '"') : values ? '<strong class="prose">' + esc(val) + "</strong>" : "<ol>" + choices + "</ol>"}</fieldset>`;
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

