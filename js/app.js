import { illustration } from "./features.js?v=enchanted-4";
import { playCurtain } from "./curtain.js?v=curtain-6";
import {
  accessForm,
  start,
  finish,
  friendly,
  loadingMessage,
  updateConfirmation,
  registrationStep,
} from "./access.js?v=library-8";
import { home, brand, icon, art } from "./home.js?v=curtain-6";
import {
  api,
  demo,
  me,
  data,
  load,
  save,
  deleteEntry,
  deleteClassroomRecord,
  provision,
} from "./data.js?v=profile-9";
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
let accessMode = "",
  accessSwitching = false;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function drawAccess(mode, retainedCurtain = null) {
  accessMode = mode;
  const signup = mode === "signup",
    title = signup ? "Create account" : "Sign in";
  const form = demo
    ? '<p class="caption">Local demo · Fictional classroom</p>' +
      btn("Explore as teacher", "demo", "teacher", "btn primary") +
      btn("Explore as student", "demo", "student")
    : accessForm(mode);
  modal.classList.add("access-box", "enchanted-access");
  modal.innerHTML = `<div class="access-shell" data-mode="${mode}"><button type="button" class="close" data-action="close" aria-label="Close">${icon("x")}</button><section class="access-main"><div class="wordmark"><img width="32" height="32" src="./assets/wordside.svg?v=bookmark-5" alt="">Wordside</div><h2 id="modal-title">${title}</h2><div class="access-tabs" role="group" aria-label="Account access"><button type="button" data-action="entry" aria-pressed="${!signup}">Sign in</button><button type="button" data-action="signup" aria-pressed="${signup}">Create account</button></div>${form}<div role="alert"></div></section><aside class="access-illustration" aria-hidden="true"><img src="./assets/${signup ? "auth-signup.webp" : "auth-signin.webp"}" alt=""><i>✦</i><i>✧</i><i>✦</i><div class="access-art-caption"><h3>${signup ? "Begin a new chapter." : "Return to your story."}</h3></div></aside><canvas class="enchanted-wipe" aria-hidden="true"></canvas></div>`;
  if (retainedCurtain)
    modal.querySelector(".enchanted-wipe").replaceWith(retainedCurtain);
  modal.scrollTop = 0;
  if (!modal.open) modal.showModal();
}
function focusAccess() {
  modal
    .querySelector("input, .access-main .btn")
    ?.focus({ preventScroll: true });
}
async function login(role) {
  if (!api && !demo)
    return show(
      "Classroom unavailable",
      "Please contact Wordside support for access.",
    );
  const next = role === "signup" ? "signup" : "login";
  if (accessSwitching) return;
  if (!modal.open || !modal.classList.contains("enchanted-access")) {
    drawAccess(next);
    focusAccess();
    return;
  }
  if (next === accessMode) return;
  if (reducedMotion.matches || !window.requestAnimationFrame) {
    drawAccess(next);
    focusAccess();
    return;
  }
  accessSwitching = true;
  const direction = next === "signup" ? 1 : -1;
  const active = () =>
    modal.open && modal.classList.contains("enchanted-access");
  const lock = () => {
    modal.querySelector(".access-main").inert = true;
    modal.querySelector(".close").disabled = true;
  };
  try {
    const canvas = modal.querySelector(".enchanted-wipe");
    lock();
    const switched = await playCurtain({
      canvas,
      direction,
      active,
      midpoint: () => {
        drawAccess(next, canvas);
        lock();
      },
    });
    if (!switched && active()) drawAccess(next);
  } catch {
    if (active()) drawAccess(next);
  } finally {
    accessSwitching = false;
    if (active()) {
      modal.querySelector(".access-main").inert = false;
      modal.querySelector(".close").disabled = false;
      focusAccess();
    }
  }
}
modal.addEventListener("cancel", (e) => {
  if (accessSwitching) e.preventDefault();
});
const classroomLoading = (role) =>
  loadingMessage(
    role === "student"
      ? "studentHome"
      : role === "admin"
        ? "adminHome"
        : "teacherHome",
  );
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
function tool(label, action, value, symbol) {
  return `<button type="button" class="tool" aria-label="${esc(label)}" title="${esc(label)}" data-action="${action}" data-value="${esc(value)}">${icon(symbol, 20)}</button>`;
}
function overview(pending, active) {
  const metrics = [
    [active.length, "Active classes", "Classes", 0],
    [tasks().length, "Assessments", "Assessments", 1],
    [pending.length, "Awaiting review", "Submissions", 2],
  ];
  const date = new Date().toLocaleDateString("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const shelf = (title, symbol, destination, rows, message) =>
    `<section><h3><span class="panel-heading">${icon(symbol)}${title}</span>${tool("Open " + destination, "nav", destination, "arrow-right")}</h3>
    ${rows || `<div class="quiet">${icon(symbol, 30)}<span>${message}</span></div>`}</section>`;
  return `<div class="welcome">
    <div class="today">${icon("calendar-days", 17)}${date}</div>
    <h1>Hello, ${esc(me.name)}!</h1>
    <div class="row">${btn("Create class", "class", "", "btn", "plus")}
    ${btn("Create assessment", "new", "", "btn", "notebook-pen")}</div>
    </div>
    <div class="counts">${metrics
      .map(
        ([count, label, to, i]) =>
          `<button data-action="nav" data-value="${to}">${illustration(i)}<span><strong>${count}</strong>${label}</span>${icon("chevron-right", 17)}</button>`,
      )
      .join("")}</div>
    <div class="shelves">
    ${shelf("Ready to check", "inbox", "Submissions", pending.slice(0, 4).map(response).join(""), "No submissions waiting for review.")}
    ${shelf(
      "Upcoming deadlines",
      "calendar-days",
      "Calendar",
      tasks()
        .filter((a) => Date.parse(a.due_at) > Date.now())
        .slice(0, 4)
        .map(task)
        .join(""),
      "No upcoming deadlines.",
    )}
    ${shelf("Recent activity", "history", "Submissions", work().slice(0, 3).map(response).join(""), "New submissions will appear here.")}
    </div>`;
}
function dashboard() {
  const t = isTeacher(),
    pending = work().filter((s) => !review(s.id)),
    graded = work().filter((s) => review(s.id)),
    active = data.classes.filter((c) => !c.archived);
  const open = tasks().filter(
    (a) => !latest(a.id) || review(latest(a.id).id)?.revise,
  );
  if (t) return overview(pending, active);
  const metrics = [
    [open.length, "Open tasks"],
    [tasks().length - open.length, "Submitted"],
    [graded.length, "Reviews"],
  ];
  return `<div class="greet"><div><div class="date">${new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })} · My journal</div><h1>Hello, ${esc(me.name)}!</h1>${open.length ? btn("Continue learning", "task", open[0].id, "btn primary", "book-open") : btn("My notebook", "nav", "Notebook", "btn primary", "notebook-pen")}</div>${art(2)}</div>
  <section class="summary">${metrics.map(([v, l]) => `<div><strong>${v}</strong><small>${l}</small></div>`).join("")}</section>
  <div class="cols"><div>${panel("My assignments", tasks().map(task).join("") || empty("No assignments yet."))}</div><div>
  ${panel(
    "Upcoming deadlines",
    open
      .filter((a) => Date.parse(a.due_at) > Date.now())
      .slice(0, 4)
      .map(task)
      .join("") || empty("Nothing due soon."),
  )}
  ${panel("Teacher feedback", graded.slice(0, 3).map(response).join("") || empty("Nothing to show yet."))}</div></div>`;
}
function roster(c) {
  const students = data.enrollments.filter((e) => e.class_id === c.id);
  const others = data.profiles.filter(
    (x) => x.role === "student" && !students.some((e) => e.student_id === x.id),
  );
  return panel(
    c.name,
    `<p>Grade ${c.grade} · ${esc(c.year)} · ${students.length} enrolled</p>${students.map((e) => `<p>${person(e.student_id)}</p>`).join("")}
 <div class="row">${c.archived ? "" : tool("Create student", "student", c.id, "user-plus") + (others.length ? tool("Enroll existing", "enroll", c.id, "users") : "")}${tool(c.archived ? "Restore" : "Archive", "archive", c.id, c.archived ? "undo-2" : "archive")}${c.archived ? tool("Delete class", "discardClass", c.id, "trash-2") : ""}</div>${
   c.archived
     ? data.assignments
         .filter((x) => x.class_id === c.id)
         .map(task)
         .join("")
     : ""
 }`,
  );
}
const teacherPages = {
  Classes: [
    "Your classrooms",
    "Keep each group, its learners, and its work together.",
    "school",
  ],
  Activities: [
    "Activities",
    "Short practice for reading, writing, and language skills.",
    "feather",
  ],
  "Performance Tasks": [
    "Performance tasks",
    "Plan meaningful work and follow every response.",
    "clipboard-list",
  ],
  Assessments: [
    "All assessments",
    "Browse every activity and performance task you have published.",
    "book-open",
  ],
  Submissions: [
    "Student submissions",
    "Review new writing and revisit your feedback.",
    "inbox",
  ],
  "Class Record": [
    "Class record",
    "Follow each learner’s work across your assessments.",
    "table-2",
  ],
  Competencies: [
    "Competencies",
    "Collect your teaching notes and learning targets.",
    "target",
  ],
  "Resource Library": [
    "Resource library",
    "Keep passages and teaching ideas within reach.",
    "library",
  ],
  Calendar: [
    "Calendar",
    "See upcoming deadlines and your reminders in one place.",
    "calendar-days",
  ],
  Archive: [
    "Archived classes",
    "Find past classrooms and restore them when needed.",
    "archive",
  ],
  Account: [
    "Your account",
    "Manage your teacher profile and sign-in settings.",
    "circle-user-round",
  ],
};
function teacherHeading(name, count = "") {
  const [title, description, symbol] = teacherPages[name] || [
    name,
    "Your Wordside classroom.",
    "book-open",
  ];
  return `<div class="chapter-head"><div class="chapter-symbol">${icon(symbol, 27)}</div><div><span class="chapter-eyebrow">Wordside · teacher workspace</span><h1>${title}</h1><p>${description}</p></div>${count ? `<span class="chapter-count">${count}</span>` : ""}</div>`;
}
function teacherEmpty(symbol, title, description, action = "") {
  return `<div class="chapter-empty">${icon(symbol, 29)}<strong>${title}</strong><p>${description}</p>${action}</div>`;
}
function profileIdentity() {
  const initials = me.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  return `<div class="member-id"><span class="account-initial" aria-hidden="true">${esc(initials)}</span>
    <div><strong>${esc(me.name)}</strong><small>${esc(me.email || "Teacher")}</small></div></div>`;
}
function teacherProfile() {
  const details = [
    ["school", "School", me.school],
    ["graduation-cap", "Grade levels", me.grade_levels],
    ["book-open", "Subject", "English"],
    [
      "calendar-days",
      "Member since",
      me.created_at &&
        new Date(me.created_at).toLocaleDateString("en", {
          month: "long",
          year: "numeric",
        }),
    ],
  ];
  return (
    teacherHeading("Account") +
    `<div class="chapter-grid profile-grid">
    <section class="chapter-card">${profileIdentity()}
    <dl>${details.map(([symbol, label, value]) => `<div><dt>${icon(symbol, 18)}${label}</dt><dd>${esc(value || "Not provided")}</dd></div>`).join("")}</dl></section>
    <section class="chapter-card"><h2>Preferences &amp; security</h2>
      ${btn("Switch theme", "theme", "", "member-action", "moon")}
      ${demo ? "" : btn("Change password", "password", "", "member-action", "key-round")}
      ${btn("Sign out", "logout", "", "member-action", "log-out")}</section></div>`
  );
}
function teacherContent() {
  if (section === "Overview") return dashboard();
  if (section === "Account") return teacherProfile();
  if (section === "Classes" || section === "Archive") {
    const classes = data.classes.filter(
      (c) => !!c.archived === (section === "Archive"),
    );
    return (
      teacherHeading(
        section,
        `${classes.length} ${classes.length === 1 ? "class" : "classes"}`,
      ) +
      (section === "Classes"
        ? `<div class="chapter-toolbar">${btn("Create class", "class", "", "btn primary", "plus")}</div>`
        : "") +
      (classes.length
        ? `<div class="chapter-grid class-grid">${classes.map(roster).join("")}</div>`
        : teacherEmpty(
            "school",
            section === "Archive"
              ? "The archive is clear"
              : "Your first class starts here",
            section === "Archive"
              ? "Classes you archive will appear here."
              : "Create a class to organize learners and publish assessments.",
            "",
          ))
    );
  }
  if (["Activities", "Performance Tasks", "Assessments"].includes(section)) {
    const items = tasks().filter(
      (a) =>
        section === "Assessments" ||
        a.kind === (section === "Activities" ? "Activity" : "Performance task"),
    );
    const action =
      section === "Performance Tasks"
        ? "Create performance task"
        : section === "Activities"
          ? "Create activity"
          : "Create assessment";
    return (
      teacherHeading(
        section,
        `${items.length} ${items.length === 1 ? "published" : "published"}`,
      ) +
      `<div class="chapter-toolbar">${btn(action, "new", "", "btn primary", "plus")}</div>` +
      (items.length
        ? `<div class="chapter-grid task-grid">${items.map((a) => `<section class="chapter-card assessment-card"><div class="assessment-top">${icon(a.category === "Writing" ? "feather" : "book-open", 24)}<span>${esc(a.kind)}</span></div><h2><button type="button" data-action="task" data-value="${esc(a.id)}" class="assessment-link">${esc(a.title)}</button></h2><p>${esc(a.category)} · ${cname(cls(a.class_id))}</p><div class="assessment-foot"><span>${icon("calendar-days", 16)} ${fmt(a.due_at)}</span>${tool("Open assessment", "task", a.id, "arrow-right")}</div></section>`).join("")}</div>`
        : teacherEmpty(
            "book-open",
            "A blank page, ready for you",
            "Publish an activity or performance task for your class.",
            "",
          ))
    );
  }
  if (section === "Submissions") {
    const submissions = work();
    const waiting = submissions.filter((s) => !review(s.id));
    return (
      teacherHeading(section, `${waiting.length} to review`) +
      `<div class="chapter-summary">${icon("inbox", 22)} <strong>${waiting.length}</strong> awaiting feedback <span>·</span> ${submissions.length} total</div>` +
      (submissions.length
        ? `<section class="chapter-card"><h2>All responses</h2><label class="chapter-search">${icon("search", 18)}<input aria-label="Filter by title or name" placeholder="Find a learner or task" id="filter"></label>${submissions.map(response).join("")}</section>`
        : teacherEmpty(
            "inbox",
            "Nothing to review yet",
            "Student submissions will appear here after an assessment is published.",
          ))
    );
  }
  if (section === "Class Record") {
    const items = tasks();
    return (
      teacherHeading(section, `${items.length} assessments`) +
      (items.length
        ? `<div class="chapter-records">${items
            .map(
              (a) =>
                `<section class="chapter-card"><div class="record-heading"><span class="chapter-symbol small">${icon("book-open", 19)}</span><div><h2>${esc(a.title)}</h2><p>${cname(cls(a.class_id))}${a.competency ? ` · ${esc(a.competency)}` : ""}</p></div></div>${
                  data.enrollments
                    .filter((e) => e.class_id === a.class_id)
                    .map((e) => {
                      const s = latest(a.id, e.student_id);
                      return s
                        ? response(s)
                        : `<p class="record-pending">${icon("clock", 16)} ${person(e.student_id)} · No submission yet</p>`;
                    })
                    .join("") ||
                  `<p class="record-pending">No learners enrolled yet.</p>`
                }</section>`,
            )
            .join("")}</div>`
        : teacherEmpty(
            "table-2",
            "Your record is waiting",
            "Published assessments and learner progress will appear here.",
          ))
    );
  }
  const notes = data.journal.filter((j) => j.section === section);
  const add = btn(
    section === "Calendar" ? "Add reminder" : "New entry",
    "note",
    "",
    "btn primary",
    "plus",
  );
  const deadlines =
    section === "Calendar"
      ? tasks().filter((a) => Date.parse(a.due_at) > Date.now())
      : [];
  return (
    teacherHeading(
      section,
      `${notes.length} ${notes.length === 1 ? "entry" : "entries"}`,
    ) +
    `<div class="chapter-toolbar">${add}</div>` +
    (section === "Calendar"
      ? `<section class="chapter-card deadline-card"><h2>${icon("calendar-days", 20)} Upcoming deadlines</h2>${deadlines.length ? deadlines.map(task).join("") : teacherEmpty("calendar-days", "No deadlines coming up", "Published assessments with future deadlines will appear here.")}</section>`
      : "") +
    (notes.length
      ? `<div class="chapter-grid note-grid">${notes.map((n) => `<button class="chapter-card note-card" data-action="note" data-value="${esc(n.id)}"><span class="chapter-symbol small">${icon(section === "Calendar" ? "calendar-days" : section === "Competencies" ? "target" : "book-open", 20)}</span><h2>${esc(n.title)}</h2><p>${esc(n.body.slice(0, 160))}</p><span class="note-open">Open entry ${icon("arrow-right", 16)}</span></button>`).join("")}</div>`
      : teacherEmpty(
          section === "Calendar" ? "calendar-days" : "book-open",
          section === "Calendar"
            ? "Make room for a reminder"
            : "Start your collection",
          section === "Calendar"
            ? "Add a personal reminder to keep your plans together."
            : "Add notes and ideas to build your teaching collection.",
        ))
  );
}
function content() {
  if (isTeacher()) return teacherContent();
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
  if (
    ["Activities", "Performance Tasks", "Assessments", "Tasks"].includes(
      section,
    )
  )
    return (
      (isTeacher()
        ? btn(
            section === "Performance Tasks"
              ? "Create performance task"
              : section === "Assessments"
                ? "Create assessment"
                : "Create activity",
            "new",
            "",
            "btn primary",
            "plus",
          )
        : "") +
      panel(
        section,
        tasks()
          .filter(
            (a) =>
              !isTeacher() ||
              section === "Assessments" ||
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
// Teacher data is cached. Paint the placeholder before building long lists.
function panelSkeleton(name) {
  const row = '<div class="ghost-row"><i></i><span><i></i><i></i></span></div>';
  const list =
    '<div class="ghost-list"><i></i>' +
    row.repeat(name === "Account" ? 1 : 3) +
    "</div>";
  const overview =
    '<i class="ghost-banner"></i><div class="ghost-counts">' +
    row.repeat(3) +
    '</div><div class="ghost-columns">' +
    list.repeat(2) +
    "</div>";
  return `<div class="panel-ghost" aria-hidden="true">${name === "Overview" ? overview : list}</div>`;
}

async function revealPanel(container) {
  const ghost = container.firstElementChild;
  // A newer navigation replaces the entire container and cancels its animation.
  const motion = ghost.getAnimations().map((animation) => animation.finished);
  await Promise.allSettled(motion);
  if (!container.isConnected || ghost !== container.firstElementChild) return;
  try {
    container.innerHTML = content();
  } catch (error) {
    container.innerHTML = empty(
      "This panel could not load. Try refreshing your classroom.",
    );
    fail(error);
  } finally {
    container.removeAttribute("aria-busy");
  }
}

function render(next = section, navigating = false) {
  const shimmer =
    navigating &&
    isTeacher() &&
    !reducedMotion.matches &&
    (next !== section || Boolean($(".library .workhead")));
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
  if (isTeacher()) {
    page.innerHTML = `<div class="dash teacher library"><aside>${brand}
    <div class="nav-group">Workspace</div>${nav}</aside>
    <div class="body"><header class="mast">${tool("Menu", "drawer", "", "menu")}<strong>${esc(section)}</strong>
    <div class="user">${demo ? "<small>Local demo</small>" : ""}
    ${tool("Refresh", "refresh", "", "refresh-cw")}${tool("Sign out", "logout", "", "log-out")}
    <button class="profile" data-action="profile" aria-haspopup="dialog" aria-label="Open account"><span class="avatar">${esc(me.name.slice(0, 1))}</span><span>${esc(me.name)}<small>Teacher</small></span></button>
    </div></header><div class="content" ${shimmer ? 'aria-busy="true"' : ""}>${shimmer ? panelSkeleton(section) : content()}</div></div></div>`;
    if (shimmer) revealPanel($(".library .content"));
    scrollTo(0, 0);
    return;
  }
  page.innerHTML = `<div class="dash ${t ? "teacher" : "student"}">${t ? "<aside>" + brand + nav + "</aside>" : ""}<div class="body"><header class="mast">${t ? btn("Menu", "drawer", "", "plain", "menu") : ""}${brand}${t ? "<strong>" + esc(section) + "</strong>" : "<nav>" + nav + "</nav>"}<div class="user">${demo ? "<small>Local demo</small>" : ""}${btn("Refresh", "refresh", "", "plain") + btn(me.name.slice(0, 1), "nav", "Account", "avatar") + btn("Sign out", "logout", "", "plain")}</div></header><div class="content">${content()}</div></div></div>`;
  scrollTo(0, 0);
}
function create() {
  const classes = data.classes.filter((c) => !c.archived);
  if (!classes.length) return openClass(true);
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
  const performance = section === "Performance Tasks";
  const fixedKind = performance
    ? "Performance task"
    : section === "Activities"
      ? "Activity"
      : null;
  const title = performance
    ? "Create performance task"
    : section === "Activities"
      ? "Create activity"
      : "Create assessment";
  show(
    title,
    `<form id="assign" class="workspace">
    <div><h3 class="form-part"><span>1</span> Instructions</h3>${
      field("Title", "title", "text", 'autofocus maxlength="180"') +
      select("Category", "category", types) +
      area(
        "Passage or reference (optional)",
        "passage",
        "",
        'maxlength="50000"',
      ) +
      area(
        "Instructions and question",
        "prompt",
        "",
        'required maxlength="8000"',
      )
    }</div>
    <div><h3 class="form-part"><span>2</span> Class and deadline</h3>${
      select(
        "Class",
        "class_id",
        classes.map((c) => ({
          id: c.id,
          name: "Grade " + c.grade + " · " + c.name + " · " + c.year,
        })),
      ) +
      (fixedKind
        ? `<input type="hidden" name="kind" value="${fixedKind}">`
        : select("Type", "kind", ["Activity", "Performance task"])) +
      field("Deadline (local time)", "due_at", "datetime-local") +
      field("Points", "points", "number", 'min="1" max="1000" value="20"') +
      '<label>Competency (optional)<input name="competency" maxlength="250"></label>'
    }</div>
    <div class="dialog-actions">${btn("Cancel", "close") + submit("Publish to class")}</div></form>`,
  );
}
function openClass(resume = false) {
  show(
    "Create class",
    `${resume ? "<p>Create a class first, then continue to your assessment.</p>" : ""}
    <form id="classes" data-resume="${resume}">
    <h3 class="form-part"><span>1</span> Class details</h3>
    ${field("Section", "name", "text", 'autofocus placeholder="Dahlia"') + field("Grade", "grade", "number", 'min="1" max="12"')}
    <h3 class="form-part"><span>2</span> School year</h3>
    ${field("School year", "year", "text", 'placeholder="2026–27"')}
    <div class="dialog-actions">${btn("Cancel", "close") + submit("Create class")}</div></form>`,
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
    `<div class="workhead">${btn("Back", "nav", section, "plain", "arrow-left")}<h1>${t ? (s ? "Check submission" : "Assessment") : a.category + " Studio"}</h1>${t && !s && !closed ? tool("Delete assessment", "discardTask", a.id, "trash-2") : ""}</div><div class="workspace"><div>${instructions}${submitted}</div><div>${feedback}${grading}${editor}${list}</div></div>`;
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
  if (e.target.matches("#signup [name=password]"))
    updateConfirmation(e.target.form);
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
    if (action === "reg-back") {
      const f = b.closest("#signup");
      if (f) registrationStep(f, Math.max(0, Number(f.dataset.step) - 1));
    }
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
      render(v, true);
    }
    if (action === "profile" && isTeacher()) {
      show(
        "Teacher account",
        profileIdentity() +
          btn(
            "View profile",
            "nav",
            "Account",
            "member-action",
            "circle-user-round",
          ) +
          (demo
            ? ""
            : btn(
                "Change password",
                "password",
                "",
                "member-action",
                "key-round",
              )) +
          btn("Sign out", "logout", "", "member-action", "log-out"),
      );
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
    if (action === "discardClass" || action === "discardTask") {
      const classroom = action === "discardClass";
      const title = classroom ? cls(v).name : assignment(v).title;
      const verb = classroom ? "Delete class" : "Delete assessment";
      const detail = classroom
        ? "All assessments, submissions and feedback in this class will be permanently deleted. Student accounts will be kept."
        : "Submissions and feedback for this assessment will also be permanently deleted.";
      show(
        verb + "?",
        `<p><strong>${esc(title)}</strong></p><p>${detail}</p>
        <div class="dialog-actions"><button class="btn" autofocus data-action="close">Cancel</button>
        ${btn(verb, classroom ? "deleteClass" : "deleteTask", v, "btn primary", "trash-2")}</div>`,
      );
    }
    if (action === "deleteClass" || action === "deleteTask") {
      const classroom = action === "deleteClass";
      start(action);
      try {
        await deleteClassroomRecord(classroom ? "class" : "assignment", v);
        modal.close();
        await load(me.role);
        render();
        toast(classroom ? "Class deleted" : "Assessment deleted");
      } finally {
        finish();
      }
    }
    if (action === "archive" || action === "remove") {
      const deleting = action === "remove";
      const verb = deleting
        ? "Delete entry"
        : cls(v).archived
          ? "Restore class"
          : "Archive class";
      const detail = deleting
        ? "This personal entry will be permanently deleted."
        : cls(v).archived
          ? "Students will have access again."
          : "Student work will become read-only.";
      show(
        verb + "?",
        `<p>${detail}</p><div class="dialog-actions"><button autofocus class="btn" data-action="close">Cancel</button>${btn(verb, deleting ? "deleteEntry" : "toggleArchive", v, "btn primary", deleting ? "trash-2" : "archive")}</div>`,
      );
    }
    if (action === "deleteEntry" || action === "toggleArchive") {
      const deleting = action === "deleteEntry";
      const restoring = !deleting && cls(v).archived;
      start(deleting ? "remove" : restoring ? "unarchive" : "archive");
      try {
        if (deleting) await deleteEntry(v);
        else await save("classes", { archived: !restoring }, v);
        modal.close();
        await load(me.role);
        render();
        toast(
          deleting
            ? "Entry deleted"
            : restoring
              ? "Class restored"
              : "Class archived",
        );
      } finally {
        finish();
      }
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
        `<form id="journal" data-id="${v}">${field(section === "Calendar" ? "Date and reminder" : "Title", "title", "text", `maxlength="180" value="${esc(n?.title)}"`) + area("Notes", "body", n?.body) + `<div class="dialog-actions">${n && isTeacher() ? tool("Delete entry", "remove", n.id, "trash-2") : ""}${submit("Save entry")}</div>`}</form>`,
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
    if (x.username?.trim().toLowerCase().endsWith("@student.wordside.invalid"))
      return fail(Error("Enter your teacher email address."));
    if (x.password !== x.confirm) {
      registrationStep(f, 0);
      f.elements.namedItem("confirm").focus();
      return fail(Error("Your passwords do not match."));
    }
    const step = Number(f.dataset.step);
    if (step < 2) {
      registrationStep(f, step + 1);
      return;
    }
    if (!x.name?.trim()) return fail(Error("Enter your full name."));
    if (!x.school?.trim()) return fail(Error("Enter your school."));
    if (!x.grade_levels?.trim()) return fail(Error("Enter your grade levels."));
    if (!x.terms)
      return fail(Error("Accept the terms before creating an account."));
  }
  send.disabled = true;
  start(
    type === "assign" && x.kind === "Performance task" ? "performance" : type,
  );
  try {
    if (type === "signup") {
      const { data: result, error } = await api.auth.signUp({
        email: x.username.trim(),
        password: x.password,
        options: {
          emailRedirectTo: new URL(".", location.href).href,
          data: {
            name: x.name.trim(),
            request: "teacher",
            school: x.school.trim(),
            grade_levels: x.grade_levels.trim(),
            terms_accepted: true,
          },
        },
      });
      if (error) throw error;
      if (result.session) await api.auth.signOut({ scope: "local" });
      show(
        result.session ? "Teacher registration" : "Check your email",
        "<p>" +
          (result.session
            ? "Your teacher account is ready. Sign in to open your classroom."
            : "Check your inbox and follow the verification link to activate your teacher account. If you already have an account, sign in instead.") +
          "</p>" +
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
      classroomLoading(name.includes("@") ? "teacher" : "student");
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
    if (type === "classes" && f.dataset.resume === "true") return create();
    toast(
      {
        classes: "Class created",
        assign: x.kind + " published",
        answer: "Submission received",
      }[type] || "Saved",
    );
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
    if (event === "SIGNED_OUT") {
      modal.close();
      landing();
    }
  });
  api.auth
    .getSession()
    .then(async ({ data, error }) => {
      if (error) throw error;
      if (data.session) {
        loadingMessage("restore");
        try {
          await load();
        } catch (err) {
          await api.auth.signOut({ scope: "local" });
          throw err;
        }
        classroomLoading(me.role);
        render("");
        if (invited) password();
      }
    })
    .catch(fail)
    .finally(finish);
} else finish();
