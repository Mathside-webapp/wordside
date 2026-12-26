import { api, data, demo } from "./data.js?v=moon14";
import { icon } from "./home.js?v=curtain-6";
import { zipSync, strToU8 } from "./vendor/fflate.js";
const themes = ["Library", "Window", "Journal", "Lavender", "Quill", "Stories","Autumn","Sky","Royal","Sunrise"];
const names={Library:"Moonlit Library",Window:"Rainy Window",Journal:"Writer’s Cottage",Lavender:"Lavender Garden",Quill:"Observatory",Stories:"Enchanted Forest",Autumn:"Autumn Academy",Sky:"Floating Archives",Royal:"Royal Library",Sunrise:"Sunrise Academy"};
const xml = (v) =>
  String(v)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function spreadsheet(rows, filename) {
  // Inline string cells keep names and teacher-authored titles literal in Excel.
  const ns = "http://schemas.openxmlformats.org/";
  const rel = (type, target) =>
    strToU8(
      `<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${ns}officeDocument/2006/relationships/${type}" Target="${target}"/></Relationships>`,
    );
  const sheet = ns + "spreadsheetml/2006/main";
  const bytes = zipSync({
    "[Content_Types].xml": strToU8(
      `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": rel("officeDocument", "xl/workbook.xml"),
    "xl/workbook.xml": strToU8(
      `<workbook xmlns="${sheet}" xmlns:r="${ns}officeDocument/2006/relationships"><sheets><sheet name="Class Record" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": rel("worksheet", "worksheets/sheet1.xml"),
    "xl/worksheets/sheet1.xml": strToU8(
      `<worksheet xmlns="${sheet}"><cols><col min="1" max="${rows[0].length}" width="25" customWidth="1"/></cols><sheetData>${rows.map((r) => "<row>" + r.map((v) => (typeof v === "number" ? "<c><v>" + v + "</v></c>" : '<c t="inlineStr"><is><t>' + xml(v) + "</t></is></c>")).join("") + "</row>").join("")}</sheetData></worksheet>`,
    ),
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  link.download = filename + ".xlsx";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
export function records({
  esc,
  btn,
  tool,
  person,
  latest,
  review,
  cls,
  show,
  submit,
  field,
  render,
  modal,
  toast,
}) {
  let selected = "",
    kind = "Activity",
    page = 0;
  const cover = (c) => (themes.includes(c.theme) ? c.theme : "Library");
  const members = (id) =>
    data.enrollments
      .filter((e) => e.class_id === id)
      .map((e) => e.student_id)
      .sort((a, b) => person(a).localeCompare(person(b)));
  const covers = (c) =>
    `<fieldset class="themes"><legend>Choose a class cover</legend>${themes.map((t) => `<label><input type="radio" name="theme" value="${t}" ${cover(c) === t ? "checked" : ""}><span class="design ${t}"></span>${names[t]}</label>`).join("")}</fieldset>`;
  function card(c) {
    const students = members(c.id);
    return `<section class="room-card"><button class="room-banner ${cover(c)}" data-action="roster" data-value="${c.id}"><span><small>English · Grade ${c.grade}</small><strong>${esc(c.name)}</strong><small>${esc(c.year)} · ${students.length} ${students.length===1?"learner":"learners"}</small></span></button>
 <button type="button" class="room-more" data-action="roster" data-value="${c.id}" aria-label="Manage ${esc(c.name)}" title="Manage class" aria-haspopup="dialog"><span aria-hidden="true">⋮</span></button></section>`;
  }
  function weightedGrade(c,id){
    const weights=c.weights||[30,50,20], scores=Array.from({length:5},()=>[0,0]);
    const split=c.split_exams;
    const parts=split?[weights[0],weights[1],weights[2]*.3,weights[2]*.3,weights[2]*.4]:weights;
    for(const a of data.assignments){
      if(a.class_id!==c.id||Date.parse(a.publish_at)>Date.now())continue;
      const index=a.exam?(split?1+a.exam:2):Number(a.kind==="Performance task");
      if(!parts[index])continue;
      const s=latest(a.id,id),r=s&&review(s.id);
      if(!r||r.revise)return "Pending";
      scores[index][0]+=r.score;scores[index][1]+=a.points;
    }
    if(parts.some((w,i)=>w&&!scores[i][1]))return "Pending";
    return Number(parts.reduce((sum,w,i)=>w?sum+w*scores[i][0]/scores[i][1]:sum,0).toFixed(2));
  }
  function table() {
    const c = cls(selected),
      items = data.assignments
        .filter(
          (a) =>
            a.class_id === selected &&
            (a.exam ? kind==="Exams" : a.kind === kind) &&
            !(Date.parse(a.publish_at) > Date.now()),
        )
        .sort((a, b) => a.due_at.localeCompare(b.due_at));
    const roster = members(selected);
    for (const s of data.submissions)
      if (
        items.some((a) => a.id === s.assignment_id) &&
        !roster.includes(s.student_id)
      )
        roster.push(s.student_id);
    const max = items.reduce((sum, a) => sum + a.points, 0);
    const rows = roster.map((id) => {
      const entries = items.map((a) => {
        const s = latest(a.id, id),
          r = s && review(s.id);
        return {
          s,
          label: r ? r.score : s ? "To review" : "—",
          revise: r?.revise,
        };
      });
      const total = entries.reduce(
        (v, e) => v + (typeof e.label === "number" ? e.label : 0),
        0,
      );
      return {
        name: data.profiles.find((p) => p.id === id)?.name || "Former learner",
        initial:weightedGrade(c,id),
        entries,
        total,
      };
    });
    const pages = Math.max(1, Math.ceil(rows.length / 15));
    page = Math.max(0, Math.min(page, pages - 1));
    const headings = [
      "Learner",
      ...items.map((a) => a.title + " / " + a.points),
      "Points / " + max,"Initial grade (%)",
    ];
    return {
      exportFile: () =>
        spreadsheet(
          [
            headings,
            ...rows.map((r) => [
              r.name,
              ...r.entries.map((e) => e.label),
              r.total,r.initial,
            ]),
          ],
          c.name + " - " + kind,
        ),
      html: `<div class="record-filters"><label>Choose a class<select id="record-room">${data.classes.map((x) => `<option value="${x.id}" ${x.id === selected ? "selected" : ""}>Grade ${x.grade} · ${esc(x.name)} · ${esc(x.year)}${x.archived ? " (archived)" : ""}</option>`).join("")}</select></label>
 <div class="row">${btn("View roster", "roster", c.id, "btn", "users") + (demo||c.archived?"":btn("Weights","weights",c.id)) + btn("Export Excel", "excel", "", "btn primary", "table-2")}</div></div>
 <p>Initial grade · Written work / Performance / Exams · ${(c.weights||[30,50,20]).join(" / ")}%. Pending until all weighted components are graded.</p>
 <div class="record-tabs">${["Activity", "Performance task","Exams"].map((k, i) => `<button data-action="recordKind" data-value="${k}" aria-pressed="${kind === k}">${icon(i ? "clipboard-list" : "files", 16)}${i===2?"Exams":i ? "Performance Tasks" : "Written Works"}</button>`).join("")}</div>
 ${
   items.length
     ? `<div class="record-scroll" role="region" aria-label="Scores" tabindex="0"><table><thead><tr>${headings.map((t) => '<th scope="col">' + esc(t) + "</th>").join("")}</tr></thead>
 <tbody>${rows
   .slice(15 * page, 15 * page + 15)
   .map(
     (r) =>
       `<tr><th scope="row">${esc(r.name)}</th>${r.entries.map((e) => "<td>" + (e.s ? btn(String(e.label) + (e.revise ? " · Revise" : ""), "response", e.s.id, "plain") : "—") + "</td>").join("")}<td><b>${r.total}</b></td><td>${r.initial}</td></tr>`,
   )
   .join("")}</tbody></table></div>
 <p>${rows.length ? "Select a score or pending response to review it. Totals include graded work only." : "No learners enrolled."}</p>
 ${pages > 1 ? `<div class="row">${tool("Previous page", "turn", "-1", "chevron-left")} Page ${page + 1} of ${pages} ${tool("Next page", "turn", "1", "chevron-right")}</div>` : ""}`
     : '<p class="quiet">No ' +
       (kind === "Activity" ? "written work" : "performance tasks") +
       " for this class yet.</p>"
 }`,
    };
  }
  document.addEventListener("change", (e) => {
    if (e.target.id === "record-room") {
      selected = e.target.value;
      page = 0;
      render();
    }
  });
  function record() {
    if (!data.classes.length)
      return (
        '<div class="chapter-empty"><span class="vignette v5"></span>Create a class to start recording scores.' +
        btn("Create class", "class", "", "btn primary", "plus") +
        "</div>"
      );
    if (!cls(selected))
      selected = (data.classes.find((c) => !c.archived) || data.classes[0]).id;
    return '<section class="record-panel">' + table().html + "</section>";
  }
  function roster(c) {
    const list = members(c.id);
    const hasOthers = data.profiles.some(
      (p) => p.role === "student" && !list.includes(p.id),
    );
    show(
      c.name + " · Roster",
      `<div id="roster" data-room="${c.id}"><p>Grade ${c.grade} · ${esc(c.year)} · ${list.length} ${list.length === 1 ? "learner" : "learners"}</p>
 <div class="row roster-actions">${c.archived
   ? btn("Restore class","archive",c.id,"btn primary","undo-2")
   : btn("Add students","batch",c.id,"btn primary","user-plus")+
     btn("Edit class","editClass",c.id,"btn","pencil")+
     btn("Archive class","archive",c.id,"btn","archive")+
     (hasOthers?btn("Enroll existing","enroll",c.id):"")}
 ${btn("Class record","record",c.id,"btn","table-2") + btn("Export roster","rosterExport",c.id,"plain","file-text")}
 ${c.archived?btn("Delete class","discardClass",c.id,"btn danger","trash-2"):""}</div>
 ${list.length ? '<input type="search" placeholder="Search learners" aria-label="Search learners">' : ""}
 ${list.length && !c.archived ? '<div class="row"><label><input type="checkbox" id="all-members"> Select visible</label>' + btn("Reset selected", "resetSelected", "", "plain", "key-round") + "</div>" : ""}
 ${list.map((id) => `<div class="member-line"><label>${c.archived ? "" : `<input type="checkbox" value="${id}">`}${data.learner_photos?.find(p=>p.id===id)?'<img class="learner-photo" alt="" src="'+esc(data.learner_photos.find(p=>p.id===id).photo)+'">':""}${person(id)}</label>${c.archived ? "" : (demo?"":btn("LRN","lrn",id,"plain")) + tool("Reset password", "resetOne", id, "key-round") + tool("Remove from class", "removeMember", id, "x")}</div>`).join("") || "<p>No learners yet.</p>"}</div>`,
    );
    const root = document.getElementById("roster");
    root.oninput = (e) => {
      if (e.target.type === "search") {
        root
          .querySelectorAll(".member-line")
          .forEach(
            (line) =>
              (line.hidden = !line.textContent
                .toLowerCase()
                .includes(e.target.value.toLowerCase())),
          );
        if (root.querySelector("#all-members"))
          root.querySelector("#all-members").checked = false;
      }
      if (e.target.id === "all-members")
        root
          .querySelectorAll(".member-line:not([hidden]) input")
          .forEach((box) => (box.checked = e.target.checked));
    };
  }
  function confirmMembers(action, id) {
    const root = document.getElementById("roster");
    const ids =
      action === "resetSelected"
        ? Array.from(
            root.querySelectorAll(".member-line:not([hidden]) input:checked"),
            (x) => x.value,
          )
        : [id];
    const remove = action === "removeMember";
    if (!ids.length || ids.length > 20) {
      modal.querySelector("[role=alert]").textContent =
        "Select 1 to 20 learners.";
      return;
    }
    show(
      remove ? "Remove learner?" : "Reset passwords?",
      `<p>${ids.map(person).join(", ")}</p><p>${remove ? "The account and submitted work will be kept." : "The current passwords will stop working. Share each new password privately."}</p>
 <form id="members" data-room="${root.dataset.room}" data-op="${remove ? "remove-student" : "reset-student-passwords"}" data-ids="${ids.join(",")}">${!remove&&ids.length>1?'<label><input type="checkbox" name="shared"> Use one shared password for everyone selected</label><small>Individual passwords are safer. Ask learners to change a shared password immediately.</small>':""}<div class="dialog-actions">${btn("Cancel", "roster", root.dataset.room) + submit(remove ? "Remove learner" : "Reset passwords")}</div></form>`,
    );
  }
  async function manage(f) {
    if (demo) throw Error("Student accounts are unavailable in the demo.");
    const op = f.dataset.op,
      ids = f.dataset.ids?.split(",");
    const body = { class_id: f.dataset.room, confirm: true };
    if (op === "create-students") {
      body.students = f.elements.names.value
        .split(/\n/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ name }));
      if (
        !body.students.length ||
        body.students.length > 20 ||
        body.students.some((s) => s.name.length > 100)
      )
        throw Error("Enter 1 to 20 student names, up to 100 characters each.");
    } else if (op === "remove-student") body.student_id = ids[0];
    else {body.student_ids=ids;body.shared=!!f.elements.shared?.checked;}
    const { data: result, error } = await api.functions.invoke(op, { body });
    if (error) throw error;
    if (result.results) {
      show(
        "Student accounts",
        `<p>Share each sign-in privately. Passwords are shown once. ${result.processed < result.requested ? "Processed " + result.processed + " of " + result.requested + ". Check the roster before retrying." : ""}</p>${result.results.map((r) => `<div class="account-result"><b>${op === "create-students" ? esc(body.students[r.index].name) : person(ids[r.index])}</b> ${r.ok ? `<code>${esc(r.username || "")}</code> <code>${esc(r.password || r.temporary_password)}</code>` : "Could not complete this request. Check the roster."}</div>`).join("")}`,
      );
      modal.addEventListener(
        "close",
        () => {
          if (!modal.open)
            modal
              .querySelectorAll(".account-result")
              .forEach((item) => item.remove());
        },
        { once: true },
      );
    } else if (result.ok) {
      modal.close();
      toast("Learner removed");
    } else throw Error();
  }
  function act(action, v) {
    const c = cls(v);
    switch (action) {
      case "roster":
        roster(c);
        break;
      case "batch":
        show(
          "Add students",
          `<form id="members" data-op="create-students" data-room="${v}"><label>One name per line · up to 20 students<textarea name="names" required autofocus></textarea></label>${submit("Generate accounts")}</form>`,
        );
        break;
      case "removeMember":
      case "resetSelected":
      case "resetOne":
        confirmMembers(action, v);
        break;
      case "rosterExport":
        spreadsheet(
          [
            ["Student", "Class", "Grade", "School year"],
            ...members(v).map((id) => [
              data.profiles.find((p) => p.id === id)?.name || "",
              c.name,
              c.grade,
              c.year,
            ]),
          ],
          c.name + " roster",
        );
        break;
      case "record":
        modal.close();
        selected = v;
        page = 0;
        render("Class Record", true);
        break;
      case "recordKind":
        kind = v;
        page = 0;
        render();
        break;
      case "turn":
        page += Number(v);
        render();
        break;
      case "excel":
        table().exportFile();
        break;
      case "editClass":
        show(
          "Edit class",
          `<form id="classes" data-id="${c.id}">${field("Section", "name", "text", 'maxlength="100" value="' + esc(c.name) + '"') + field("Grade", "grade", "number", 'min="1" max="12" value="' + c.grade + '"') + field("School year", "year", "text", 'minlength="4" maxlength="20" value="' + esc(c.year) + '"') + covers(c) + submit("Save changes")}</form>`,
        );
        break;
      default:
        return false;
    }
    return true;
  }
  return { card, covers, record, act, manage };
}

