import { accessForm, start, finish, friendly, loadingMessage, updateConfirmation, registrationStep } from "./access.js?v=enchanted-5";
import { home, brand, icon, art } from "./home.js?v=enchanted-5";
import { api, demo, me, data, load, save, provision } from "./data.js";
const $ = (s) => document.querySelector(s),
  page = $("#page"),
  modal = $("#modal"),
  status = $("#status");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const fmt = (x) =>
  new Date(x).toLocaleString("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const teacher = [
  "Overview",
  "Classes",
  "Activities",
  "Performance Tasks",
  "Submissions",
  "Class Record",
  "Competencies",
  "Resource Library",
  "Calendar",
  "Archive",
  "Account",
];
const student = [
  "Home",
  "Tasks",
  "Notebook",
  "Feedback",
  "Academic Progress",
  "Calendar",
  "Account",
];
const symbols = [
  "house",
  "users",
  "files",
  "clipboard-list",
  "inbox",
  "table-2",
  "target",
  "library",
  "calendar-days",
  "archive",
  "circle-user-round",
];
const isTeacher = () => me.role === "teacher";
let section = "",
  dark = localStorage.theme
    ? localStorage.theme === "dark"
    : matchMedia("(prefers-color-scheme:dark)").matches,
  timer;
const glyph = {
  logout: "log-out",
  refresh: "refresh-cw",
  entry: "log-in",
  archive: "archive",
  enroll: "users",
  student: "user-plus",
  password: "key-round",
  theme: "moon",
  draft: "save",
  size: "type",
  class: "plus",
  note: "pencil",
  demo: "arrow-right",
};
const btn = (label, action, value = "", cls = "btn", i = glyph[action] || "") =>
  `<button type="button" data-action="${action}" data-value="${esc(value)}" class="${cls}">${i ? icon(i) : ""}${esc(label)}</button>`;
const submit = (label) =>
  `<button class="btn primary">${icon(/send|submit|publish/i.test(label) ? "send" : "check", 17)}${label}</button>`;
const field = (label, name, type = "text", attrs = "") =>
  `<label>${label}<input required type="${type}" name="${name}" ${attrs}></label>`;
const area = (label, name, value = "", attrs = 'required maxlength="50000"') =>
  `<label>${label}<textarea name="${name}" ${attrs}>${esc(value)}</textarea></label>`;
const select = (label, name, options) =>
  `<label>${label}<select required name="${name}">${options.map((o) => `<option value="${esc(o.id ?? o)}">${esc(o.name ?? o)}</option>`).join("")}</select></label>`;
function toast(msg) {
  clearTimeout(timer);
  status.textContent = msg;
  timer = setTimeout(() => (status.textContent = ""), 5000);
}
function show(title, html) {
  modal.classList.remove("enchanted-access");
  modal.classList.toggle(
    "access-box",
    /id="(login|signup|reset|password)"/.test(html),
  );
  modal.scrollTop = 0;
  modal.innerHTML = `<button aria-label="Close" class="close" data-action="close">${icon("x")}</button><h2 id="modal-title">${esc(title)}</h2>${html}<div role="alert"></div>`;
  if (!modal.open) modal.showModal();
  if (modal.classList.contains("access-box")) {
    modal
      .querySelector("h2")
      .insertAdjacentHTML(
        "beforebegin",
        '<div class="wordmark"><img width="30" height="32" alt="" src="./assets/wordside.svg?v=bookmark-5">Wordside</div>',
      );
    modal.querySelector("input")?.focus({ preventScroll: true });
  }
}
function theme() {
  const night = Boolean(section) && dark;
  page.className =
    (section && me?.role === "student" ? "C" : "A") + (night ? " dark" : "");
  document.body.classList.toggle("night", night);
}
function landing() {
  section = "";
  theme();
  page.innerHTML = home();

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("seen");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.08 },
    );
    page
      .querySelectorAll(".audience,.features button")
      .forEach((el) => observer.observe(el));
  }
  scrollTo(0, 0);
}
let accessMode="", accessSwitching=false;
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
function drawAccess(mode) {
  accessMode=mode;
  const signup=mode==="signup", title=signup?"Create account":"Sign in";
  const form=demo
    ? '<p class="caption">Local demo · Fictional classroom</p>'+btn("Explore as teacher","demo","teacher","btn primary")+btn("Explore as student","demo","student")
    : accessForm(mode);
  modal.classList.add("access-box","enchanted-access");
  modal.innerHTML=`<div class="access-shell" data-mode="${mode}"><button type="button" class="close" data-action="close" aria-label="Close">${icon("x")}</button><section class="access-main"><div class="wordmark"><img width="32" height="32" src="./assets/wordside.svg?v=bookmark-5" alt="">Wordside</div><h2 id="modal-title">${title}</h2><div class="access-tabs" role="group" aria-label="Account access"><button type="button" data-action="entry" aria-pressed="${!signup}">Sign in</button><button type="button" data-action="signup" aria-pressed="${signup}">Create account</button></div>${form}<div role="alert"></div></section><aside class="access-illustration" aria-hidden="true"><img src="./assets/${signup?"auth-signup.webp":"auth-signin.webp"}" alt=""><i>✦</i><i>✧</i><i>✦</i><div class="access-art-caption"><h3>${signup?"Begin a new chapter.":"Return to your story."}</h3></div></aside><div class="enchanted-wipe" aria-hidden="true"></div></div>`;
  modal.scrollTop=0;
  if(!modal.open) modal.showModal();
}
function focusAccess(){modal.querySelector("input, .access-main .btn")?.focus({preventScroll:true});}
async function login(role) {
  if (!api && !demo) return show("Classroom unavailable","Please contact your school administrator for access.");
  const next=role==="signup"?"signup":"login";
  if(accessSwitching)return;
  if(!modal.open||!modal.classList.contains("enchanted-access")){drawAccess(next);focusAccess();return}
  if(next===accessMode)return;
  if(reducedMotion.matches||!Element.prototype.animate){drawAccess(next);focusAccess();return}
  accessSwitching=true;
  const direction=next==="signup"?1:-1, options={duration:500,fill:"both",easing:"cubic-bezier(.55,.08,.32,1)"};
  try {
    let shell=modal.querySelector(".access-shell"), cover=shell.querySelector(".enchanted-wipe");
    shell.querySelector(".access-main").inert=true; shell.querySelector(".close").disabled=true;
    cover.classList.add("running");
    const first=cover.animate([{transform:"translateX("+direction*120+"%) rotate(-6deg)"},{transform:"translateX(0%) rotate(0)"}],options);
    await first.finished;
    if(!modal.open)return;
    drawAccess(next);
    shell=modal.querySelector(".access-shell");cover=shell.querySelector(".enchanted-wipe");
    shell.querySelector(".access-main").inert=true;shell.querySelector(".close").disabled=true;
    cover.classList.add("running");
    const second=cover.animate([{transform:"translateX(0%) rotate(0)"},{transform:"translateX("+(-direction*120)+"%) rotate(6deg)"}],options);
    await second.finished;
    second.cancel();cover.classList.remove("running");
  } catch { if(modal.open)drawAccess(next); }
  finally {accessSwitching=false; if(modal.open&&modal.classList.contains("enchanted-access")){modal.querySelector(".access-main").inert=false;modal.querySelector(".close").disabled=false;focusAccess();}}
}
modal.addEventListener("cancel",e=>{if(accessSwitching)e.preventDefault()});
const classroomLoading=role=>loadingMessage(role==="student"?"studentHome":role==="admin"?"adminHome":"teacherHome");
const cls = (id) => data.classes.find((c) => c.id === id);
const cname = (c) => `English ${c.grade} · ${esc(c.name)}`;
const person = (id) => esc(data.profiles.find((x) => x.id === id)?.name);
const assignment = (id) => data.assignments.find((a) => a.id === id);
const review = (id) => data.reviews.find((r) => r.submission_id === id);
const latest = (id, sid = me.id) =>
  data.submissions
    .filter((s) => s.assignment_id === id && s.student_id === sid)
    .sort((a, b) => b.version - a.version)[0];
const tasks = () =>
  data.assignments
    .filter((x) => !cls(x.class_id)?.archived)
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
const work = () =>
  data.submissions
    .filter((s) => !cls(assignment(s.assignment_id).class_id).archived)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
const key = (id) =>
  "draft:" + me.id + ":" + id + ":" + (latest(id)?.version || 0);
const empty = (text) => `<p class="empty">${text}</p>`;
function row(title, sub, label, action, id, i = "book-open") {
  return `<button class="task" data-action="${action}" data-value="${esc(id)}"><span class="badge">${icon(i)}</span><span><b>${esc(title)}</b><small>${sub}</small></span><strong>${esc(label)}</strong>${icon("chevron-right", 16)}</button>`;
}
function task(a) {
  const s = latest(a.id),
    r = s && review(s.id);
  const state = isTeacher()
    ? data.submissions.filter((x) => x.assignment_id === a.id && !review(x.id))
        .length + " to check"
    : r?.revise
      ? "Revise"
      : r
        ? "Graded"
        : s
          ? "Submitted"
          : localStorage.getItem(key(a.id))
            ? "Draft"
            : Date.parse(a.due_at) < Date.now()
              ? "Overdue"
              : "Open";
  return row(
    a.title,
    esc(a.category) + " · " + fmt(a.due_at),
    state,
    "task",
    a.id,
    a.category === "Writing" ? "feather" : "book-open",
  );
}
function response(s) {
  const a = assignment(s.assignment_id),
    r = review(s.id);
  return row(
    a.title,
    (isTeacher() ? person(s.student_id) + " · " : "") +
      "v" +
      s.version +
      " · " +
      fmt(s.created_at) +
      (Date.parse(s.created_at) > Date.parse(a.due_at) ? " · Late" : ""),
    r
      ? (r.revise ? "Revise · " : "") + r.score + "/" + a.points
      : "Awaiting review",
    "response",
    s.id,
    "file-text",
  );
}
function panel(title, body) {
  const symbol = /feedback|comment/i.test(title)
    ? "message-square"
    : /deadline|calendar/i.test(title)
      ? "calendar-days"
      : /check|evaluation|evaluate/i.test(title)
        ? "clipboard-list"
        : /class|roster/i.test(title)
          ? "users"
          : /submission|task|activit/i.test(title)
            ? "files"
            : /account|invitation/i.test(title)
              ? "circle-user-round"
              : "book-open";
  return `<section><h3><span class="panel-heading">${icon(symbol, 20)}${esc(title)}</span></h3>${body}</section>`;
}
function dashboard() {
  const t = isTeacher(),
    pending = work().filter((s) => !review(s.id)),
    graded = work().filter((s) => review(s.id)),
    active = data.classes.filter((c) => !c.archived);
  const open = tasks().filter(
    (a) => !latest(a.id) || review(latest(a.id).id)?.revise,
  );
  const metrics = t
    ? [
        [pending.length, "Awaiting review"],
        [active.length, "Active classes"],
        [tasks().length, "Assessments"],
      ]
    : [
        [open.length, "Open tasks"],
        [tasks().length - open.length, "Submitted"],
        [graded.length, "Reviews"],
      ];
  return `<div class="greet"><div><div class="date">${new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })} · ${t ? "Teacher workspace" : "My journal"}</div><h1>Hello, ${esc(me.name)}!</h1>${t ? btn(active.length ? "Create assessment" : "Create class", active.length ? "new" : "class", "", "btn primary", "plus") : open.length ? btn("Continue learning", "task", open[0].id, "btn primary", "book-open") : btn("My notebook", "nav", "Notebook", "btn primary", "notebook-pen")}</div>${art(t ? 3 : 2)}</div>
 <section class="summary">${metrics.map(([v, l]) => `<div><strong>${v}</strong><small>${l}</small></div>`).join("")}</section>
 <div class="cols"><div>${t ? panel("Ready to check", pending.map(response).join("") || empty("No submissions waiting for review.")) : panel("My assignments", tasks().map(task).join("") || empty("No assignments yet."))}</div><div>
 ${panel(
   "Upcoming deadlines",
   (t ? tasks() : open)
     .filter((a) => Date.parse(a.due_at) > Date.now())
     .slice(0, 4)
     .map(task)
     .join("") || empty("Nothing due soon."),
 )}
 ${panel(t ? "Recent activity" : "Teacher feedback", (t ? work() : graded).slice(0, 3).map(response).join("") || empty("Nothing to show yet."))}</div></div>`;
}
function roster(c) {
  const students = data.enrollments.filter((e) => e.class_id === c.id);
  const others = data.profiles.filter(
    (x) => x.role === "student" && !students.some((e) => e.student_id === x.id),
  );
  return panel(
    c.name,
    `<p>Grade ${c.grade} · ${esc(c.year)} · ${students.length} enrolled</p>${students.map((e) => `<p>${person(e.student_id)}</p>`).join("")}
 <div class="row">${c.archived ? "" : btn("Create student", "student", c.id) + (others.length ? btn("Enroll existing", "enroll", c.id) : "")}${btn(c.archived ? "Restore" : "Archive", "archive", c.id)}</div>${
   c.archived
     ? data.assignments
         .filter((x) => x.class_id === c.id)
         .map(task)
         .join("")
     : ""
 }`,
  );
}
function content() {
  if (!section || ["Overview", "Home"].includes(section)) return dashboard();
  if (section === "Account")
    return panel(
      me.name,
      `<p>${esc(me.role)} account</p><div class="row">${demo ? "" : btn("Change password", "password")}${btn("Switch theme", "theme") + btn("Sign out", "logout", "", "btn primary")}</div>`,
    );
  if (section === "Administration")
    return panel(
      "Approved teacher invitations",
      `<p>Send an invitation only to an approved teacher’s email.</p><form id="teacher">${field("Full name", "name") + field("Email", "email", "email") + submit("Approve and send invitation")}</form>`,
    );
  if (["Classes", "Archive"].includes(section))
    return (
      (section === "Classes"
        ? btn("Create class", "class", "", "btn primary", "plus")
        : "") +
      (data.classes
        .filter((c) => !!c.archived === (section === "Archive"))
        .map(roster)
        .join("") || empty("No classes here."))
    );
  if (["Activities", "Performance Tasks", "Tasks"].includes(section))
    return (
      (isTeacher()
        ? btn("Create assessment", "new", "", "btn primary", "plus")
        : "") +
      panel(
        section,
        tasks()
          .filter(
            (a) =>
              !isTeacher() ||
              a.kind ===
                (section === "Activities" ? "Activity" : "Performance task"),
          )
          .map(task)
          .join("") || empty("No tasks yet."),
      )
    );
  if (["Submissions", "Feedback"].includes(section))
    return panel(
      section,
      `<input aria-label="Filter by title or name" placeholder="Search by title or name" id="filter">${
        work()
          .filter((s) => isTeacher() || review(s.id))
          .map(response)
          .join("") || empty("No submissions yet.")
      }`,
    );
  if (["Class Record", "Academic Progress"].includes(section))
    return panel(
      section,
      tasks()
        .map(
          (a) =>
            `<h4>${esc(a.title)} · ${cname(cls(a.class_id))}</h4><small>${esc(a.competency)}</small>${data.enrollments
              .filter(
                (e) =>
                  e.class_id === a.class_id &&
                  (isTeacher() || e.student_id === me.id),
              )
              .map((e) => {
                const s = latest(a.id, e.student_id);
                return s
                  ? response(s)
                  : `<p>${person(e.student_id)} · No submission</p>`;
              })
              .join("")}`,
        )
        .join("") || empty("No grades yet."),
    );
  const notes = data.journal.filter((j) => j.section === section);
  return (
    (section === "Calendar"
      ? panel("Deadlines", tasks().map(task).join("") || empty("No deadlines."))
      : "") +
    panel(
      section,
      btn(
        section === "Calendar" ? "Add reminder" : "New entry",
        "note",
        "",
        "btn primary",
        "plus",
      ) +
        notes
          .map((n) =>
            row(
              n.title,
              esc(n.body.slice(0, 110)),
              "Edit",
              "note",
              n.id,
              "notebook-pen",
            ),
          )
          .join(""),
    )
  );
}
function render(next = section) {
  section =
    next ||
    (isTeacher()
      ? "Overview"
      : me.role === "student"
        ? "Home"
        : "Administration");
  theme();
  const t = me.role !== "student",
    tabs =
      me.role === "admin"
        ? ["Administration", "Account"]
        : t
          ? teacher
          : student;
  const nav = tabs
    .map((n, i) =>
      btn(
        n,
        "nav",
        n,
        "navitem " + (section === n ? "active" : ""),
        t
          ? symbols[i]
          : [
              "house",
              "clipboard-list",
              "notebook-pen",
              "message-square",
              "chart-no-axes-column",
              "calendar-days",
              "circle-user-round",
            ][i],
      ),
    )
    .join("");
  page.innerHTML = `<div class="dash ${t ? "teacher" : "student"}">${t ? "<aside>" + brand + nav + "</aside>" : ""}<div class="body"><header class="mast">${t ? btn("Menu", "drawer", "", "plain", "menu") : ""}${brand}${t ? "<strong>" + esc(section) + "</strong>" : "<nav>" + nav + "</nav>"}<div class="user">${demo ? "<small>Local demo</small>" : ""}${btn("Refresh", "refresh", "", "plain") + btn(me.name.slice(0, 1), "nav", "Account", "avatar") + btn("Sign out", "logout", "", "plain")}</div></header><div class="content">${content()}</div></div></div>`;
  scrollTo(0, 0);
}
function create() {
  const classes = data.classes.filter((c) => !c.archived);
  if (!classes.length) return openClass();
  const types = [
    "Reading",
    "Writing",
    "Grammar",
    "Vocabulary",
    "Literature",
    "Standard",
    "Mixed",
    "Speaking",
    "Listening",
  ];
  page.querySelector(".content").innerHTML =
    `<div class="workhead"><h1>Create assessment</h1>${btn("Cancel", "nav", section)}</div><form class="workspace" id="assign">
 <div>${panel("Activity details", field("Title", "title", "text", 'maxlength="180"') + select("Category", "category", types) + area("Passage or reference material", "passage", "", 'maxlength="50000"') + area("Instructions and question", "prompt", "", 'required maxlength="8000"') + "<small>Students submit a written response for manual review.</small>")}</div>
 <div>${panel("Distribution", select("Class", "class_id", classes) + select("Type", "kind", section === "Performance Tasks" ? ["Performance task", "Activity"] : ["Activity", "Performance task"]) + field("Deadline (local time)", "due_at", "datetime-local") + field("Points", "points", "number", 'min="1" max="1000" value="20"') + '<label>Competency<input name="competency" maxlength="250"></label>' + submit("Publish to class"))}</div></form>`;
}
function openClass() {
  show(
    "Create class",
    `<form id="classes">${field("Section", "name") + field("Grade", "grade", "number", 'min="1" max="12"') + field("School year", "year", "text", 'placeholder="2026–27"') + submit("Create class")}</form>`,
  );
}
function studio(a, s) {
  const t = isTeacher(),
    r = s && review(s.id),
    closed = cls(a.class_id).archived;
  const editable =
    !t && !closed && (!s || (r?.revise && latest(a.id)?.id === s.id));
  const answer = localStorage.getItem(key(a.id)) ?? s?.body ?? "";
  const instructions = panel(
    a.title,
    `<small>${esc(a.category)} · ${a.points} points · Due ${fmt(a.due_at)}</small><p class="prose">${esc(a.prompt)}</p>${a.passage ? btn("A−", "size", "-1") + btn("A+", "size", "1") + '<article class="prose">' + esc(a.passage) + "</article>" : ""}`,
  );
  const submitted = s
    ? panel(
        "Response · " + s.version,
        `<b>${person(s.student_id)}</b><small>${fmt(s.created_at)}</small><article class="prose">${esc(s.body)}</article>`,
      )
    : "";
  const feedback = r
    ? panel(
        "Feedback · " + r.score + "/" + a.points,
        `<p class="prose">${esc(r.feedback)}</p>${r.revise ? "Revision requested" : ""}`,
      )
    : "";
  const editor = editable
    ? panel(
        a.category === "Writing" ? "Writing Studio" : "Your answer",
        `<form id="answer" data-id="${a.id}">${area("Response", "body", answer)}<small id="count"></small><div class="row">${btn("Save draft", "draft", a.id)}${submit(s ? "Submit revision" : "Submit")}</div></form>`,
      )
    : "";
  const grading =
    t && s && !r && !closed
      ? panel(
          "Evaluate",
          `<form id="grade" data-id="${s.id}">${field("Score out of " + a.points, "score", "number", `min="0" max="${a.points}"`) + area("Feedback", "feedback", "", 'required maxlength="8000"')}<label><input type="checkbox" name="revise"> Request revision</label>${submit("Publish feedback")}</form>`,
        )
      : "";
  const list =
    t && !s
      ? panel(
          "Submissions",
          data.submissions
            .filter((x) => x.assignment_id === a.id)
            .map(response)
            .join("") || empty("No responses yet."),
        )
      : "";
  $(".content").innerHTML =
    `<div class="workhead">${btn("Back", "nav", section, "plain", "arrow-left")}<h1>${t ? (s ? "Check submission" : "Assessment") : a.category + " Studio"}</h1></div><div class="workspace"><div>${instructions}${submitted}</div><div>${feedback}${grading}${editor}${list}</div></div>`;
  if (editable) count();
  scrollTo(0, 0);
}
function count() {
  const v = $("#answer textarea").value;
  $("#count").textContent = (v.match(/\S+/g) || []).length + " words";
}
function draft() {
  const id = $("#answer").dataset.id;
  localStorage.setItem(key(id), $("#answer textarea").value);
  count();
  $("#count").textContent += " · Saved on this device";
}
function fail(error) {
  const msg = friendly(error);
  if (modal.open) modal.querySelector("[role=alert]").textContent = msg;
  else toast(msg);
}
document.oninput = (e) => {
  if (e.target.matches("#signup [name=password]")) updateConfirmation(e.target.form);
  if (e.target.matches("#answer textarea")) {
    try {
      draft();
    } catch {
      toast("Draft storage unavailable. Keep a copy before leaving.");
    }
  }
  if (e.target.id === "filter")
    document
      .querySelectorAll(".task")
      .forEach(
        (el) =>
          (el.hidden = !el.textContent
            .toLowerCase()
            .includes(e.target.value.toLowerCase())),
      );
};

const password = () =>
  show(
    "Set a password",
    `<form id="password">${field("New password (12 or more characters)", "password", "password", 'autocomplete="new-password" minlength="12"') + submit("Save password")}</form>`,
  );
const reset = () =>
  show(
    "Password recovery",
    `<p>Students with a generated username should contact their school administrator.</p><form id="reset">${field("Staff email", "email", "email") + submit("Send reset link")}</form>`,
  );
async function signOut() {
  if (api) {
    const { error } = await api.auth.signOut({ scope: "local" });
    if (error) throw error;
  }
  modal.close();
  landing();
}
document.onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b || (b.type === "submit" && b.form)) return;
  const { action, value: v, screen } = b.dataset;
  const waiting = ["refresh", "logout", "demo"].includes(action);
  if (waiting) start(action === "demo" ? "login" : action);
  try {
    if (screen != null) {
      if (+screen === 0 && !section) {
        scrollTo({ top: 0 });
        return;
      }
      if (section) {
        modal.close();
        return render("");
      }
      if (+screen >= 3) {
        const info = [
          [
            "Assessments",
            "Publish activities and performance tasks to a class with a deadline, points and a competency.",
          ],
          [
            "Feedback",
            "Read responses, publish a score and ask for revisions.",
          ],
          [
            "Writing Studio",
            "Draft an essay, save your work on this device and send it to your teacher.",
          ],
          [
            "Reading Studio",
            "Read a passage, adjust the type size and support your answer with evidence.",
          ],
        ][screen - 3];
        return show(
          info[0],
          "<p>" + info[1] + "</p>" + btn("Sign in", "entry"),
        );
      }
      return login();
    }
    if (action === "signup") await login("signup");
    if (action === "reg-back") {const f=b.closest("#signup");if(f)registrationStep(f,Math.max(0,Number(f.dataset.step)-1));}
    if (action === "links")
      show(
        "Wordside",
        '<nav class="jump"><a href="#features">Features</a><a href="#teachers">For teachers</a><a href="#students">For students</a></nav>' +
          btn("Create account", "signup", "", "btn primary", "user-plus") +
          btn("Sign in", "entry"),
      );
    if (action === "reveal") {
      const input = b.previousElementSibling;
      const visible = input.type === "password";
      input.type = visible ? "text" : "password";
      b.setAttribute("aria-label", visible ? "Hide password" : "Show password");
      b.innerHTML = icon(visible ? "eye-off" : "eye");
    }
    if (action === "entry") await login();
    if (action === "demo") {
      classroomLoading(v);
      await load(v);
      modal.close();
      render("");
    }
    if (action === "forgot") reset();
    if (action === "password") password();
    if (action === "close") modal.close();
    if (action === "theme") {
      dark = !dark;
      localStorage.theme = dark ? "dark" : "light";
      theme();
    }
    if (action === "logout") await signOut();
    if (action === "nav") {
      modal.close();
      render(v);
    }
    if (action === "drawer")
      show(
        "Navigation",
        '<div class="drawer">' +
          $("aside").innerHTML.replace(
            /<button class="brand".*?<\/button>/,
            "",
          ) +
          "</div>",
      );
    if (action === "refresh") {
      await load(me.role);
      render();
      toast("Up to date");
    }
    if (action === "new") create();
    if (action === "class") openClass();
    if (action === "student")
      show(
        "Create student account",
        demo
          ? "<p>Account creation is disabled in the local demo.</p>"
          : `<form id="student"><input type="hidden" name="class_id" value="${v}">${field("Student name", "name") + submit("Generate credentials")}</form>`,
      );
    if (action === "enroll")
      show(
        "Enroll student",
        `<form id="enrollments"><input type="hidden" name="class_id" value="${v}">${
          select(
            "Student",
            "student_id",
            data.profiles.filter(
              (x) =>
                x.role === "student" &&
                !data.enrollments.some(
                  (e) => e.student_id === x.id && e.class_id === v,
                ),
            ),
          ) + submit("Enroll")
        }</form>`,
      );
    if (
      action === "archive" &&
      confirm(
        cls(v).archived
          ? "Restore this class?"
          : "Archive this class? Work becomes read-only.",
      )
    ) {
      await save("classes", { archived: !cls(v).archived }, v);
      await load(me.role);
      render();
    }
    if (action === "task")
      studio(assignment(v), isTeacher() ? null : latest(v));
    if (action === "response") {
      const s = data.submissions.find((x) => x.id === v);
      studio(assignment(s.assignment_id), s);
    }
    if (action === "draft") {
      draft();
      toast("Saved on this device");
    }
    if (action === "size") {
      const a = $("article");
      a.style.fontSize =
        Math.min(
          32,
          Math.max(14, parseFloat(getComputedStyle(a).fontSize) + Number(v)),
        ) + "px";
    }
    if (action === "note") {
      const n = data.journal.find((j) => j.id === v);
      show(
        section,
        `<form id="journal" data-id="${v}">${field(section === "Calendar" ? "Date and reminder" : "Title", "title", "text", `maxlength="180" value="${esc(n?.title)}"`) + area("Notes", "body", n?.body) + submit("Save entry")}</form>`,
      );
    }
    if (action === "terms")
      show(
        "Terms and Conditions",
        "<p>Use Wordside for authorized classroom work. Keep credentials private and submit only work you have permission to share. This pilot is for fictional data pending school approval.</p>",
      );
    if (action === "privacy")
      show(
        "Privacy Policy",
        "<p>The pilot uses essential session storage and saves drafts on this device. The local demo stores fictional data in this browser. Connected classrooms store profiles, class work and grades in your school’s classroom database. Your teacher can read submitted work. Clear site data on shared devices after saving your work. No advertising or analytics cookies are used.</p>",
      );
    if (action === "contact")
      show(
        "Contact",
        "<p>For access, corrections or deletion requests, contact the teacher or school administrator who provided your Wordside account.</p>",
      );
  } catch (err) {
    fail(err);
  } finally {
    if (waiting) finish();
  }
};
modal.addEventListener("click", (e) => {
  if (e.target.closest(".jump a")) modal.close();
});
document.onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target,
    id = f.dataset.id,
    x = Object.fromEntries(new FormData(f)),
    type = f.id;
  const send = f.querySelector("button:not([type=button])");
  if (send.disabled) return;
  if (modal.open) modal.querySelector('[role="alert"]').textContent = "";
  if (type === "signup") {
    
    if (x.password !== x.confirm) {
      registrationStep(f,0);
      f.elements.namedItem("confirm").focus();
      return fail(Error("Your passwords do not match."));
    }
    const step=Number(f.dataset.step);
    if(step<2){registrationStep(f,step+1);return}
    if(!x.name?.trim())return fail(Error("Enter your full name."));
    if(!x.school?.trim())return fail(Error("Enter your school."));
    if(!x.grade_levels?.trim())return fail(Error("Enter your grade levels."));
    if(!x.terms)return fail(Error("Accept the terms before creating an account."));
  }
  send.disabled = true;
  start(type);
  try {
    if (type === "signup") {
      const { data: result, error } = await api.auth.signUp({
        email: x.username.trim(),
        password: x.password,
        options: {
          emailRedirectTo: new URL(".", location.href).href,
          data: { name: x.name.trim(), request: "teacher", school: x.school.trim(), grade_levels: x.grade_levels.trim(), terms_accepted: true },
        },
      });
      if (error) throw error;
      if (result.session) await api.auth.signOut({ scope: "local" });
      show(
        result.session ? "Teacher registration" : "Check your email",
        "<p>" +
          (result.session
            ? "Your registration is complete."
            : "Follow the verification link if you receive one. If you already have an account, sign in instead.") +
          " Your school administrator must approve classroom access.</p>" +
          btn("Back to sign in", "entry", "", "btn primary"),
      );
      return;
    }
    if (type === "login") {
      const name = x.username.trim();
      const { error } = await api.auth.signInWithPassword({
        email: name.includes("@") ? name : name + "@student.wordside.invalid",
        password: x.password,
      });
      if (error) throw error;
      classroomLoading(name.includes("@")?"teacher":"student");
      try {
        await load();
      } catch (err) {
        await api.auth.signOut({ scope: "local" });
        throw err;
      }
      classroomLoading(me.role);
      modal.close();
      return render("");
    }
    if (type === "reset" || type === "password") {
      const { error } =
        type === "reset"
          ? await api.auth.resetPasswordForEmail(x.email, {
              redirectTo: new URL(".", location.href).href,
            })
          : await api.auth.updateUser({ password: x.password });
      if (error) throw error;
      modal.close();
      return toast(
        type === "reset"
          ? "Check your email for a recovery link."
          : "Password updated",
      );
    }
    if (type === "student" || type === "teacher") {
      if (
        type === "teacher" &&
        !confirm("Send an approved teacher invitation to " + x.email + "?")
      )
        return;
      const result = await provision(type, x);
      show(
        "Account setup",
        type === "student"
          ? `<p>Share privately. This password is shown once. Ask the student to change it in Account.</p><p>Username <code>${esc(result.username)}</code></p><p>Password <code>${esc(result.password)}</code></p>`
          : "<p>Teacher invitation sent.</p>",
      );
      await load(me.role);
      return render();
    }
    let next = section;
    if (type === "assign") {
      x.due_at = new Date(x.due_at).toISOString();
      await save("assignments", x);
      next = x.kind === "Activity" ? "Activities" : "Performance Tasks";
    } else if (type === "answer") {
      if (!confirm("Submit this version to your teacher?")) return;
      await save("submissions", {
        assignment_id: id,
        version: (latest(id)?.version || 0) + 1,
        body: x.body,
      });
      localStorage.removeItem(key(id));
      next = "Tasks";
    } else if (type === "grade") {
      await save("reviews", {
        submission_id: id,
        feedback: x.feedback,
        score: +x.score,
        revise: !!x.revise,
      });
      next = "Submissions";
    } else if (type === "journal")
      await save(type, id ? x : { ...x, section }, id);
    else await save(type, x);
    modal.close();
    await load(me.role);
    render(next);
    toast(type === "answer" ? "Submission received" : "Saved");
  } catch (err) {
    fail(err);
  } finally {
    finish();
    send.disabled = false;
  }
};
start("entry");
document.querySelector("#entry-preload")?.remove();
landing();
if (api) {
  const invited = /type=(invite|recovery)/.test(location.hash);
  api.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") { modal.close(); landing(); }
  });
  api.auth.getSession().then(async ({data,error})=>{
    if(error)throw error;
    if(data.session){
      loadingMessage("restore");
      try {await load()} catch(err){await api.auth.signOut({scope:"local"});throw err}
      classroomLoading(me.role);
      render("");
      if(invited)password();
    }
  }).catch(fail).finally(finish);
} else finish();
