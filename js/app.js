import * as mobile from "./mobile.js?v=99";
import * as pwa from "./pwa.js?v=99";
import { decorateTeacher } from "./clay.js?v=68";
import {notificationOptions} from "./notification-options.js";
import {passwordControls} from "./password-controls.js?v=51";
import {filesIn,uploadPortrait,resolvePortrait,clearPortraitCache} from "./r2-storage.js?v=95";
import {portraitEditor} from "./portrait-editor.js?v=52";
import {pendingReviewRows,badgeText,fetchReviewCount} from "./submission-badge.js?v=25";
import {signInTarget} from "./login-id.js?v=22";
import {status as workStatus,markSheet,bindMarks,paginate} from "./assessment.js?v=55";
import {filePicker,bindFiles,sendOutput,getOutput,mountOutput,peerPicker} from "./outputs.js?v=59";
import {reviewTools,annotate,reviewImages,feedbackPicker,bindFeedback} from "./review.js?v=66";
import {inbox,groupWork} from "./inbox.js?v=24";
import {ask} from "./dialogs.js?v=66";
import { collaborative, modes, manageTeam } from "./teams.js?v=79";
import { tracker, progressRows } from "./tracker.js?v=58";
import {rosterEditor} from "./sf1.js?v=53";
import { coursework, scheduled } from "./coursework.js?v=93";
import { records } from "./records.js?v=93";
import {classCover,classPalette,setClassColor} from "./class-colors.js?v=83";
import { illustration } from "./features.js?v=enchanted-4";
import {
  accessForm,
  start,
  finish,
  friendly,
  loadingMessage,
  updateConfirmation,
  registrationStep,
} from "./access.js?v=71";
import { home, brand, icon, art } from "./home.js?v=65.2";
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
} from "./data.js?v=93";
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
  "Archive",
  "Account",
];
const student = [
  "Home",
  "Tasks",
  "Grades",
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
  "archive",
  "circle-user-round",
];
const isTeacher = () => me?.role === "teacher";
let section = "",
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
const semanticAction = action=>/^(delete|discard|confirmDelete|clearAttempt|remove)/i.test(action)?"action-danger":/^(archive|libraryArchive|defer)/i.test(action)?"action-warning":/^(restore|reopen|approve|saveSkill|save|enroll|refresh|upgrade)/i.test(action)?"action-success":/^(showPassage|output|material|previewWork|reviewWork|openPublished|workStudents)$/i.test(action)?"action-view":"";
const btn = (label, action, value = "", cls = "btn", i = glyph[action] || "") =>
  `<button type="button" data-action="${action}" data-value="${esc(value)}" class="${cls+(cls.includes("btn")&&!cls.includes("action-")&&semanticAction(action)?" "+semanticAction(action):"")}">${i ? icon(i) : ""}${esc(label)}</button>`;
let countSnapshot=null,liveSubmissionCount=0,refreshingBadge=false;
function currentSubmissionCount(){
 return countSnapshot===data?liveSubmissionCount:pendingReviewRows(data).length;
}
function submissionNav(label,cls,symbol){
 const count=currentSubmissionCount();
 return btn(label,"nav","Submissions",cls,symbol).replace("</button>",'<span class="submission-count" aria-hidden="true" '+(count?"":"hidden")+'>'+badgeText(count)+'</span></button>').replace("<button ", '<button data-submission-caption="'+label+'" aria-label="'+label+(count?", "+count+" awaiting review":"")+'" ');
}
async function refreshSubmissionBadge(){
 if(!api||!section||me?.role!=="teacher"||document.hidden||refreshingBadge)return;
 const snapshot=data,owner=me.id;
 refreshingBadge=true;
 try{
  const count=await fetchReviewCount(api,snapshot);
  if(!section||me?.id!==owner||data!==snapshot)return;
  countSnapshot=snapshot;liveSubmissionCount=count;
  document.querySelectorAll("[data-submission-caption]").forEach(button=>{
   const badge=button.querySelector(".submission-count");
   badge.textContent=badgeText(count);badge.hidden=!count;
   button.setAttribute("aria-label",button.dataset.submissionCaption+(count?", "+count+" awaiting review":""));
  });
 }catch{/* Keep the last known count offline. */}
 finally{refreshingBadge=false}
}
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
let createSource=null,createMotion=null;
const notices=inbox({api,icon,esc,show,fmt,toast,settings:alertsButton,current:()=>section&&me?.id,
 openWork:async n=>{
  if(document.querySelector(".workspace, #answer, #grade")){modal.querySelector("[role=alert]").textContent="Finish or close your current work before opening this update.";return}
  const user=me.id;
  await load(me.role);
  if(me.id!==user||!modal.open||!modal.querySelector("#notice-list"))return;
  const a=assignment(n.work);
  if(!a)throw Error("Unavailable task");
  modal.close();
  render(isTeacher()?"Submissions":"Tasks");
  const response=n.response&&data.submissions.find(x=>x.id===n.response);
  await studio(a,response||(!isTeacher()?latest(a.id):null));
 }});
function positionChooser(){
 if(!modal.open||!modal.classList.contains("chooser")||!createSource?.isConnected)return;
 const b=createSource.getBoundingClientRect(),viewport=window.visualViewport;
 const vw=viewport?.width||innerWidth,vh=viewport?.height||innerHeight;
 // Reset the previous position and cap before measuring the full menu contents.
 modal.style.setProperty("--cx","10px");modal.style.setProperty("--cy","10px");
 modal.style.setProperty("--chooser-max",Math.max(50,vh-20)+"px");
 const width=modal.offsetWidth,height=modal.scrollHeight+2;
 const below=Math.max(0,vh-b.bottom-18),above=Math.max(0,b.top-18);
 const down=height<=below||below>=above;
 const cap=Math.max(50,down?below:above);
 const left=Math.max(10,Math.min(b.right-width,vw-width-10));
 const top=down?b.bottom+8:Math.max(10,b.top-8-Math.min(height,cap));
 modal.style.setProperty("--chooser-max",cap+"px");
 modal.style.setProperty("--cx",left+"px");modal.style.setProperty("--cy",top+"px");
}
window.addEventListener("resize",positionChooser);
function chooserMotion(reverse=false){
 if(reducedMotion.matches||!createSource?.isConnected||!modal.animate){if(reverse)modal.close();return}
 createMotion?.cancel();
 const from=createSource.getBoundingClientRect(),to=modal.getBoundingClientRect();
 if(!from.width||!to.width){if(reverse)modal.close();return}
 const dx=from.left+from.width/2-to.left-to.width/2;
 const dy=from.top+from.height/2-to.top-to.height/2;
 const frames=[
 {transform:`translate(${dx}px,${dy}px) scale(${from.width/to.width},${from.height/to.height})`,opacity:.5,borderRadius:"64px"},
 {transform:"translate(0,0) scale(1)",opacity:1,borderRadius:"26px"}
 ];
 createMotion=modal.animate(reverse?frames.reverse():frames,{duration:reverse?230:410,easing:reverse?"cubic-bezier(.5,0,.8,.4)":"cubic-bezier(.16,.85,.25,1)"});
 if(reverse)createMotion.onfinish=()=>{if(modal.classList.contains("chooser"))modal.close()};
}
let classMenuSource=null;
function anchorClassMenu(){
 if(!classMenuSource?.isConnected||!modal.open||!modal.classList.contains("class-options"))return;
 const r=classMenuSource.getBoundingClientRect(),vw=document.documentElement.clientWidth,vh=window.visualViewport?.height||innerHeight;
 const width=Math.min(250,vw-20),cap=Math.max(100,vh-20);
 modal.style.setProperty("--class-menu-height",cap+"px");
 const height=Math.min(cap,modal.scrollHeight+2);
 const below=vh-r.bottom-18,above=r.top-18,down=below>=height||below>=above;
 modal.style.setProperty("--left",Math.max(10,Math.min(r.right-width,vw-width-10))+"px");
 modal.style.setProperty("--top",Math.max(10,Math.min(vh-height-10,down?r.bottom+8:r.top-8-height))+"px");
}
window.addEventListener("resize",anchorClassMenu);
window.visualViewport?.addEventListener("resize",anchorClassMenu);
function anchorProfile(){
  const trigger=document.querySelector(".mast .profile");
  if(!trigger||!modal.classList.contains("anchored")||modal.classList.contains("class-options"))return;
  const r=trigger.getBoundingClientRect();
  modal.style.setProperty("--top",Math.max(8,Math.min(r.bottom+8,innerHeight-240))+"px");
  modal.style.setProperty("--right",Math.max(10,Math.min(innerWidth-r.right,innerWidth-330))+"px");
}
window.addEventListener("resize",anchorProfile);
function show(title, html, room = null) {
  setClassColor(modal,room);
  createMotion?.cancel();createMotion=null;
  modal.classList.toggle("passage-dialog",html.includes('class="passage-review"'));
  modal.classList.toggle("compact-notices",html.includes('id="notice-list"'));
  modal.classList.toggle("notification-settings",html.includes('class="notice-preferences"'));
  modal.classList.toggle("compact-studio",html.includes('class="studio-task-list"'));
  modal.classList.toggle("roster-import",html.includes('id="enrolSheet"'));
  const classOptions=html.includes('id="class-options"');
  modal.classList.toggle("class-options",classOptions);
  modal.classList.toggle("anchored",title==="Teacher account"||classOptions);
  modal.classList.toggle("chooser",title==="Create");
  anchorProfile();
  modal.classList.remove("enchanted-access");
  modal.classList.toggle(
    "access-box",
    /id="(login|signup|reset|password)"/.test(html),
  );
  modal.classList.toggle("clay-danger", /^(Delete|Clear|Remove|Decline)\b/i.test(title));
  modal.scrollTop = 0;
  modal.innerHTML = `<button aria-label="Close" class="close" data-action="close">${icon("x")}</button><h2 id="modal-title">${esc(title)}</h2>${html}<div role="alert"></div>`;
  if (!modal.open) modal.showModal();
  if(classOptions)anchorClassMenu();
  if (modal.classList.contains("access-box")) {

    modal.querySelector("input")?.focus({ preventScroll: true });
  }
}
function theme() {
  page.className = section && me?.role === "student" ? "C" : "A";
  document.body.classList.remove("night");
  const studentView=!!section&&me?.role==="student";
  document.body.classList.toggle("student-lavender",studentView);
  if(!studentView)applyStudentBodyPalette(null);
}
function landing() {
  countSnapshot=null;liveSubmissionCount=0;
  notices.reset();
  section = "";
  theme();
  page.innerHTML = home(); mobile.installButton();

  scrollTo(0, 0);
}
let accessMode = "";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
function drawAccess(mode) {
  accessMode = mode;
  const signup = mode === "signup",
    title = signup ? "Create account" : "Welcome back";
  const form = demo
    ? '<p class="caption">Local demo · Fictional classroom</p>' +
      btn("Explore as teacher", "demo", "teacher", "btn primary") +
      btn("Explore as student", "demo", "student")
    : accessForm(mode);
  modal.classList.remove("anchored","class-options","roster-import","chooser");modal.classList.add("access-box", "enchanted-access");
  modal.innerHTML = `<div class="sky-auth" data-mode="${mode}">
    <img class="sky-reader" src="./assets/sky/${signup ? 'teacher' : 'student'}.webp" alt="">
    <section class="access-main">
      <button type="button" class="close" data-action="close" aria-label="Close">${icon("x")}</button>
      <div class="sky-mark"><img src="./assets/sky/owl.webp" alt="">Wordside</div>
      <h2 id="modal-title">${title}</h2>
      ${form}
      <div role="alert"></div>
      <div class="access-tabs">${signup ? 'Already registered?' : 'New to Wordside?'}
        <button type="button" data-action="${signup ? 'entry' : 'signup'}">${signup ? 'Sign in' : 'Create account'}</button>
      </div>
    </section>
  </div>`;
  for (const input of modal.querySelectorAll(".sky-auth input:not([type=checkbox])")) {
    const field = input.closest(".password-wrap") || document.createElement("span");
    if (!field.parentNode) { input.before(field); field.append(input); }
    field.classList.add("sky-field");
    field.insertAdjacentHTML("afterbegin",icon(input.type === "password" ? "lock-keyhole" : input.name === "username" ? "mail" : "user"));
  }
  modal.scrollTop = 0;
  if (!modal.open) modal.showModal();
}
function googleOnboarding(user) {
  drawAccess("signup");
  const main = modal.querySelector(".access-main");
  main.querySelector(".access-tabs").remove();
  main.querySelectorAll(".google-login,.oauth-divider").forEach(el=>el.remove());
  main.querySelector("#modal-title").textContent = "Complete your teacher account";
  main.querySelector("#signup").outerHTML = `<form id="googleTeacher">
    <p class="caption">Google account: ${esc(user.email)}</p>
    <label>Full name<input name="name" required maxlength="100" autocomplete="name" value="${esc(user.user_metadata?.full_name || user.user_metadata?.name || '')}"></label>
    <label>School<input name="school" required maxlength="160" autocomplete="organization" placeholder="School name"></label>
    <label>Grade levels taught<input name="grade_levels" required maxlength="100" placeholder="e.g. Grade 9, Grade 10"></label>
    <p class="registration-policy">Use Wordside for authorized classroom work. Keep credentials private. Teachers must have their school’s authorization before enrolling students.</p>
    <p class="registration-policy">Wordside stores your profile, classroom work and grades and uses essential session storage. No advertising or analytics cookies are used.</p>
    <label class="consent"><input type="checkbox" name="terms" required> <span>I accept the <a href="#trust/terms">Terms and Conditions</a> and acknowledge the <a href="#trust/privacy">Privacy Policy</a>.</span></label>
    <button type="submit" class="btn primary">Create teacher account</button>
    <button type="button" class="textlink" data-action="cancel-google-registration">Cancel registration</button>
  </form>`;
  modal.querySelector(".close").dataset.action="cancel-google-registration";
  focusAccess();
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
  if (modal.open && modal.classList.contains("enchanted-access") && next === accessMode) return;
  drawAccess(next);
  focusAccess();
}
modal.addEventListener("cancel", (e) => {
  if (modal.querySelector("#googleTeacher")) e.preventDefault();
  if(modal.classList.contains("chooser")){e.preventDefault();chooserMotion(true)}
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
const toolsForReview=()=>reviewTools({data,btn,esc,person,show,submit,checked,api,load,render,modal,me,start,finish,ask,toast});
const clearedAttempt=(id,sid=me.id)=>(data.cleared||[]).filter(s=>s.assignment_id===id&&s.student_id===sid).sort((a,b)=>b.version-a.version)[0];
const lastVersion=id=>Math.max(latest(id)?.version||0,...(data.cleared||[]).filter(s=>s.assignment_id===id&&s.student_id===me.id).map(s=>s.version));
const tasks = () =>
  data.assignments
    .filter((x) => !x.archived&&!cls(x.class_id)?.archived)
    .sort((a, b) => a.due_at.localeCompare(b.due_at));
const work = () =>
  data.submissions
    .filter((s) => assignment(s.assignment_id)&&!assignment(s.assignment_id).archived&&!cls(assignment(s.assignment_id).class_id).archived&&(!isTeacher()||!s.sender||s.sender===s.student_id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
const key = (id) =>
  "draft:" + me.id + ":" + id + ":" + lastVersion(id)+(assignment(id)?.question_revision?":q"+assignment(id).question_revision:"");
const empty = (text) => `<p class="empty">${text}</p>`;
function skyArt(n){
 return '<i aria-hidden="true" class="sky-art" style="background-position:'+n%3*50+'% '+Math.floor(n/3)*50+'%"></i>';
}
function row(title, sub, label, action, id, i = "book-open") {
  const tone=/missed|overdue/i.test(label)?"miss":/late|revise|draft|requested/i.test(label)?"attention":/submitted|graded|^\d.*\/|^v\d.*\//i.test(label)?"done":"open";
  const item=me.role==="student"&&action==="task"?assignment(id):null;
  const performance=item?.kind==="Performance task";
  const tag=item?'<span class="kind-chip '+(performance?'pt':'activity')+'">'+(performance?'Performance task':'Activity')+'</span>':'';
  const art=me.role==="student"?skyArt(item?.design_icon??(action==="response"?3:performance?2:1)):icon(i);
  return `<button class="task" data-tone="${tone}" data-action="${action}" data-value="${esc(id)}"><span class="badge">${art}</span><span>${tag}<b>${esc(title)}</b><small>${sub}</small></span><strong>${esc(label)}</strong>${icon("chevron-right", 16)}</button>`;
}
function task(a,group=[a]) {
  if(!Array.isArray(group))group=[a];
  const s = latest(a.id),
    r = s && review(s.id);
  const state = isTeacher()
    ? data.submissions.filter((x) => group.some(item=>item.id===x.assignment_id) && (!x.sender||x.sender===x.student_id)&&latest(x.assignment_id,x.student_id)?.id===x.id && !review(x.id))
        .length + " to check"
    : r?.revise
      ? "Revise"
      : r
        ? r.score==null?"Not rated":"Graded"
        : s
          ? workStatus(a,s,r)
          : localStorage.getItem(key(a.id))
            ? "Draft"
            : Date.parse(a.due_at) < Date.now()
              ? "Overdue"
              : "Open";
  const cleared=!isTeacher()&&!s&&clearedAttempt(a.id);
  return row(
    a.title,
    (a.kind === "Activity" || me.role==="student" ? esc(a.category||"Classwork") : "Performance task") + (me.role==="student"?" · "+esc(modes[a.team_mode]||"Individual"):"") +
      " · " +
      fmt(a.due_at)+(cleared?'<span class="cleared-reason">Submission cleared · '+esc(cleared.cleared)+'</span>':""),
    cleared?"Submit again":state,
    "task",
    a.id,
    a.category === "Writing" ? "feather" : "book-open",
  );
}
function response(s) {
  const a = assignment(s.assignment_id),
    r = review(s.id);
  return row(
    isTeacher() ? (data.profiles.find(p=>p.id===s.student_id)?.name || "Student") : a.title,
    (isTeacher() ? esc(a.title) + " · " : "") +
      "v" +
      s.version +
      " · " +
      fmt(s.created_at) +
      (Date.parse(s.created_at) > Date.parse(a.due_at) ? " · Late" : ""),
    s.requested?"Resubmission requested":r
      ? r.score==null?"Not rated":(r.revise ? "Revise · " : "") + r.score + "/" + a.points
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
  return `<button type="button" class="tool" aria-label="${esc(label)}" title="${esc(label)}" data-action="${action}" data-value="${esc(value)}">${symbol === "plus" ? '<svg class="ico ws-create-plus" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/></svg>' : icon(symbol, 20)}</button>`;
}
const picture=i=>`<span aria-hidden="true" class="vignette v${i}"></span>`;
const scenes={Classes:1,Activities:2,"Performance Tasks":3,Submissions:4,"Class Record":5,Competencies:6,"Resource Library":7,Archive:8};
async function preference(change){
 if(!demo){
 const {error}=await api.from("teacher_preferences").upsert({owner_id:me.id,...change});
 if(error)throw error;
 }
 me.prefs={...me.prefs,...change};
}
let studentCalendarDay=new Date(),studentCalendarRoom="";
function calendarMarkup(day,room){
 const y=day.getFullYear(),m=day.getMonth(),d=day.getDate();
 const events=tasks().filter(a=>(isTeacher()||!scheduled(a))&&(!room||a.class_id===room)).flatMap(a=>[
   {a,date:new Date(a.due_at),label:"Due"},
   ...(a.publish_at?[{a,date:new Date(a.publish_at),label:"Publication"}]:[])
 ]).filter(x=>x.date.getFullYear()===y&&x.date.getMonth()===m).sort((a,b)=>a.date-b.date);
 const title=day.toLocaleDateString("en",{month:"long",year:"numeric"});
 const dateBtn=(value,label,attr="")=>`<button type="button" data-day="${value}" ${attr}>${label}</button>`;
 const month=new Date(y,m+1,0).getDate();
 return `<div class="month"><select aria-label="Filter by classroom"><option value="">All active classes</option>${data.classes.filter(c=>!c.archived).map(c=>`<option value="${c.id}" ${c.id===room?"selected":""}>${esc(c.name)} · Grade ${esc(c.grade)}</option>`).join("")}</select>
 <div class="month-nav">${dateBtn("prev","‹",'aria-label="Previous month"')}<strong>${title}</strong>${dateBtn("today","Today")}${dateBtn("next","›",'aria-label="Next month"')}</div>
 <div class="dates">${"SMTWTFS".split("").map(x=>"<small>"+x+"</small>").join("")}<span style="display:contents"></span>${"<i></i>".repeat(new Date(y,m,1).getDay())}${Array.from({length:month},(_,i)=>dateBtn(i+1,i+1,`aria-pressed="${d===i+1}" class="${events.some(e=>e.date.getDate()===i+1)?"marked":""}"`)).join("")}</div>
 <h3>${day.toLocaleDateString("en",{weekday:"long",month:"long",day:"numeric"})}</h3>
 ${events.filter(e=>e.date.getDate()===d).map(({a,date,label})=>`<button type="button" class="event" data-action="task" data-value="${a.id}"><strong>${esc(a.title)}</strong><small>${esc(cls(a.class_id).name)} · ${esc(a.kind)} · ${label} ${date.toLocaleTimeString("en",{hour:"numeric",minute:"2-digit"})}</small></button>`).join("")||'<div class="cal-empty">'+(me.role==="student"?skyArt(4):picture(9))+'No deadlines or scheduled posts for this day.</div>'}</div>`;
}
function bindCalendar(box,day,room){
 const y=day.getFullYear(),m=day.getMonth();
 box.querySelector("select").onchange=e=>calendar(day,e.target.value);
 box.onclick=e=>{const key=e.target.closest("[data-day]")?.dataset.day;if(!key)return;
 calendar(key==="today"?new Date():key==="prev"?new Date(y,m-1,1):key==="next"?new Date(y,m+1,1):new Date(y,m,+key),room)};
}
function calendar(day=new Date(),room=""){
 if(me.role==="student"&&section==="Calendar"&&$("#student-calendar")){
   studentCalendarDay=day;studentCalendarRoom=room;
   applyStudentTheme($(".sky-student"),studentThemeRoom(room));
   const host=$("#student-calendar");host.innerHTML=calendarMarkup(day,room);bindCalendar(host.querySelector(".month"),day,room);return;
 }
 show("Calendar",calendarMarkup(day,room));bindCalendar(modal.querySelector(".month"),day,room);
}
function closeAccount(){
 show("Delete teacher account?",`<form id="closeTeacher"><p>This permanently deletes your sign-in, classes, assignments, submissions, feedback, files and the student accounts you created that have no other classes or submissions. Shared student accounts are kept.</p><p>This cannot be undone.</p>
 <label>Current password<input type="password" autocomplete="current-password" name="password" required></label>
 <label>Type DELETE to confirm<input name="confirm" autocomplete="off" pattern="DELETE" required></label>
 <div class="dialog-actions">${btn("Cancel","close")}<button type="submit" class="btn danger">Delete permanently</button></div></form>`);
 const form=modal.querySelector("form");
 form.onsubmit=async e=>{
 e.preventDefault();e.stopPropagation();
 const send=form.querySelector('[type=submit]');if(send.disabled)return;
 send.disabled=true;send.textContent="Deleting…";start("deleteAccount");
 const warn=modal.querySelector('[role=alert]');
 try{
 const {data:result,error}=await api.functions.invoke("close-teacher-account",{body:Object.fromEntries(new FormData(form))});
 if(error||result?.message!=="Deleted"){
 warn.textContent=result?.message||"Deletion was not confirmed. Check your password and connection before retrying.";return;
 }
 for(const key of ["portrait","archive"])localStorage.removeItem("wordside:"+key+":"+me.id);
 await api.auth.signOut({scope:"local"});location.reload();
 }catch{warn.textContent="Could not confirm deletion. Please check your connection."}
 finally{finish();send.disabled=false;send.textContent="Delete permanently";form.reset()}
 };
}

function overview(pending, active) {
  const metrics = [
    [active.length, "Active classes", "Classes", 0],
    [groupWork(tasks().filter(a=>a.kind==="Activity")).length, "Activities", "Activities", 1],
    [pending.length, "Awaiting review", "Submissions", 2],
  ];
  const date = new Date().toLocaleDateString("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const shelf = (title, symbol, destination, rows, message) =>
    `<section><h3><span class="panel-heading">${icon(symbol)}${title}</span>${tool("Open " + destination, destination==="Calendar"?"calendar":"nav", destination, "arrow-right")}</h3>
    ${rows || `<div class="quiet">${picture(symbol==="calendar-days"?9:symbol==="history"?0:4)}<span>${message}</span></div>`}</section>`;
  return `<div class="welcome">
    <div class="today">${icon("calendar-days", 17)}${date}</div>
    <h1>Hello, ${esc(me.name)}!</h1>
    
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
      groupWork(tasks().filter(a=>Date.parse(a.due_at)>Date.now()).sort((a,b)=>Date.parse(a.due_at)-Date.parse(b.due_at)))
        .slice(0, 4)
        .map(group=>`<div data-work-ids="${group.map(a=>a.id).join(",")}">${task(group[0],group)}</div>`)
        .join(""),
      "No upcoming deadlines.",
    )}
    ${shelf("Recent activity", "history", "Submissions", work().slice(0, 3).map(response).join(""), "New submissions will appear here.")}
    </div>`;
}
const studioGroups=[
 ["Reading Studio","book-open",["Reading","Literature"]],
 ["Writing Studio","feather",["Writing","Grammar","Vocabulary","Standard","Mixed"]]
];
function studyHome(){
 const all=tasks().filter(a=>!scheduled(a)),due=all.filter(a=>{const s=latest(a.id);return !s||review(s.id)?.revise}),feedback=work().filter(s=>review(s.id));
 const next=due.find(a=>Date.parse(a.due_at)>=Date.now())||due[0];
 const shelves=studioGroups.map(([title,symbol],i)=>{
 const list=all.filter(a=>studioGroups.findIndex(g=>g[2].includes(a.category))===i);
 return '<button type="button" class="studio-link" data-action="openStudio" data-value="'+i+'"><span class="studio-cover"></span><span>'+title+'</span><small>'+list.filter(a=>due.includes(a)).length+' pending · '+list.length+' assigned</small></button>'
 }).join("");
 return '<div class="study-start"><div class="academy"><small>'+esc(new Date().toLocaleDateString("en-PH",{weekday:"long",month:"long",day:"numeric",timeZone:"Asia/Manila"}))+'</small><h1>Hello, '+esc(me.name.trim().split(/\s+/)[0])+'!</h1><p>'+ (next?due.length+' pending · '+esc(next.title):'You’re all caught up.')+'</p>'+(next?btn("Open task","task",next.id,"btn primary","arrow-right"):btn("My tasks","nav","Tasks","btn primary","clipboard-list"))+'</div><div class="study-queue">'+panel("Up next",[next,...due.filter(a=>a!==next)].filter(Boolean).slice(0,2).map(task).join("")||empty("No pending work."))+btn("All tasks","nav","Tasks","btn","arrow-right")+'</div></div><h2>Learning studios</h2><div class="studio-shelf">'+shelves+'</div><div class="cols"><div>'+panel("Recently submitted",work().slice(0,3).map(response).join("")||empty("Your submissions will appear here."))+btn("View grades","nav","Grades","btn","file-text")+'</div><div>'+panel("Teacher feedback",feedback.slice(0,3).map(response).join("")||empty("Your teacher’s comments will appear here."))+btn("View feedback","nav","Feedback","btn","message-square")+'</div></div>'
}
function quickIcon(label,action,symbol,value=""){
 return '<button type="button" class="quick-icon" title="'+esc(label)+'" aria-label="'+esc(label)+'" data-action="'+action+'" data-value="'+esc(value)+'">'+icon(symbol,20)+'</button>';
}
function studentFrame(){
 if(section==="Calendar"&&studentCalendarRoom&&!data.classes.some(c=>c.id===studentCalendarRoom&&!c.archived))studentCalendarRoom="";
 const body=content();
 if(section==="Home")return body;
 const meta={
 "Tasks":["clipboard-list","Assignments and performance tasks"],
 "Grades":["file-text","Scores and submission history"],
 "Feedback":["message-square","Teacher comments and revisions"],
 "Academic Progress":["target","Skills and supporting classwork"],
 "Calendar":["calendar-days","Class deadlines and personal reminders"],
 "Account":["circle-user-round","Profile and preferences"]
 }[section];
 if(!meta)return body;
 return '<div class="study-title"><span'+(section==="Account"?' class="student-account-avatar"':'')+'>'+(section==="Account"?studentAvatar():icon(meta[0],26))+'</span><div><h1>'+esc(section)+'</h1><p>'+meta[1]+'</p></div></div><div class="study-pages">'+body+'</div>';
}
function initial(name){return Array.from(String(name||"").trim())[0]?.toUpperCase()||"?"}
function studentAvatar(){const pic=photoFor(me.id);return '<span class="ws-avatar-initial">'+esc(initial(me.name))+'</span>'+(pic?'<img class="learner-photo ws-avatar-image" src="'+esc(pic)+'" alt="" decoding="async">':'')}
document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement&&e.target.classList.contains('ws-avatar-image'))e.target.remove()},true);
function studentProfile(){
 const pic=photoFor(me.id);
 return '<div class="student-profile"><section><div class="portrait-disc">'+studentAvatar()+'</div><h2>'+esc(me.name)+'</h2><p>Student</p>'+(!demo?'<div class="portrait-actions">'+quickIcon("Edit profile picture","photo","image")+(pic?quickIcon("Remove picture","removePhoto","trash-2"):"")+'</div>':"")+'</section><section><h3>Preferences</h3>'+(!demo?btn("Notification settings","notificationPreferences","","btn","settings-2"):"")+btn("Check for updates","checkVersion","","btn","refresh-cw")+btn("Sign out","logout")+'</section></div>';
}
// The saved teacher cover is the source of truth; only the student’s class preference is local.
function enrolledThemeRooms(){
 return data.classes.filter(c=>!c.archived&&data.enrollments.some(e=>e.student_id===me.id&&e.class_id===c.id))
  .sort((a,b)=>String(a.name).localeCompare(String(b.name))||String(a.id).localeCompare(String(b.id)));
}
function studentThemeKey(){return "wordside:classroom-theme:"+me.id}
function studentThemeRoom(id){
 const rooms=enrolledThemeRooms();
 let preferred="";
 try{preferred=localStorage.getItem(studentThemeKey())||""}catch{}
 return rooms.find(c=>c.id===id)||rooms.find(c=>c.id===preferred)||rooms[0];
}
function applyStudentBodyPalette(room){
 const body=document.body,keys=["top","bottom","edge","dark","light"];
 if(room){
  body.dataset.studentPalette=classCover(room.theme);
  const palette=classPalette(room.theme);
  keys.forEach(key=>body.style.setProperty("--room-"+key,palette[key]));
 }else{
  delete body.dataset.studentPalette;
  keys.forEach(key=>body.style.removeProperty("--room-"+key));
 }
}
function applyStudentTheme(root,room){
 if(!root)return;
 setClassColor(root,room);
 applyStudentBodyPalette(room);
 if(room)root.dataset.classroomTheme=classCover(room.theme);
 else delete root.dataset.classroomTheme;
}
function studentShell(nav){
 const mobile=matchMedia("(max-width:900px)");
 const key="wordside:character:"+me.id;
 const profile=String(me.gender||me.sex||"").toLowerCase();
 const choice=localStorage.getItem(key)||(me.roster_group===0?'boy':me.roster_group===1?'girl':/^(female|f)$/.test(profile)?"girl":/^(male|m)$/.test(profile)?"boy":"owl");
 const picture=choice==="girl"?"clay/kid1":choice==="boy"?"clay/kid0":"sky/owl";
 const logo='<button class="sky-logo" data-action="nav" data-value="Home"><img src="./assets/sky/owl.webp" alt="">Wordside</button>';
 page.innerHTML=`<div class="dash student enchanted sky-student" data-panel="${esc(section)}">
 <button class="academy-shade" aria-label="Close menu" tabindex="-1"></button>
 <aside id="academy-menu"><button class="academy-close" aria-label="Close menu">${icon("x")}</button></aside>
 <div class="body"><header class="mast">${logo}<nav aria-label="Student navigation">${nav}<button class="more-sky" aria-controls="academy-menu" aria-expanded="false"><span>•••</span>More</button></nav>
 <div class="user">${notices.bell()}<button aria-label="Refresh" data-action="refresh" title="Refresh" class="academy-refresh">${icon("refresh-cw")}</button>
 <button class="avatar" title="Account" data-action="nav" data-value="Account" aria-label="Account">${studentAvatar()}</button></div></header>
 <div class="content">${studentFrame()}</div></div></div>`;
 const root=$(".sky-student"),side=root.querySelector("aside"),bar=root.querySelector("nav"),toggle=bar.lastElementChild;
 const rooms=enrolledThemeRooms();
 const room=studentThemeRoom(section==="Calendar"?studentCalendarRoom:undefined);
 applyStudentTheme(root,room);
 const links=[...bar.querySelectorAll(".navitem")];
 function clay(n){
  return '<i aria-hidden="true" class="sky-icon" data-sprite="'+n+'" style="background-position:'+n%4*100/3+'% '+[3.4,36.7,70,100][n>>2]+'%"></i>';
 }
 links.forEach((link,i)=>{
  link.innerHTML=clay([0,3,5,14,6,13,9][i])+student[i];
  if(section===student[i])link.setAttribute("aria-current","page")
 });
 root.querySelector(".word-bell svg")?.replaceWith(document.createRange().createContextualFragment(clay(10)));
 const claySymbols={"book-open":12,files:4,"clipboard-list":3,"calendar-days":13,"message-square":14,"file-text":5,inbox:4,users:1,target:6,mail:11};
 const controls={"refresh-cw":0,"settings-2":1,"log-out":2,"trash-2":3,image:4,bell:5,"arrow-left":6,"arrow-right":7,check:8};
 root.querySelectorAll(".panel-heading svg,.content .btn svg,.portrait-actions svg,.academy-refresh svg").forEach(node=>{
  const symbol=node.querySelector("use")?.getAttribute("href")?.slice(3);
  if(Object.hasOwn(claySymbols,symbol))node.outerHTML=clay(claySymbols[symbol]);
  else if(Object.hasOwn(controls,symbol))node.outerHTML='<i aria-hidden="true" class="clay-control c'+controls[symbol]+'"></i>';
  else node.classList.add("raised-symbol");
 });
 function set(open){
  root.classList.toggle("expanded",open);side.inert=!open;toggle.setAttribute("aria-expanded",String(open));
  if(open)side.querySelector(".navitem")?.focus({preventScroll:true});
 }
 function arrange(){
  links.forEach((link,i)=>{if(mobile.matches&&i>=4)side.append(link);else bar.insertBefore(link,toggle)});
  set(false)
 }
 arrange();
 toggle.classList.toggle("active",student.indexOf(section)>=4);
 toggle.onclick=()=>set(side.inert);
 const close=()=>{set(false);toggle.focus({preventScroll:true})};
 side.firstElementChild.onclick=root.querySelector(".academy-shade").onclick=close;
 root.onkeydown=e=>{if(e.key==="Escape"&&!side.inert)close()};
 if(window.academyResize)window.academyResize.abort();
 window.academyResize=new AbortController();
 mobile.addEventListener("change",arrange,{signal:window.academyResize.signal});
 const hero=root.querySelector(".academy,.study-title");
 if(hero){
  const idx=student.indexOf(section);
  hero.insertAdjacentHTML("beforeend",idx===0||idx===6?'<img class="sky-person" src="./assets/'+picture+'.webp" alt="">':skyArt([0,1,4,3,5,6][idx]));
 }
 const prefs=root.querySelector(".student-profile section:last-child");
 if(prefs){
  prefs.insertAdjacentHTML("beforeend",'<label>Classroom character<select><option value="owl">Owl</option><option value="boy">Boy</option><option value="girl">Girl</option></select></label>');
  const selector=prefs.querySelector("select");selector.value=choice;
  selector.onchange=()=>{localStorage.setItem(key,selector.value);studentShell(nav)}
  if(rooms.length>1){
   prefs.insertAdjacentHTML("beforeend",'<label>Classroom background<select data-classroom-theme-choice>'+rooms.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.name)+' · Grade '+esc(c.grade)+'</option>').join("")+'</select></label>');
   const themeChoice=prefs.querySelector("[data-classroom-theme-choice]");
   themeChoice.value=room.id;
   themeChoice.onchange=()=>{
    try{localStorage.setItem(studentThemeKey(),themeChoice.value)}catch{}
    applyStudentTheme(root,studentThemeRoom(themeChoice.value));
   };
  }
 }
 if(section==="Calendar"){const box=root.querySelector("#student-calendar .month");if(box)bindCalendar(box,studentCalendarDay,studentCalendarRoom)}
 scrollTo(0,0)
}
function dashboard() {
  if(me.role==="student") return studyHome();
  const t = isTeacher(),
    pending = t?pendingReviewRows(data).sort((a,b)=>b.created_at.localeCompare(a.created_at)):work().filter((s) => latest(s.assignment_id,s.student_id)?.id===s.id&&!review(s.id)),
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
  return `<div class="greet"><div><div class="date">${new Date().toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long" })} · My journal</div><h1>Hello, ${esc(me.name)}!</h1>${open.length ? btn("Continue learning", "task", open[0].id, "btn primary", "book-open") : btn("My tasks","nav","Tasks")}</div>${art(2)}</div>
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
const course = coursework({
  esc,
  btn,
  field,
  area,
  select,
  submit,
  show,
  tool,
  toast,
});
const ledger = records({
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
});
const teacherMobile=matchMedia("(max-width: 1050px)");
teacherMobile.addEventListener("change",()=>document.querySelector("#teacher-menu[open]")?.close());
function mobileCreate(){
  if(section==="Overview")return tool("Create","quick","","plus");
  if(section==="Classes")return tool("Create class","class","","plus");
  if(["Activities","Performance Tasks"].includes(section))return tool("Create "+(section==="Activities"?"activity":"performance task"),"new","","plus");
  return "";
}
function bindTeacherMenu(root){
 const trigger=root.querySelector(".teacher-toggle"),panel=root.querySelector("#teacher-menu"),side=root.querySelector("aside");
 const dismiss=side.querySelector(".teacher-dismiss");
 trigger.onclick=()=>{
   if(!teacherMobile.matches||panel.open)return;
   panel.append(side);
   panel.showModal();
   trigger.setAttribute("aria-expanded","true");
   dismiss.focus({preventScroll:true});
   side.scrollTop=0;
 };
 panel.onclick=e=>{
   if(e.target===panel||e.target.closest("button"))panel.close();
 };
 panel.onclose=()=>{
   if(panel.open)return;
   root.prepend(side);
   trigger.setAttribute("aria-expanded","false");
   if(root.isConnected&&teacherMobile.matches&&!document.querySelector("dialog[open]"))trigger.focus({preventScroll:true});
 };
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
  Submissions: [
    "Student submissions",
    "Review new writing and revisit your feedback.",
    "inbox",
  ],
  "Class Record": [
    "Class record",
    "Review written work and performance task scores.",
    "table-2",
  ],
  Competencies: [
    "Competencies",
    "Track learner progress and link activities or performance tasks.",
    "target",
  ],
  "Resource Library": [
    "Resource library",
    "Keep passages and teaching ideas within reach.",
    "library",
  ],
  Archive: [
    "Archive",
    "Find archived classes, activities and performance tasks.",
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
  return `<div class="chapter-head" data-panel="${esc(name)}"><div class="chapter-symbol">${icon(symbol, 27)}</div><div><h1>${title}</h1><p>${description}</p></div></div>`;
}
function teacherEmpty(symbol, title, description, action = "") {
  return `<div class="chapter-empty">${picture(scenes[section]??0)}<strong>${title}</strong><p>${description}</p>${action}</div>`;
}
function profileIdentity() {
  const initials = me.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();
  const photo = me.prefs?.portrait;
  return `<div class="member-id"><span class="account-initial" aria-hidden="true">${photo ? `<img src="${esc(photo)}" alt="">` : esc(initials)}</span>
    <div><strong>${esc(me.name)}</strong><small>${esc(me.email || "Teacher")}</small></div></div>`;
}
let taskView="All",reviewView="New";
const photoFor=id=>data.learner_photos?.find(p=>p.id===id)?.photo;
let studentKind="All";
function learnerRecords(grades){
 const active=data.classes.filter(c=>!c.archived&&data.enrollments.some(e=>e.student_id===me.id&&e.class_id===c.id));
 const visible=tasks().filter(a=>!scheduled(a));
 return active.map(c=>{
 const list=visible.filter(a=>a.class_id===c.id);
 const done=list.filter(a=>latest(a.id)).length;
 const rows=grades?["Activity","Performance task"].map(kind=>{
 const entries=list.filter(a=>a.kind===kind).map(a=>{
 const s=latest(a.id),r=s&&review(s.id);
 return row(a.title,esc(a.category)+" · "+(s?"Attempt "+s.version:fmt(a.due_at)),!s?"No submission":!r?"Awaiting review":r.score==null?"Not rated":r.score+" / "+a.points,"attemptLog",a.id,"file-text");
 });
 return entries.length?"<h4>"+(kind==="Activity"?"Activities":"Performance tasks")+"</h4>"+entries.join(""):"";
 }).join(""):list.map(task).join("");
 return panel("English "+c.grade+" · "+c.name,(list.length?'<progress aria-label="Submitted work" max="'+list.length+'" value="'+done+'"></progress>':"")+"<p>"+done+" of "+list.length+" submitted</p>"+(rows||empty("No published tasks yet.")));
 }).join("")||empty("No active classes yet.");
}
function statusPanel(teacherView){
 if(teacherView){
  const rows=work().filter(s=>latest(s.assignment_id,s.student_id)?.id===s.id).map(s=>({s,state:review(s.id)&&!s.requested?"Checked":"New"}));
  const tabs=["All","Checked","New"],items=rows.filter(r=>reviewView==="All"||r.state===reviewView);
  return '<div class="record-tabs review-tabs">'+tabs.map(t=>'<button data-action="statusTab" data-value="'+t+'" aria-pressed="'+(t===reviewView)+'">'+t+' · '+rows.filter(r=>t==="All"||r.state===t).length+'</button>').join("")+'</div><input aria-label="Search submissions" id="filter" placeholder="Search by title or name">'+(items.map(r=>response(r.s)).join("")||empty("No matching submissions yet."));
 }
 const tabs=["All","Submitted","To Do","Missed","Late"];
 const rows=[];
 for(const a of tasks().filter(a=>!scheduled(a))){
  if(!teacherView&&studentKind!=="All"&&a.kind!==studentKind)continue;
  const ids=teacherView?data.enrollments.filter(e=>e.class_id===a.class_id).map(e=>e.student_id):[me.id];
  for(const id of ids){
   const s=latest(a.id,id);
   const state=workStatus(a,s,s&&review(s.id));
   rows.push({state,draw:()=>!teacherView?task(a):s?response(s).replace("</strong>"," · "+state+"</strong>"):row(a.title,person(id)+" · "+cname(cls(a.class_id))+" · "+fmt(a.due_at),state,"workStudents",a.id)});
  }
 }
 const items=rows.filter(x=>taskView==="All"||x.state===taskView);
 const kinds=teacherView?"":'<div class="record-tabs kinds">'+["All","Activity","Performance task"].map((k,i)=>'<button data-action="studentKind" data-value="'+k+'" aria-pressed="'+(studentKind===k)+'">'+["All work","Activities","Performance tasks"][i]+'</button>').join("")+'</div>';
 return kinds+'<div class="record-tabs">'+tabs.map(t=>'<button data-action="statusTab" data-value="'+t+'" aria-pressed="'+(t===taskView)+'">'+t+' · '+rows.filter(x=>t==="All"||x.state===t).length+'</button>').join("")+'</div><input aria-label="Search tasks" id="filter" placeholder="Search by title or name">'+(items.map(x=>x.draw()).join("")||empty("No matching work yet."));
}
async function checked(query){
 const {data:result,error}=await query;
 if(error)throw error;
 return result;
}
async function learnerSignIn(lrn,password){
 const {data:tokens,error}=await api.functions.invoke("learner-login",{body:{lrn,password}});
 if(error)throw Error("Check your LRN and password or use your student username.");
 return api.auth.setSession(tokens);
}
function settingsForm(title,fields,saveChanges,room=null){
 show(title,'<form id="setting">'+fields+submit("Save")+'</form>',room);
 const f=modal.querySelector("#setting");
 f.onsubmit=async event=>{
  event.preventDefault();event.stopPropagation();
  if(event.submitter.disabled)return;
  event.submitter.disabled=true;
  try{
   await saveChanges(Object.fromEntries(new FormData(f)));
   modal.close();await load(me.role);render();toast("Saved");
  }catch(e){fail(e.code==="23505"?Error("This LRN is already used in your roster."):e)}
  finally{event.submitter.disabled=false}
 };
 return f;
}
function photoDialog(){
 if(demo||!["teacher","student"].includes(me?.role))return;
 const teacher=me.role==="teacher",owner=me.id;
 return portraitEditor({show,modal,icon,teacher,existing:teacher?me.prefs?.portrait:photoFor(owner),
  loadSource:async()=>{
   const saved=await checked(api.rpc("get_my_portrait_edit"));
   return {...saved,url:saved?.source_path?await resolvePortrait(api,saved.source_path):null};
  },
  save:async ({picture,source,sourceRef,crop,expected})=>{
   if(me?.id!==owner)throw Error("Your session changed. Open your account again.");
   const original=sourceRef||await uploadPortrait(api,owner,source);
   const ref=await uploadPortrait(api,owner,picture);
   if(me?.id!==owner)throw Error("Your session changed. Open your account again.");
   await checked(api.rpc("save_my_portrait_edit",{p_avatar:ref,p_source:original,p_crop:crop,p_expected:expected}));
   // Uploads that are not referenced after a failed or superseded save are collected by the existing R2 cleanup.
  },done:async()=>{await load(me.role);render("Account");toast("Profile picture saved")}});
}
const pushCall=async body=>{
 const result=await api.functions.invoke("wordside-push",{body});
 if(result.error){
  if(body.action==="test"&&result.error.context?.json){
   let details;try{details=await result.error.context.json()}catch{}
   if(typeof details?.error==="string"&&details.error.length<180)throw Error(details.error);
  }
  throw result.error;
 }
 return result.data;
};
async function pushSettings(enable){
 if(window.wordsideAndroid)return mobile.toggle(enable,me.id);
 const id=me.id;
 return pwa.toggle(pushCall,id,enable,()=>me?.id===id);
}
function repairPush(){
 if(!api||demo||!me?.id||window.wordsideAndroid)return;
 const id=me.id;
 void pwa.repair(pushCall,id,()=>me?.id===id&&!!section);
}
function openNotificationPreferences(){return notificationOptions({api,modal,show,me,device:alertsButton(false)})}
function alertsButton(iconsOnly=false){
 if(demo)return "";
 const on=window.wordsideAndroid?localStorage["wordside:alerts"]===me.id:pwa.deviceEnabled(me.id);
 if(iconsOnly)return '<button type="button" class="notice-tool" data-action="notificationPreferences" title="Notification settings" aria-label="Notification settings">'+icon("settings-2",20)+'</button>';
 return btn(on?"Disable device notifications":"Enable device notifications","alerts",on?"off":"on",on?"btn muted-action":"btn success-action","bell")+(on?btn("Send a test notification","testNativePush","","btn","bell"):"");
}
async function teams(id){
 const a=assignment(id);
 if(collaborative(a))return manageTeam(a,{show,api,me,esc,teacher:isTeacher(),closed:a.archived||cls(a.class_id).archived||!!latest(id)?.frozen,submit,checked,refresh:async()=>{
  modal.close();await load(me.role);await studio(assignment(id),isTeacher()?null:latest(id));toast("Team saved");
 }});

 const list=await checked(api.rpc("work_teams",{work_id:id}));
 const groups=new Map();
 for(const row of list)groups.set(row.team_no,[...(groups.get(row.team_no)||[]),esc(row.member_name)]);
 show("Performance task teams",Array.from(groups,([n,names])=>"<p><b>Team "+n+"</b> · "+names.join(", ")+"</p>").join("")||"<p>Individual submission</p>");
}
const WORDSIDE_RELEASE=100;
const releaseSeenKey="wordside:release:seen";
const pendingUpdateKey="wordside:release:pending";
let postponedRelease=0,postponedUntil=0,checkingVersion=false,applyingUpdate=false;
let completedRelease=false;
function readRelease(store,key){
 try{return Number(window[store].getItem(key))||0}catch{return 0}
}
function writeRelease(store,key,value){
 try{window[store].setItem(key,String(value))}catch{}
}
function clearRelease(store,key){
 try{window[store].removeItem(key)}catch{}
}
function recordRunningRelease(){
 if(window.wordsideAndroid)return;
 const seen=readRelease("localStorage",releaseSeenKey),pending=readRelease("sessionStorage",pendingUpdateKey);
 const url=new URL(location.href);
 // The older updater used build=<timestamp>; the new one also records its target.
 completedRelease=(seen>0&&seen<WORDSIDE_RELEASE)||(pending>0&&pending<=WORDSIDE_RELEASE)||(!pending&&url.searchParams.has("build"));
 writeRelease("localStorage",releaseSeenKey,WORDSIDE_RELEASE);
 if(pending&&pending<=WORDSIDE_RELEASE)clearRelease("sessionStorage",pendingUpdateKey);
 if(url.searchParams.has("build")){
  url.searchParams.delete("build");
  history.replaceState(history.state,"",url);
 }
}
recordRunningRelease();
function canOfferUpdate(excludeRelease=false){
 return !document.hidden&&!document.querySelector(".workspace, #answer, #grade")&&
  !Array.from(document.querySelectorAll("dialog[open]")).some(d=>!excludeRelease||d.id!=="release-notice");
}
function releaseDialog(latest,manual=false){
 const newer=latest>WORDSIDE_RELEASE;
 if(document.getElementById("release-notice"))return;
 const notice=document.createElement("dialog");
 notice.id="release-notice";
 notice.setAttribute("aria-labelledby","release-title");
 notice.setAttribute("aria-describedby","release-copy");
 notice.innerHTML='<h2 id="release-title" tabindex="-1" autofocus>'+(newer?"Wordside update available":"Wordside is up to date")+'</h2>'+
  '<p id="release-copy">'+(newer?"Version "+WORDSIDE_RELEASE+" → "+latest+". Get the latest changes without reinstalling.":"You’re running version "+WORDSIDE_RELEASE+". You can reload if something looks outdated.")+'</p>'+
  '<div class="release-actions">'+btn(newer?"Later":"Close","defer")+btn(newer?"Update now":"Reload app","upgrade","","btn primary","refresh-cw")+'</div>';
 notice.onclose=()=>{if(newer&&!applyingUpdate){postponedRelease=latest;postponedUntil=Date.now()+15*60*1000}notice.remove()};
 notice.querySelector('[data-action=defer]').addEventListener("click",e=>{e.stopPropagation();notice.close()});
 notice.querySelector('[data-action=upgrade]').addEventListener("click",e=>{e.stopPropagation();void applyRelease(latest,notice)});
 document.body.append(notice);
 notice.showModal();
}
async function applyRelease(target,notice){
 if(applyingUpdate)return;
 if(!canOfferUpdate(true))return toast("Finish editing before updating.");
 const button=notice.querySelector('[data-action=upgrade]'),copy=notice.querySelector("#release-copy");
 applyingUpdate=true;button.disabled=true;
 const previous=copy.textContent;copy.textContent="Preparing the update…";
 try{
  // Verify that the server is reachable before leaving the current page.
  const latest=await pwa.latestRelease();
  if(latest<target)throw Error("The new version is not ready yet. Try again in a moment.");
  await pwa.prepareUpdate();
  if(!canOfferUpdate(true))throw Error("Finish editing before updating.");
  writeRelease("sessionStorage",pendingUpdateKey,latest);
  const url=new URL(location.href);
  url.searchParams.set("build",String(latest)+"-"+Date.now());
  location.replace(url.href);
 }catch(error){
  applyingUpdate=false;button.disabled=false;copy.textContent=error?.message||previous;
 }
}
async function checkVersion(manual=false){
 if(window.wordsideAndroid)return mobile.updates(manual);
 if(checkingVersion){
  if(manual)setTimeout(()=>checkVersion(true),1000);
  return;
 }
 if(!canOfferUpdate()){if(manual)toast("Finish editing or close the popup before checking for updates.");return;}
 checkingVersion=true;
 try{
  const latest=await pwa.latestRelease();
  if(!canOfferUpdate())return;
  if(latest>WORDSIDE_RELEASE){
   if(manual||latest!==postponedRelease||Date.now()>=postponedUntil)releaseDialog(latest,manual);
   return;
  }
  if(completedRelease){completedRelease=false;toast("Wordside updated to version "+WORDSIDE_RELEASE+".")}
  if(manual)releaseDialog(WORDSIDE_RELEASE,true);
 }catch(e){if(manual)toast("Unable to check for updates. Reconnect, then try again.");}
 finally{checkingVersion=false}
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
  const initials=me.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join("").toUpperCase();
  const photo=me.prefs?.portrait;
  const on=!demo&&localStorage["wordside:alerts"]===me.id;
  const action=(title,description,symbol,name,value="",extra="")=>`<button type="button" class="account-action ${extra}" data-action="${name}" data-value="${value}"><span class="account-action-icon">${icon(symbol,21)}</span><span><strong>${title}</strong><small>${description}</small></span>${icon("chevron-right",17)}</button>`;
  return teacherHeading("Account")+`<div class="account-layout">
    <section class="chapter-card account-summary"><div class="account-avatar"><span class="account-initial" aria-hidden="true">${photo?`<img src="${esc(photo)}" alt="">`:esc(initials)}</span>${demo?"":`<button type="button" class="portrait-upload" data-action="photo" title="Edit profile picture" aria-label="Edit profile picture">${icon("image",19)}</button>`}</div><div class="account-summary-copy"><div class="account-role">Teacher</div><h2>${esc(me.name)}</h2><p>${esc(me.email||"Teacher")}</p></div></section>
    <section class="chapter-card account-details"><h2>Profile details</h2><dl>${details.map(([symbol,label,value])=>`<div><span class="account-detail-icon">${icon(symbol,21)}</span><div><dt>${label}</dt><dd>${esc(value||"Not provided")}</dd></div></div>`).join("")}</dl></section>
    <section class="chapter-card account-settings"><h2>Preferences &amp; security</h2><div class="account-actions">
    ${demo?"":action("Notification settings","Manage in-app and push notifications","settings-2","notificationPreferences")}
    ${action("Check for updates","Check the installed Wordside version","refresh-cw","checkVersion")}
    ${action("View classes","Manage your classrooms","users","nav","Classes")}
    ${demo?"":action("Change password","Update your sign-in password","key-round","password")}
    ${action("Sign out","End this session","log-out","logout")}
    ${demo?"":action("Delete account","Permanently remove your account and associated records","trash-2","closeTeacher","","account-delete")}</div></section></div>`;
}
function teacherContent() {
  if (section === "Overview") return dashboard();
  if (section === "Resource Library") {
    const files = course
      .libraryFiles()
      .filter(
        ({ file }) =>
          !(me.prefs?.archived||[]).includes(file.path),
      );
    return (
      teacherHeading(section) +
      `<div class="chapter-toolbar">${btn("Archived files", "libraryArchive", "", "btn action-warning", "archive")}</div><div class="resource-list">${files.map(({ assignment, file, index }) => `<section class="chapter-card resource-row"><span class="chapter-symbol">${icon(file.type.startsWith("image/") ? "image" : "file-text", 23)}</span><div class="resource-meta"><h2>${esc(file.name)}</h2><p>${esc(assignment.title)} · ${cname(cls(assignment.class_id))}</p></div><div class="resource-actions">${btn("Open", "material", assignment.id + ":" + index, "btn action-view", "eye")}${btn("Archive", "archiveMaterial", file.path, "btn action-warning", "archive")}${btn("Delete", "deleteMaterial", assignment.id + ":" + index, "btn action-danger", "trash-2")}</div></section>`).join("") || teacherEmpty("library", "No materials yet", "Files attached to your activities and performance tasks appear here.")}</div>`
    );
  }
  if (section === "Account") return teacherProfile();
  if (section === "Archive") {
    const classes = data.classes.filter(c=>c.archived);
    const work = data.assignments.filter(a=>a.archived);
    const groups = [
      ["Classes", classes], ["Activities", work.filter(a=>a.kind==="Activity")],
      ["Performance Tasks", work.filter(a=>a.kind==="Performance task")]
    ];
    const total = classes.length + work.length;
    const filters = ["All", ...groups.map(([label])=>label)].map((label,i)=>
      `<button type="button" data-archive-filter="${i}" aria-pressed="${i===archiveFilter}">${label} <span>${i?groups[i-1][1].length:total}</span></button>`).join("");
    const cards = groups.map(([label,items],i)=>{
      if (!items.length || (archiveFilter && archiveFilter!==i+1)) return "";
      const list = i===0 ? `<div class="chapter-grid class-grid">${items.map(ledger.card).join("")}</div>` :
        `<div class="archived-work">${items.map(a=>row(a.title,cname(cls(a.class_id)),"Archived","task",a.id,"archive")).join("")}</div>`;
      return `<div class="archive-group"><h2>${label}</h2>${list}</div>`;
    }).join("");
    const category = archiveFilter ? groups[archiveFilter-1][0].toLowerCase() : "items";
    return teacherHeading(section, total+" "+(total===1?"item":"items")) +
      `<div class="archive-filters" role="group" aria-label="Filter archive">${filters}</div>` +
      (cards || teacherEmpty("archive","No archived "+category,"Archived "+category+" will appear here."));
  }
  if (section === "Classes") {
    const classes=data.classes.filter(c=>!c.archived);
    return teacherHeading(section,classes.length+(classes.length===1?" class":" classes")) +
      `<div class="chapter-toolbar">${btn("Create class","class","","btn primary","plus")}</div>` +
      (classes.length ? `<div class="chapter-grid class-grid">${classes.map(ledger.card).join("")}</div>` :
        teacherEmpty("school","Your first class starts here","Create a class to organize learners and publish classwork."));
  }
  if (["Activities", "Performance Tasks"].includes(section)) {
    const items = groupWork(tasks().filter(a=>a.kind===(section==="Activities"?"Activity":"Performance task")));
    return (
      teacherHeading(section, `${items.length} ${"total"}`) +
      `<div class="work-controls"><input type="search" id="work-search" aria-label="Search work" placeholder="Search title or instructions"><select id="work-state" aria-label="Publication status"><option value="">All posts</option><option value="posted">Published</option><option value="scheduled">Scheduled</option></select><select id="work-sort" aria-label="Sort work"><option value="newest">Newest</option><option value="name">Name A–Z</option><option value="due">Deadline</option></select>
       ${btn(section==="Activities"?"Create activity":"Create performance task","new","","btn primary panel-create","plus")}</div><p hidden id="no-matches">No matching work.</p>` +
      (items.length
        ? `<div class="chapter-grid task-grid">${items.map(group=>{const a=group[0];return `<section class="chapter-card assessment-card" data-room="${group.map(t=>t.class_id).join(",")}" data-work-ids="${group.map(t=>t.id).join(",")}" data-assessment="${esc(a.id)}"><div class="assessment-top">${skyArt(a.design_icon??(a.kind==="Activity"?1:2))}<span>${esc(a.kind)}${collaborative(a)?" · "+modes[a.team_mode]:""}</span></div><h2><button type="button" data-action="task" data-value="${esc(a.id)}" class="assessment-link">${esc(a.title)}</button></h2><p>${scheduled(a) ? "Scheduled · " + fmt(a.publish_at) + "<br>" : ""}${a.kind === "Activity" ? esc(a.category) + " · " : ""}${group.map(t=>cname(cls(t.class_id))).join(" · ")}</p><div class="assessment-foot"><span>${icon("calendar-days", 16)} ${fmt(a.due_at)}</span>${tool("Open classwork", "task", a.id, "arrow-right")}</div></section>`}).join("")}</div>`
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
    const waiting = pendingReviewRows(data);
    return (
      teacherHeading(section, `${waiting.length} to review`) +
      `<div class="chapter-summary">${icon("inbox", 22)} <strong>${waiting.length}</strong> awaiting feedback <span>·</span> ${submissions.length} total</div>` +
      '<section class="chapter-card">'+statusPanel(true)+'</section>'
    );
  }
  if (section === "Class Record")
    return teacherHeading(section) + ledger.record();
  const notes = data.journal.filter((j) => j.section === section);
  const add = btn("New entry", "note", "", "btn primary", "plus");
  return (
    teacherHeading(
      section,
      `${notes.length} ${notes.length === 1 ? "entry" : "entries"}`,
    ) +
    (section==="Competencies"?'<div id="progress-panel"></div><h2>Competency library</h2>':`<div class="chapter-toolbar">${add}</div>`) +
    (notes.length
      ? `<div class="chapter-grid note-grid">${notes.map((n) => `<button class="chapter-card note-card" data-action="note" data-value="${esc(n.id)}"><span class="chapter-symbol small">${icon(section === "Competencies" ? "target" : "book-open", 20)}</span><h2>${esc(n.title)}</h2><p>${esc(n.body.slice(0, 160))}</p><span class="note-open">Open entry ${icon("arrow-right", 16)}</span></button>`).join("")}</div>`
      : teacherEmpty(
          "book-open",
          "Start your collection",
          "Add notes and ideas to build your teaching collection.",
        ))
  );
}
function content() {
  if (isTeacher()) return teacherContent();
  if (!section || ["Overview", "Home"].includes(section)) return dashboard();
  if(section==="Account"&&me.role==="student")return studentProfile();
  if (section === "Account")
    return panel(
      me.name,
      `<p>${esc(me.role)} account</p>${!demo&&me.role==="student"?(photoFor(me.id)?'<img class="crop" src="'+esc(photoFor(me.id))+'" alt="Profile picture">'+btn("Remove picture","removePhoto"):"")+btn("Choose profile picture","photo")+btn("Notification settings","notificationPreferences","","btn","settings-2"):""}<div class="row">${!demo && me.role==="teacher" ? btn("Change password", "password") : ""}${btn("Sign out", "logout", "", "btn primary")}</div>`,
    );
  if (section === "Administration")
    return panel(
      "Approved teacher invitations",
      `<p>Send an invitation only to an approved teacher’s email.</p><form id="teacher">${field("Full name", "name") + field("Email", "email", "email") + submit("Approve and send invitation")}</form>`,
    );
  if(me.role==="student"&&section==="Grades")return learnerRecords(true);
  if (section === "Tasks")
    return panel(section,statusPanel(false));
  if(section==="Academic Progress")return panel(section,progressRows(data,"active").filter(r=>r.learner===me.id).map(r=>`<details class="output-box"><summary>${esc(r.skill)} · ${esc(r.room.name)} · ${r.percent==null?"Pending":Math.round(r.percent)+"%"}</summary>${r.note?"<p>"+esc(r.note.level)+" · "+esc(r.note.reason)+"</p>":""}${r.items.map(({a})=>task(a)).join("")}</details>`).join("")||empty("No competencies linked yet."))+panel("Classwork",tasks().map(task).join(""));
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
      ? panel("Month calendar",'<div id="student-calendar">'+calendarMarkup(studentCalendarDay,studentCalendarRoom)+'</div>')
      : "") +
    panel(
      section === "Calendar" ? "Reminders" : section,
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

let archiveFilter=0;
function mountTools(){
 if(section==="Class Record")setClassColor($(".library .content"),cls($("#record-room")?.value));
 if(section==="Archive"){
   const filters=$(".archive-filters");
   if(filters)filters.onclick=e=>{
     const button=e.target.closest("[data-archive-filter]");
     if(!button)return;
     archiveFilter=Number(button.dataset.archiveFilter);
     $(".library .content").innerHTML=content();
     mountTools();
     $(".archive-filters [aria-pressed=true]").focus({preventScroll:true});
   };
 }
 decorateTeacher($(".dash.teacher.library"),teacher.indexOf(section));
 tracker($("#progress-panel"),{data,esc,btn,submit,api,demo,show,fail,refresh:async()=>{modal.close();await load(me.role);render();toast("Links saved")}});
 if(!$("#work-search"))return;
 const cards=Array.from(document.querySelectorAll(".task-grid [data-room]"));
 function apply(){
  const q=$("#work-search").value.trim().toLowerCase(),state=$("#work-state").value,sort=$("#work-sort").value;
  cards.forEach(card=>{
   const a=assignment(card.dataset.assessment);
   const searchable=(card.textContent+" "+a.prompt+" "+a.competency).toLowerCase();
   card.hidden=!searchable.includes(q)||!!state&&(scheduled(a)!==(state==="scheduled"));
  });
  if(cards.length)cards.slice().sort((x,y)=>{
   const a=assignment(x.dataset.assessment),b=assignment(y.dataset.assessment);
   return sort==="name"?a.title.localeCompare(b.title):sort==="due"?Date.parse(a.due_at)-Date.parse(b.due_at):Date.parse(b.created_at)-Date.parse(a.created_at);
  }).forEach(card=>card.parentElement.append(card));
  $("#no-matches").hidden=!cards.length||cards.some(c=>!c.hidden);
 }
 for(const id of ["work-search","work-state","work-sort"]){const el=$("#"+id);el.addEventListener("input",apply);el.addEventListener("change",apply)}
 apply();
}
async function revealPanel(container) {
  const ghost = container.firstElementChild;
  // A newer navigation replaces the entire container and cancels its animation.
  const motion = ghost.getAnimations().map((animation) => animation.finished);
  await Promise.allSettled(motion);
  if (!container.isConnected || ghost !== container.firstElementChild) return;
  try {
    container.innerHTML = content();
    mountTools();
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
  if(me?.id){mobile.signedIn(me.id);setTimeout(repairPush,0);}
  if(next!=="Archive")archiveFilter=0;
  if($("#answer")&&me)try{sessionStorage.removeItem("wordside-open:"+me.id)}catch{}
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
      isTeacher()&&n==="Submissions"?submissionNav(n,"navitem "+(section===n?"active":""),symbols[i]):btn(
        n,
        "nav",
        n,
        "navitem " + (section === n ? "active" : ""),
        t
          ? symbols[i]
          : [
              "house",
              "clipboard-list",
              "file-text",
              "message-square",
              "chart-no-axes-column",
              "calendar-days",
              "circle-user-round",
            ][i],
      ),
    )
    .join("");
  if (isTeacher()) {
    page.innerHTML = `<div class="dash teacher library"><aside aria-label="Teacher navigation"><button type="button" class="teacher-dismiss" aria-label="Close navigation">${icon("x",22)}</button><button class="brand" data-screen="0"><img src="./assets/sky/owl.webp" alt="">Wordside</button>
    <div class="nav-group">Workspace</div>${nav}</aside>
    <dialog id="teacher-menu" aria-label="Teacher navigation"></dialog>
    <div class="body"><header class="mast"><button type="button" class="teacher-toggle" aria-label="Open navigation" aria-controls="teacher-menu" aria-expanded="false" aria-haspopup="dialog">${icon("menu",24)}</button><strong>${esc(section)}</strong>
    <div class="user">${demo ? "<small>Local demo</small>" : ""}
    <span class="teacher-create">${mobileCreate()}</span>${notices.bell()}<button class="profile" data-action="profile" aria-haspopup="dialog" aria-label="Open account"><span class="avatar">${me.prefs?.portrait ? `<img src="${esc(me.prefs?.portrait)}" alt="">` : esc(me.name.slice(0, 1))}</span><span>${esc(me.name)}<small>Teacher</small></span></button>
    </div></header><div class="content" ${shimmer ? 'aria-busy="true"' : ""}>${shimmer ? panelSkeleton(section) : content()}</div></div></div>`;
    bindTeacherMenu($(".library"));
    if (shimmer) { decorateTeacher($(".library"),teacher.indexOf(section)); revealPanel($(".library .content")); } else mountTools();
    scrollTo(0, 0);
    return;
  }
  if(!t)return studentShell(nav);
  page.innerHTML = `<div class="dash ${t ? "teacher" : "student"}">${t ? "<aside>" + brand + nav + "</aside>" : ""}<div class="body"><header class="mast">${t ? btn("Menu", "drawer", "", "plain", "menu") : ""}${brand}${t ? "<strong>" + esc(section) + "</strong>" : "<nav>" + nav + "</nav>"}<div class="user">${demo ? "<small>Local demo</small>" : ""}${notices.bell()}${btn("Refresh", "refresh", "", "plain") + (photoFor(me.id)?'<button class="avatar" aria-label="Account" data-action="nav" data-value="Account"><img class="learner-photo" alt="" src="'+esc(photoFor(me.id))+'"></button>':btn(me.name.slice(0, 1), "nav", "Account", "avatar")) + btn("Sign out", "logout", "", "plain")}</div></header><div class="content">${content()}</div></div></div>`;
  scrollTo(0, 0);
}
function create(
  kind = section === "Activities"
    ? "Activity"
    : section === "Performance Tasks"
      ? "Performance task"
      : "",
) {
  if (!data.classes.some((c) => !c.archived)) return openClass(true, kind);
  course.compose(kind);
}
function openClass(resume = false, kind = "") {
  show(
    "Create class",
    `${resume ? "<p>Create a class first, then continue to your task.</p>" : ""}
    <form id="classes" data-resume="${resume}" data-kind="${kind}">
    <h3 class="form-part"><span>1</span> Class details</h3>
    ${field("Section", "name", "text", 'maxlength="100" autofocus placeholder="Dahlia"') + field("Grade", "grade", "number", 'min="1" max="12"')}

    ${field("School year", "year", "text", 'minlength="4" maxlength="20" placeholder="2026–27"')}
    ${ledger.covers({})}<div class="dialog-actions">${btn("Cancel", "close") + submit("Create class")}</div></form>`,
  );
}
async function studio(a,s){
 let teamNote="",peers="",canSend=true;
 if(!demo&&collaborative(a)){
  let label="Manage teams";
  let note=a.team_mode==="group"&&a.student_formed?"Students form their own groups and choose their leader. Only the leader submits and rates participation.":"Only the designated "+(a.team_mode==="class"?"class representative":"leader")+" submits. The teacher can adjust individual marks.";
  if(!isTeacher()){
   const target=$(".content");
   const marker=document.createElement("p");
   marker.textContent="Checking your team…";
   target.replaceChildren(marker);
   let team;
   try{team=await checked(api.rpc("team_roster",{work_id:a.id}))}
   catch(error){if(marker.isConnected){render();fail(error)}return}
   if(!marker.isConnected)return;
   const mine=team.find(m=>m.member===me.id),lead=team.find(m=>m.leads),flexible=a.team_mode==="group"&&a.student_formed;
   canSend=!!mine?.leads||(!mine?.num&&a.student_formed&&!flexible);
   if(!mine?.num&&canSend)peers=peerPicker(a,team,me.id,esc);
   label=mine?.num?(mine.leads&&team.length>1&&a.team_mode!=="pair"?"Team & ratings":flexible&&!lead?"Choose leader / view team":"View team"):a.student_formed?(flexible?"Create group":"Choose teammates"):"Team details";
   note=mine?.num?(flexible&&!lead?"Choose a group leader before submitting.":canSend?"You submit for everyone.":lead?esc(lead.display_name)+" submits for everyone.":"Ask your teacher to select a new leader."):a.student_formed?"Choose available classmates before submitting.":"Ask your teacher about your team placement.";

  }
  teamNote='<p><b>'+modes[a.team_mode]+'</b> · '+note+'</p>'+(isTeacher()&&s?'<div class="review-team-members" data-review-team role="status">Loading team members…</div>':peers?'':btn(label,"teams",a.id));
 }

  const t = isTeacher(),
    r = s && review(s.id),
    closed = a.archived||cls(a.class_id).archived||!!s?.frozen||!!(s&&latest(a.id,s.student_id)?.id!==s.id);
  const editable =
    canSend && !t && !closed && (!s || (r?.revise && latest(a.id)?.id === s.id));
  const answer = localStorage.getItem(key(a.id)) ?? s?.body ?? "";
  const multi = a.questions?.length > 0;
  const filesOnly = !multi && a.kind === "Performance task";
  let values = s?.answers || [];
  if (multi && editable && localStorage.getItem(key(a.id))) {
    try {
      values = JSON.parse(localStorage.getItem(key(a.id)));
    } catch {}
  }
  const cleared=!t&&!s&&clearedAttempt(a.id);
  const instructions = panel(
    a.title,
    `${cleared?'<div class="cleared-notice"><strong>Submission cleared</strong><p>Reason: '+esc(cleared.cleared)+'</p><small>Open a new attempt when you are ready. For shared work, one authorized member sends it for the team.</small></div>':""}${teamNote || (a.team_size>1&&!demo?((t&&s)?"":btn("View team members","teams",a.id))+"<p>One person submits for the team. Feedback and scores are shared.</p>":"")}<small>${a.kind === "Activity" ? esc(a.category) : "Performance task"} · ${a.points} points · Attachments ${a.require_output?"required":"optional"} · Due ${fmt(a.due_at)}</small>${a.competency ? "<p><strong>Competency</strong> · " + esc(a.competency) + "</p>" : ""}<p class="prose">${esc(a.prompt)}</p>${a.passage && !(t&&s) ? quickIcon("Decrease reading size","size","minus","-1") + quickIcon("Increase reading size","size","plus","1") + '<article class="prose">' + course.prose(a.passage) + "</article>" : ""}${t&&s?"":course.materials(a)}${multi && t && !s ? course.answers(a) : ""}`,
  );
  const submitted = s
    ? panel(
        "Response · " + s.version,
        `${s.auto_count?"<p>Automatically checked · "+s.auto_correct+" of "+s.auto_count+" correct</p>":""}${s.requested?"<p>Resubmission requested · Awaiting teacher decision</p>":a.allow_retry!==false&&canSend&&!demo&&!t&&!closed&&!editable&&latest(a.id)?.id===s.id?btn("Request resubmission","requestRevision",s.id,"btn","undo-2"):""}<b>${person(s.student_id)}</b><small>${fmt(s.created_at)}</small>${(s.outputs||[]).length?'<div class="submission-attachments"><h4>Submitted attachments</h4>'+s.outputs.map((file,i)=>'<div class="submission-file"><div class="submission-file-heading"><strong>'+esc(file.name)+'</strong>'+btn("View","output",s.id+":"+i,"btn action-view","eye")+'</div>'+((t&&api&&/\.(jpe?g|png|webp)$/i.test(file.name))?'<div class="submission-image-preview" data-output-preview="'+i+'"></div>':"")+'</div>').join("")+'</div>':""}${multi ? course.answers(a, s.answers) : `<article class="prose">${esc(s.body)}</article>`}`,
      )
    : "";
  const responsePanel=t&&s?submitted.replace('<section>','<section class="response-panel">').replace("</h3>",(a.passage||a.attachments?.length?btn("Show passage","showPassage",a.id,"btn show-passage","book-open"):"")+"</h3>"):submitted;
  const feedback = r
    ? panel(
        "Feedback · " + (r.score==null?"Not rated":r.score + "/" + a.points),
        `<p class="prose">${esc(r.feedback)}</p>${(r.annotations||[]).map((n,i)=>typeof n==="string"&&n?"<p><b>"+(multi?"Answer "+(i+1):"Written response")+"</b> · "+esc(n)+"</p>":"").join("")}${r.adjustment_note?"<p>Individual mark · "+esc(r.adjustment_note)+"</p>":""}${r.revise ? "Revision requested" : ""}`,
      )
    : "";
  const editor = editable
    ? panel(
        filesOnly ? "Your output" : a.category === "Writing" ? "Writing Studio" : "Your answer",
        `<form id="answer" data-id="${a.id}">${filesOnly ? "" : multi ? course.answers(a, values, true) : area("Response", "body", answer,'maxlength="50000"')}${filesOnly ? "" : '<small id="count"></small>'}${peers}${filePicker(filesOnly?{...a,require_output:true}:a)}<div class="row">${filesOnly?"":quickIcon("Save draft","draft","save",a.id)}${submit(s ? "Submit revision" : "Submit")}</div></form>`,
      )
    : "";
  const grading =
    t && s && (!r||!demo) && !closed && (!s.sender||s.sender===s.student_id)
      ? panel(
          r?"Update score and feedback":"Evaluate",
          `<form id="grade" data-id="${s.id}">${field("Score out of " + a.points, "score", "number", `min="0" max="${a.points}" value="${r?.team_base??r?.score??""}"`) + markSheet(a,r,esc)+ feedbackPicker(esc)+area("Feedback", "feedback", r?.feedback||"", 'required maxlength="8000"')}${annotate(s,a,r,esc)}<div class="review-actions">${!demo?toolsForReview().clearButton(a,s):""}<label class="allow-resubmission" ${a.allow_retry===false?"hidden":""}><input type="checkbox" name="revise" ${r?.revise?"checked":""}><span>${s.requested?"Approve resubmission":"Allow resubmission"}</span></label></div>${s.requested?"<small>Leave unchecked to decline the request.</small>":""}${submit("Publish feedback")}</form>`,
        )
      : "";
  const list =
    t && !s
      ? panel(
          "Submissions",
          data.submissions
            .filter((x) => x.assignment_id === a.id&&(!x.sender||x.sender===x.student_id))
            .map(response)
            .join("") || empty("No responses yet."),
        )
      : "";
  $(".content").innerHTML =
    `<div class="workhead">${t?btn("Back", "nav", section, "plain", "arrow-left"):quickIcon("Back to "+section,"nav","arrow-left",section)}<h1>${t ? (s ? "Check submission" : esc(a.kind)) : a.kind === "Performance task" ? "Performance task" : a.category + " Studio"}</h1>${t&&!s?tool("Preview","previewWork",a.id,"eye")+tool("Students","workStudents",a.id,"users"):""}${t&&!s&&!demo&&!cls(a.class_id).archived?btn(a.archived?"Reopen missing only":"Archive","archiveWork",a.id):""}${t && !s && !closed ? tool("Delete classwork", "discardTask", a.id, "trash-2") : ""}</div><div class="workspace"><div>${instructions}${responsePanel}<div id="image-reviews"></div></div><div>${feedback}${grading}${t&&s&&!closed&&!demo?toolsForReview().controls(a,s,r,!grading):""}${editor}${list}${(t?data.cleared||[]:[]).filter(x=>x.assignment_id===a.id&&(!s||x.student_id===s.student_id)).map(x=>"<p>Cleared · "+person(x.student_id)+" · v"+x.version+" · "+esc(x.cleared)+" · "+fmt(x.cleared_at)+"</p>").join("")}</div></div>`;
  if(me.role==="student")applyStudentTheme($(".sky-student"),studentThemeRoom(a.class_id));
  course.hydrate($(".content"),a);
  const teamHost=$("[data-review-team]");
  if(teamHost&&s&&api){
    const sender=s.sender||s.student_id;
    const submittedMembers=data.submissions.filter(b=>b.assignment_id===a.id&&b.version===s.version&&(b.sender||b.student_id)===sender);
    const drawTeam=members=>{
      if(!teamHost.isConnected)return;
      if(!members.length){teamHost.textContent="No recorded team members for this submission.";return}
      teamHost.removeAttribute("role");
      teamHost.innerHTML='<strong>Team members</strong><ul>'+members.slice().sort((x,y)=>Number(y.member===sender)-Number(x.member===sender)||String(x.display_name).localeCompare(String(y.display_name))).map(m=>'<li>'+esc(m.display_name)+(m.member===sender?' <span class="team-leader">Submitting leader</span>':"")+'</li>').join("")+'</ul>';
    };
    if(submittedMembers.length>1)drawTeam([...new Set(submittedMembers.map(b=>b.student_id))].map(member=>({member,display_name:data.profiles.find(p=>p.id===member)?.name||"Learner"})));
    else api.rpc("team_roster",{work_id:a.id}).then(({data:rows,error})=>{
      if(!teamHost.isConnected)return;
      if(error){teamHost.textContent="Team members could not be loaded.";return}
      const leader=rows?.find(m=>m.member===sender&&m.num);
      drawTeam(leader?rows.filter(m=>m.num===leader.num):[]);
    }).catch(()=>{if(teamHost.isConnected)teamHost.textContent="Team members could not be loaded."});
  }
  if(t&&s&&api)document.querySelectorAll("[data-output-preview]").forEach(host=>mountOutput(host,api,s.outputs[Number(host.dataset.outputPreview)]));

  if($("#grade")){bindMarks($("#grade"));bindFeedback($("#grade"))}
  if(s?.outputs?.length&&api)reviewImages($("#image-reviews"),s,r,api,!!$("#grade"));
  if (editable){
   if(!filesOnly)count();
   bindFiles($("#answer"),key(a.id));paginate($("#answer"),key(a.id));
   try{sessionStorage.setItem("wordside-open:"+me.id,a.id)}catch{}
  }
  scrollTo(0, 0);
}
function responseValues() {
  const f = $("#answer"),
    a = assignment(f.dataset.id),
    fields = new FormData(f);
  return (a.questions || []).map((_, i) => fields.get("q" + i) || "");
}
function count() {
  const values = responseValues();
  const v = values.length ? values.join(" ") : $("#answer textarea").value;
  $("#count").textContent = (v.match(/\S+/g) || []).length + " words";
}
function draft() {
  if(!$("#answer #count"))return;
  const id = $("#answer").dataset.id;
  const values = responseValues();
  localStorage.setItem(
    key(id),
    values.length ? JSON.stringify(values) : $("#answer textarea").value,
  );
  count();
  $("#count").textContent += " · Saved on this device";
}
function fail(error) {
  const msg = /^(Enter four distinct|Complete each rubric|Please shorten the rubric|Check the point total and rubric|Questions changed|Point totals|Assessment already answered|Refresh and check|Wait for draft|Attach the required|Enter a response|Offline[.]|Sign in to upload|Select a classmate|Choose fewer|Upload failed|Submission unconfirmed)/.test(error?.message)?error.message:friendly(error);
  if (modal.open) modal.querySelector("[role=alert]").textContent = msg;
  else toast(msg);
}
function markLoginError(form,...names){
  for(const name of names)form.elements.namedItem(name).setAttribute("aria-invalid","true");
}
function clearLoginError(form){
  for(const input of form.querySelectorAll('input[aria-invalid="true"]'))input.removeAttribute("aria-invalid");
}
function loginFields(error){
  const message=error?.message||"";
  if(error?.code==="invalid_credentials"||/invalid login credentials|invalid_credentials|^Check your LRN and password/i.test(message))return ["username","password"];
  if(error?.code==="email_address_invalid"||/invalid email|^Enter a complete 12-digit LRN/i.test(message))return ["username"];
  if(error?.code==="invalid_password"||/^incorrect password/i.test(message))return ["password"];
  return [];
}
document.addEventListener("invalid",e=>{
  if(e.target.matches("#login input"))markLoginError(e.target.form,e.target.name);
},true);
document.oninput = (e) => {
  if(e.target.matches('#login input[aria-invalid="true"]')){
    const form=e.target.form;
    if(form.dataset.pairError)clearLoginError(form);
    else e.target.removeAttribute("aria-invalid");
    delete form.dataset.pairError;
    const alert=modal.querySelector('[role="alert"]');
    if(alert)alert.textContent="";
  }
  if (e.target.matches("#signup [name=password]"))
    updateConfirmation(e.target.form);
  if (e.target.matches("#answer textarea,#answer input")) {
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
const password=(mode="verify")=>{if(mode!=="forgot"&&(demo||me?.role!=="teacher"))return;return passwordControls({api,modal,show,icon,role:me?.role},mode);};
const reset=()=>password("forgot");
function classroomRetry(){
  show("Classroom unavailable","<p>We couldn’t load your classroom. Retry with your saved session or sign out.</p>"+btn("Retry","onlineRetry")+btn("Sign out","logout"));
}
async function signOut() {
 clearPortraitCache();
  if(api&&me&&localStorage["wordside:alerts"]===me.id)await pushSettings(false).catch(()=>localStorage.removeItem("wordside:alerts"));
  if (api) {
    const { error } = await api.auth.signOut({ scope: "local" });
    if (error) throw error;
  }
  modal.close();
  landing();
}
function expandFrom(source,open,target){
 if(!source||reducedMotion.matches||!source.isConnected){open();return}
 const before=source.getBoundingClientRect();
 open();
 const end=target();if(!end||!end.animate)return;
 const after=end.getBoundingClientRect();
 if(!after.width||!after.height)return;
 end.animate([{transformOrigin:"0 0",transform:`translate(${before.x-after.x}px,${before.y-after.y}px) scale(${before.width/after.width},${before.height/after.height})`,opacity:.35,borderRadius:"24px"},{transformOrigin:"0 0",transform:"none",opacity:1}],{duration:350,easing:"cubic-bezier(.2,.8,.2,1)"});
}
function linkedWork(a){
 return groupWork(data.assignments.filter(x=>!!x.archived===!!a.archived&&!!cls(x.class_id)?.archived===!!cls(a.class_id)?.archived)).find(rows=>rows.some(x=>x.id===a.id))||[a];
}
function publishedDetails(rows){
 const a=rows[0];if(!a)return;
 const closed=a.archived||cls(a.class_id)?.archived,ids=rows.map(x=>x.id).join(",");
 const counts={Submitted:0,"To Do":0,Missed:0,Late:0};
 for(const x of rows)for(const e of data.enrollments.filter(e=>e.class_id===x.class_id)){
  const s=latest(x.id,e.student_id);if(!scheduled(x))counts[workStatus(x,s,s&&review(s.id))]++;
 }
 const actions=x=>!cls(x.class_id)?.archived?
  (x.archived?btn("Restore","restoreLinked",x.id,"btn success-action")+btn("Remove student files","cleanupOutputs",x.id,"btn danger-action","trash-2"):btn("Edit","editWork",x.id,"btn edit-action","pencil")+btn("Archive","archiveLinked",x.id,"btn muted-action","archive"))+btn("Delete","deleteLinked",x.id,"btn danger-action","trash-2"):"";
 show(a.title,'<div class="published-meta"><span>'+esc(closed?"Archived":scheduled(a)?"Scheduled":"Published")+'</span><span>'+a.points+' points</span><span>'+esc(a.kind)+'</span></div><p>Deadline · '+fmt(a.due_at)+'</p><div class="published-counts">'+Object.entries(counts).map(([k,n])=>'<span><b>'+n+'</b>'+k+'</span>').join("")+'</div><p class="prose">'+esc(a.prompt)+'</p>'+(a.passage?'<details><summary>Reading passage</summary><article class="prose">'+course.prose(a.passage)+'</article></details>':"")+course.materials(a)+(a.questions?.length?'<details><summary>'+a.questions.length+' questions</summary>'+course.answers(a)+'</details>':"")+
 '<h3>Linked sections</h3>'+rows.map(x=>'<section class="linked-section"><strong>'+cname(cls(x.class_id))+'</strong><div class="row">'+btn("Preview","previewWork",x.id,"btn","eye")+btn("Students","workStudents",x.id,"btn","users")+btn("Submissions","openPublished",x.id,"btn","inbox")+(collaborative(x)?btn("Teams","teams",x.id):"")+'</div><div class="row">'+actions(x)+'</div></section>').join("")+
 '<div class="row">'+(!closed?btn("Duplicate","copyWork",a.id,"btn success-action","copy"):"")+(rows.length>1&&!cls(a.class_id)?.archived?(closed?btn("Restore all","restoreLinked",ids,"btn success-action"):btn("Edit all sections","editWork",ids,"btn edit-action")+btn("Archive all","archiveLinked",ids,"btn muted-action"))+btn("Delete all sections","deleteLinked",ids,"btn danger-action"):"")+'</div>');
 course.hydrate(modal,a);
}
function assessmentPopup(id,preview){
 const a=assignment(id);if(!a)return;
 const members=data.enrollments.filter(e=>e.class_id===a.class_id);
 const info=`${collaborative(a)&&!preview?btn("Manage teams","teams",id):""}<p>${cname(cls(a.class_id))} · ${a.points} points · Attachments ${a.require_output?"required":"optional"} · Due ${fmt(a.due_at)}</p>`;
 show(preview?"Student preview":"Students",`<h3>${esc(a.title)}</h3>`+info+(preview?
 `<p class="prose">${esc(a.prompt)}</p><article class="prose">${course.prose(a.passage||"")}</article>${course.materials(a)}<div class="preview-sheet">${a.questions?.length?course.answers(a,[],true):'<textarea aria-label="Response" placeholder="Your response"></textarea>'}</div>`:
 members.map(e=>{const last=latest(id,e.student_id),r=last&&review(last.id);return `<div class="member-line"><strong>${person(e.student_id)}</strong><span>${r?r.revise?"Revision requested":(r.score==null?"Not rated":r.score+"/"+a.points)+" · "+workStatus(a,last,r):scheduled(a)?"Scheduled":workStatus(a,last,r)}</span>${last?tool("Review submission","reviewWork",last.id,"eye"):""}${last&&!demo&&!a.archived&&!cls(a.class_id)?.archived&&!last.frozen?tool("Clear submission","clearAttempt",last.id,"trash-2"):""}</div>`}).join("")||picture(1)+"No students enrolled."));
 if(preview)course.hydrate(modal,a);
}
document.onclick = async (e) => {
  if(!e.target.closest("button,input,select,textarea,a")&&e.target.closest(".assessment-card")){e.target.closest(".assessment-card").querySelector(".assessment-link").click();return}
  const b = e.target.closest("button");
  if (!b || (b.type === "submit" && b.form)) return;
  const { action, value: v, screen } = b.dataset;
  const waiting = ["refresh", "logout", "demo"].includes(action)||(action==="nav"&&v==="Submissions"&&section&&me?.role==="teacher"&&!!api);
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
            "Classwork",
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
    if (action === "cancel-google-registration") {
      const {error}=await api.auth.signOut({scope:"local"}); if(error)throw error; modal.close(); return;
    }
    if (action === "google-login" || action === "google-signup") {
      if (!api || b.disabled) return;
      const alert = modal.querySelector('[role="alert"]');
      alert.textContent = "";
      b.disabled = true;
      b.querySelector("span").textContent = "Connecting to Google…";
      try {
        if (!navigator.onLine) throw new Error("network");
        const { data: oauth, error } = await api.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: window.wordsideAndroid?"com.wordside.app://auth/callback":new URL(".", location.href).href,
            queryParams: { prompt: "select_account" },
            skipBrowserRedirect: true
          }
        });
        if (error || !oauth?.url) throw error || new Error("Google Sign-In unavailable");
        try { sessionStorage.setItem("wordside:google-return", action==="google-signup"?"signup":"login"); } catch {}
        if(window.wordsideAndroid){await window.wordsideAndroid.Browser.open({url:oauth.url}); b.disabled=false;b.querySelector("span").textContent="Continue with Google";return} location.assign(oauth.url);
      } catch (error) {
        b.disabled = false;
        b.querySelector("span").textContent = "Continue with Google";
        alert.textContent = navigator.onLine
          ? "Google Sign-In could not start. Try again or sign in with your password."
          : "You are offline. Reconnect and try again.";
      }
      return;
    }
    if (action === "signup") return login("signup");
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
    if (action === "entry") return login();
    if (action === "demo") {
      classroomLoading(v);
      await load(v);
      modal.close();
      render("");
    }
    if (action === "forgot") return reset();
    if (action === "password") password();
    if (action === "close") return modal.classList.contains("chooser")?chooserMotion(true):modal.close();
    if (action === "theme") {
      return;
    }
    if(action==="nav"&&v==="Submissions"&&isTeacher())reviewView="New";
    if(action==="nav"&&v==="Tasks"&&me.role==="student"){studentKind="All";taskView="All"}
    if(action==="openStudio"&&me.role==="student"){
      const i=Number(v);
      const rows=tasks().filter(a=>!scheduled(a)&&studioGroups.findIndex(g=>g[2].includes(a.category))===i);
      return show(studioGroups[i][0],'<div class="studio-task-list">'+(rows.map(a=>task(a)).join("")||empty("No assigned work in this studio yet."))+'</div>');
    }
    if(action==="attemptLog"&&me.role==="student"){
      const a=assignment(v),history=work().filter(s=>s.assignment_id===v&&s.student_id===me.id);
      return show(a.title,'<div class="attempt-history">'+history.map(response).join("")+'</div>'+btn("Open task","task",v),studentThemeRoom(a.class_id));
    }
    if(action==="statusTab"||action==="studentKind"){
      const query=$("#filter")?.value||"";
      if(action==="studentKind"){studentKind=v;taskView="All"}else if(isTeacher())reviewView=v;else taskView=v;render();
      const filter=$("#filter");
      if(filter&&query){filter.value=query;filter.dispatchEvent(new Event("input",{bubbles:true}))}
      return;
    }
    if(action==="lrn"){
      const room=cls(b.closest("#roster")?.dataset.room);
      const number=await checked(api.rpc("roster_number",{learner:v}));
      return settingsForm("Student LRN sign-in","<p>"+person(v)+"</p><p>Save the learner’s official 12-digit LRN. They can sign in with this number and their existing password. Username sign-in still works.</p><label>12-digit LRN (clear to remove)<input inputmode='numeric' pattern='[0-9]{12}' maxlength='12' autocomplete='off' name='lrn' value='"+esc(number||"")+"'></label>",x=>checked(api.rpc("roster_number",{learner:v,replacement:x.lrn})),room);
    }

    if(action==="photo")return photoDialog();
    if(action==="removePhoto"){if(!await ask("Remove profile picture?","Your initial will appear instead.","Remove"))return;start("remove");try{await checked(api.from("learner_photos").delete().eq("id",me.id));await load(me.role);return render()}finally{finish()}}
    if(action==="teams")return await teams(v);
    if(action==="requestRevision"){
      await checked(api.rpc("ask_revision",{sid:v}));await load(me.role);render("Tasks");return toast("Resubmission request sent");
    }
    if(action==="onlineRetry")return location.reload();
    if(action==="output"){const [sid,i]=v.split(":");return await getOutput(api,data.submissions.find(x=>x.id===sid)?.outputs?.[i])}
    if(["archiveWork","override","clearAttempt","decline"].includes(action))return await toolsForReview().action(action,v);
    if(action==="inbox")return await notices.open();
    if(action==="notificationPreferences")return await openNotificationPreferences();
    if(action==="testNativePush"){b.disabled=true;try{if(window.wordsideAndroid)await mobile.testNotification(me.id);else{const id=me.id;await pwa.test(pushCall,id,()=>me?.id===id)}toast("Test notification sent. Check your device alerts.")}catch(err){toast(err.message)}finally{b.disabled=false}return;}
    if(action==="alerts"){
      b.disabled=true;
      try{await pushSettings(v==="on");if(modal.open&&$(".notice-preferences"))await openNotificationPreferences();else if(modal.open&&$("#notice-list"))await notices.open();else render();toast(v==="on"?"Notifications enabled":"Notifications disabled")}catch(error){const message=window.wordsideAndroid?(error?.message||"Could not enable Android notifications. Check Settings and retry."):!("PushManager" in window)||!("Notification" in window)?"This browser does not support device alerts. On iPhone or iPad, use Wordside from the Home Screen.":v==="on"&&Notification.permission!=="granted"?"Allow notifications in your browser settings, then try again.":(error?.message?.includes("Edge Function")?"Could not reach Wordside’s notification service. Try again.":error?.message||"Could not update device notifications. Check your connection and retry.");if(modal.open)modal.querySelector("[role=alert]").textContent=message;else toast(message)}finally{b.disabled=false}
      return;
    }
    if(action==="checkVersion")return checkVersion(true);
    if (action === "logout") await Promise.all([signOut(),new Promise(resolve=>setTimeout(resolve,reducedMotion.matches?0:950))]);
    if (action === "nav") {
      modal.close();
      if(v==="Submissions"&&isTeacher()&&api)await load(me.role);
      render(v, true);
      if(me.role==="student")void checkRelease();
    }
    if(action==="batch"&&isTeacher())return rosterEditor(v,{excel:ledger.spreadsheet,esc,show:(title,html)=>show(title,html,cls(v)),api,demo,data,refresh:async()=>{await load(me.role);render()}});
    const grouped=b.closest("[data-work-ids]");
    if(isTeacher()&&action==="task"){
      const a=assignment(v);
      if(a)return expandFrom(b.closest(".assessment-card")||b,()=>publishedDetails(grouped?grouped.dataset.workIds.split(",").map(assignment):linkedWork(a)),()=>modal);
    }
    if(["previewWork","workStudents"].includes(action)){
      const rows=grouped?grouped.dataset.workIds.split(",").map(assignment):[assignment(v)];
      if(rows.length>1)return show("Choose section",'<div class="section-choices">'+rows.map(a=>btn(cname(cls(a.class_id)),action,a.id)).join("")+'</div>');
      return expandFrom(b.closest(".assessment-card")||b,()=>assessmentPopup(v,action==="previewWork"),()=>modal);
    }
    if(isTeacher()&&["editWork","copyWork","archiveLinked","restoreLinked","deleteLinked","cleanupOutputs"].includes(action)){
      const rows=v.split(",").map(assignment).filter(Boolean),a=rows[0];if(!a)return;
      if(demo)return toast("Available in your teacher account.");
      if(action==="editWork"||action==="copyWork"){
        const keys=await checked(api.rpc("work_keys",{work_id:a.id}));
        return course.compose(a.kind,a.class_id,a,action==="editWork"?rows:[],keys);
      }
      const labels=rows.map(x=>cname(cls(x.class_id))).join(", ");
      const deletion=action==="deleteLinked",clean=action==="cleanupOutputs",restore=action==="restoreLinked";
      if(!await ask(deletion?"Delete permanently?":clean?"Remove archived student files?":restore?"Restore work?":"Archive work?",a.title+" · "+labels+". "+(deletion?"All associated submissions and scores will be permanently deleted.":clean?"Uploaded student files will be removed. Written answers, scores, feedback and teacher materials will remain.":restore?"Existing submissions remain locked. Only missing learners may respond.":"Submissions and grades will be preserved."),deletion?"Delete":clean?"Remove files":restore?"Restore":"Archive"))return;
      start(deletion?"deleteTask":clean?"cleanFiles":restore?"restoreWork":"archiveWork");
      try{
        if(deletion){
          for(const x of rows){
           if(!x.archived)await checked(api.rpc("archive_sections",{ids:[x.id],closing:true}));
           const paths=await checked(api.rpc("release_outputs",{work_id:x.id}));
           if(paths.length)await checked(filesIn(api,"wordside-outputs").remove(paths));
           await deleteClassroomRecord("assignment",x.id);
           if(!await course.cleanup(x.attachments||[]))toast("Work deleted. Some teacher files may need cleanup.");
          }
        }else if(clean){
          for(const x of rows){const paths=await checked(api.rpc("release_outputs",{work_id:x.id}));if(paths.length)await checked(filesIn(api,"wordside-outputs").remove(paths))}
        }else await checked(api.rpc("archive_sections",{ids:rows.map(x=>x.id),closing:!restore}));
        modal.close();await load(me.role);render(restore?(a.kind==="Activity"?"Activities":"Performance Tasks"):clean||!deletion?"Archive":section);toast(deletion?"Deleted":clean?"Files removed":restore?"Work restored":"Work archived");
      }finally{finish()}
      return;
    }
    if(action==="openPublished"){modal.close();return studio(assignment(v))}
    if(action==="reviewWork"){modal.close();const sub=data.submissions.find(x=>x.id===v);return studio(assignment(sub.assignment_id),sub)}
    if(action==="classMenu"&&isTeacher()){classMenuSource=b;ledger.act(action,v);return}
    if(action==="roster"&&isTeacher())return expandFrom(b.closest(".room-card"),()=>ledger.act(action,v),()=>modal);
    if(action==="calendar")return calendar();
    if(action==="closeTeacher"&&isTeacher()&&!demo)return closeAccount();
    if (action === "profile" && isTeacher()) {
      show(
        "Teacher account",
        profileIdentity() + btn("Calendar","calendar","","member-action","calendar-days") +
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
    if(action==="reloadAcademy")return location.reload();
    if (action === "refresh") {
      await load(me.role);
      render();
      toast("Up to date");
    }
    if(action==="learnerReview"&&isTeacher()){
      const root=document.getElementById("learner-record"),s=data.submissions.find(x=>x.id===v);
      const a=s&&assignment(s.assignment_id);
      if(!root||!s||!a||s.student_id!==root.dataset.student||a.class_id!==root.dataset.room)return;
      const destination=root.dataset.room+"|"+root.dataset.student;
      modal.close();await studio(a,s);
      const back=$(".workhead [data-action=nav]");if(back){back.dataset.action="learnerRecordReturn";back.dataset.value=destination;back.innerHTML=icon("arrow-left")+" Student record"}
      return;
    }
    if (section && isTeacher() && ledger.act(action, v)) return;
    if(action==="showPassage"&&isTeacher()){
      const a=assignment(v);if(!a)return;
      show("Passage or reference",'<div class="passage-review">'+(a.passage?'<div class="passage-zoom">'+quickIcon("Decrease reading size","size","minus","-1")+quickIcon("Increase reading size","size","plus","1")+'</div><article class="prose">'+course.prose(a.passage)+'</article>':"")+course.referenceMarkup(a)+'</div>');
      course.hydrate(modal,a);course.mountReferences(modal,a);return;
    }
    if (action === "material") {
      const [aid, i] = v.split(":");
      await course.download(assignment(aid), +i);
    }
    if (action === "libraryArchive") {
      const archived = (me.prefs?.archived||[]);
      show(
        "Archived materials",
        course
          .libraryFiles()
          .filter(({ file }) => archived.includes(file.path))
          .map(
            ({ assignment, file, index }) =>
              `<div class="archived-file"><strong>${esc(file.name)}</strong><small>${esc(assignment.title)}</small>${btn("Open", "material", assignment.id + ":" + index,"btn action-view","eye")}${btn("Restore", "restoreMaterial", file.path,"btn action-success","undo-2")}</div>`,
          )
          .join("") || "<p>No archived materials.</p>",
      );
    }
    if (action === "archiveMaterial" || action === "restoreMaterial") {

      const archived = new Set(me.prefs?.archived||[]);
      if (action === "archiveMaterial") archived.add(v);
      else archived.delete(v);
      await preference({archived:[...archived]});
      if (modal.open) modal.close();
      render("Resource Library");
      toast(
        action === "archiveMaterial"
          ? "Material archived"
          : "Material restored",
      );
    }
    if (action === "deleteMaterial") {
      const [aid, index] = v.split(":");
      const file = assignment(aid)?.attachments?.[+index];
      if (file)
        show(
          "Delete material?",
          `<p>${esc(file.name)} will be removed from this assignment.</p><div class="dialog-actions">${btn("Cancel", "close")}${btn("Delete material", "confirmDeleteMaterial", v, "btn action-danger", "trash-2")}</div>`,
        );
    }
    if (action === "confirmDeleteMaterial") {
      const [aid, index] = v.split(":");
      const a = assignment(aid),
        file = a?.attachments?.[+index];
      if (!file) return;
      start("remove");
      try {
        const attachments = a.attachments.filter((_, i) => i !== +index);
        await save("assignments", { attachments }, aid);
        const cleaned=await course.cleanup([file]);
        modal.close();
        await load(me.role);
        render("Resource Library");
        toast(cleaned?"Material deleted":"Removed from assignment. File cleanup pending.");
      } catch (error) {
        fail(error);
      } finally {
        finish();
      }
    }
    if(action==="quick"&&section==="Overview"){
      createSource=b;
      show("Create",'<div class="pick create-tiles">'+["Classroom","Activity","Performance task"].map((title,i)=>`<button type="button" aria-label="Create ${title.toLowerCase()}" data-action="${i?"quickTask":"class"}" data-value="${["","Activity","Performance task"][i]}">${title}</button>`).join("")+'</div>');
      positionChooser();chooserMotion();return;
    }
    if (action === "quickTask") create(v);
    if(action==="new"||action==="class"||action==="quickTask"||action==="quick"){
      if(action==="class")openClass();
      if(action==="new")create();
      if(!reducedMotion.matches&&modal.open&&b.isConnected)expandFrom(b,()=>{},()=>modal);
      return;
    }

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
        cls(v),
      );
    if (action === "discardClass" || action === "discardTask") {
      const classroom = action === "discardClass";
      const title = classroom ? cls(v).name : assignment(v).title;
      const verb = classroom ? "Delete class" : "Delete classwork";
      const detail = classroom
        ? "This permanently deletes this classroom, its roster enrollments, activities, performance tasks, submissions, grades, feedback and associated class files. This cannot be undone. Student sign-in accounts are kept so that other classrooms are not affected."
        : "Submissions and feedback for this task will also be permanently deleted.";
      show(
        verb + "?",
        `<p><strong>${esc(title)}</strong></p><p>${detail}</p>
        <div class="dialog-actions"><button class="btn" autofocus data-action="close">Cancel</button>
        ${btn(verb, classroom ? "deleteClass" : "deleteTask", v, "btn primary", "trash-2")}</div>`,
        classroom?cls(v):null,
      );
    }
    if (action === "deleteClass" || action === "deleteTask") {
      const classroom = action === "deleteClass";
      start(action);
      try {
        const removed = data.assignments.filter((a) =>
          classroom ? a.class_id === v : a.id === v,
        );
        // The server requires a closed classroom before permanent deletion.
        // Only perform this after explicit confirmation; if deletion fails, keep it archived for safe retry.
        if(classroom&&!cls(v)?.archived){
          await save("classes",{archived:true},v);
          await load(me.role);
        }
        try{await deleteClassroomRecord(classroom ? "class" : "assignment", v)}
        catch(error){
          if(classroom){modal.close();await load(me.role);render("Archive");toast("Class archived, but permanent deletion was not confirmed. Check Archive and retry.");return}
          throw error;
        }
        const cleaned = await course.cleanup(
          removed.flatMap((a) => a.attachments || []),
        );
        modal.close();
        await load(me.role);
        render();
        toast(
          cleaned
            ? classroom
              ? "Class deleted"
              : "Classwork deleted"
            : "Deleted. Some private files could not be removed.",
        );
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
        deleting?null:cls(v),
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
    if(action==="task"){
      if(modal.open)modal.close();
      return expandFrom(b.closest(".assessment-card"),()=>studio(assignment(v),isTeacher()?null:latest(v)),()=>$(".content .workspace"));
    }
    if (action === "response") {
      if(modal.open)modal.close();
      const s = data.submissions.find((x) => x.id === v);
      studio(assignment(s.assignment_id), s);
    }
    if (action === "draft") {
      draft();
      toast("Saved on this device");
    }
    if (action === "size") {
      const a = modal.open?modal.querySelector("article"):$(".content article");if(!a)return;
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
        `<form id="journal" data-id="${v}">${field(section === "Calendar" ? "Date and reminder" : "Title", "title", "text", `maxlength="180" value="${esc(n?.title)}"`) + area("Notes", "body", n?.body,section==="Competencies"?'maxlength="50000"':undefined) + `<div class="dialog-actions">${n && isTeacher() ? tool("Delete entry", "remove", n.id, "trash-2") : ""}${submit("Save entry")}</div>`}</form>`,
      );
    }
    if (action === "terms" || action === "privacy") {location.hash="trust/"+action;return;}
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
  if(e.target===modal&&modal.classList.contains("chooser")){
    const r=modal.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)chooserMotion(true);
  }
  if(e.target===modal&&modal.classList.contains("anchored")){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}
  if(e.target.closest(".jump a"))modal.close();
});
document.onsubmit = async (e) => {
  e.preventDefault();
  const f = e.target;
  if(f.id==="assign")f.rich?.sync();
  const id = f.dataset.id,
    x = Object.fromEntries(new FormData(f)),
    type = f.id;
  const send = f.querySelector("button:not([type=button])");
  if (send.disabled) return;
  if (type === "assign" && !course.validate(f)) return;
  if (modal.open) modal.querySelector('[role="alert"]').textContent = "";
  if(type==="login"){
    clearLoginError(f);
    delete f.dataset.pairError;
    const value=x.username.trim();
    if(!value || (value.includes("@")&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))){
      markLoginError(f,"username");
      modal.querySelector('[role="alert"]').textContent=value?"Enter a valid email address.":"Enter your email, username or LRN.";
      f.elements.namedItem("username").focus();
      return;
    }
  }
  if (type === "googleTeacher") {
    if (!x.name?.trim() || !x.school?.trim() || !x.grade_levels?.trim() || !x.terms) return fail(Error("Complete the teacher information and accept the terms."));
    send.disabled = true; start("signup");
    try {
      const {error} = await api.rpc("complete_google_teacher_registration", {
        full_name: x.name.trim(), school_name: x.school.trim(), grades: x.grade_levels.trim(), accepted: x.terms === "on"
      });
      if(error) throw error;
      await load(); modal.close(); classroomLoading(me.role); render("");
    } catch(error) { fail(error); } finally {finish(); send.disabled=false;}
    return;
  }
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
  if(type==="answer"&&!navigator.onLine){try{draft()}catch{}return toast("Offline. Reconnect and submit when ready.")}
  if(type==="answer"){
    if(send.disabled)return;
    const missing=responseValues().filter(v=>!String(v).trim()).length;
    send.disabled=true;
    try{
      if(!await ask("Submit your work?",(missing?missing+" unanswered. ":"")+(collaborative(assignment(id))?"This submission will be shared with your team.":"This version will be sent to your teacher."),"Submit"))return;
    }finally{send.disabled=false}
  }
  if(type==="teacher"&&!await ask("Invite teacher?","Send an approved teacher invitation to "+x.email+"?","Send invitation"))return;
  send.disabled = true;
  start(
    type==="members"&&f.dataset.op==="reset-student-passwords"?"resetting":type==="members"&&f.dataset.op==="remove-student"?"removeLearner":type === "assign" && f.editing?.length ? "editWork" : type === "assign" && x.timing === "later"
      ? "schedule"
      : type === "classes" && id
        ? "save"
        : type === "assign" && x.kind === "Performance task"
          ? "performance"
          : type,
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
      let target;
      try{
        target=signInTarget(x.username);
        const { error } = target.lrn?await learnerSignIn(target.lrn,x.password):await api.auth.signInWithPassword({
          email: target.email,
          password: x.password,
        });
        if (error) throw error;
      }catch(error){
        const fields=loginFields(error);
        if(fields.length===2)f.dataset.pairError="true";
        markLoginError(f,...fields);
        throw error;
      }
      classroomLoading(target.role);
      try {
        await load();
      } catch (err) {
        if(/No Wordside profile/.test(err.message))throw err;
        classroomRetry();
        return;
      }
      classroomLoading(me.role);
      modal.close();
      return render("");
    }
    if (type === "student" || type === "teacher") {
      const result = await provision(type, x);
      show(
        "Account setup",
        type === "student"
          ? (result.existing ? "<p>Existing student enrolled. Their password was not changed.</p>" : `<p>Share privately. This password is shown once. Students should ask their teacher for a password reset if needed.</p><p>Username <code>${esc(result.username)}</code></p><p>Password <code>${esc(result.password)}</code></p>`)
          : "<p>Teacher invitation sent.</p>",
      );
      await load(me.role);
      return render();
    }
    let next = section;
    if (type === "assign") {
      await course.publish(f, x);
      if(!f.editing?.length&&x.timing!=="later")loadingMessage("post");
      next = x.kind === "Activity" ? "Activities" : "Performance Tasks";
    } else if (type === "answer") {
      const answers = responseValues();
      if (JSON.stringify(answers).length > 74900)
        return toast(
          "Please shorten your answers. The combined limit is 74,000 characters.",
        );

      if(!answers.length && assignment(id).kind==="Performance task" && f.filesReady && !f.outputFiles?.length)throw Error("Attach the required output.");
      await sendOutput({form:f,a:assignment(id),api,user:me.id,save,key:key(id),progress:text=>$("#busy-caption").textContent=text,payload:{
        assignment_id: id,
        question_revision:assignment(id).question_revision||0,
        version: lastVersion(id) + 1,
        answers,
        body: answers.length
          ? "Responses to " + answers.length + " questions"
          : x.body ?? "",
      }});
      const posted=assignment(id);
      const groupRating=posted.team_mode==="group"||posted.team_mode==="class";
      taskView="All";
      modal.close();
      try{sessionStorage.removeItem("wordside-open:"+me.id)}catch{}
      let synced=true;
      try{await load(me.role);render("Tasks")}catch{synced=false;f.inert=true}
      return show("Submission received","<p>"+esc(posted.title)+" was submitted successfully.</p>"+(synced?"":"<p>The task list could not refresh. Reload before trying again.</p>")+(synced&&groupRating?btn("Rate teammates","teams",posted.id,"btn","users"):"")+btn(synced?"Done":"Reload",synced?"close":"reloadAcademy"),studentThemeRoom(posted.class_id));
    } else if (type === "grade") {
      const annotations=Array.from(f.querySelectorAll("[data-comment]"),el=>el.value).concat(f.ink||[]);
      const marks=[...f.querySelectorAll("[data-mark]")];if(marks.some(m=>m.value!==""))annotations.push({marks:marks.map(m=>+m.value)});
      if(JSON.stringify(annotations).length>29000)return toast("Shorten comments or undo a few pen strokes before publishing.");
      if(review(id)){
        await checked(api.from("reviews").update({annotations,score:+x.score,feedback:x.feedback,revise:!!x.revise}).eq("submission_id",id).select().single());
      }else await save("reviews", {
        submission_id: id,annotations,
        feedback: x.feedback,
        score: +x.score,
        revise: !!x.revise,
      });
      next = "Submissions";
    } else if (type === "members") {
      await ledger.manage(f);
      await load(me.role);
      return render();
    } else if (type === "journal"){
      if(section==="Competencies"){
        x.title=x.title.trim();
        if(!x.body.trim())x.body=x.title;
        if(data.journal.some(n=>n.section===section&&n.id!==id&&n.title.toLowerCase()===x.title.toLowerCase()))throw Error("That competency already exists.");
      }
      await save(type, id ? x : { ...x, section }, id);
    }
    else await save(type, x, id);
    modal.close();
    await load(me.role);
    render(next);
    if (type === "classes" && f.dataset.resume === "true")
      return create(f.dataset.kind);
    toast(
      {
        classes: id ? "Class updated" : "Class created",
        assign: f.editing?.length?"Changes saved":x.kind + (x.timing === "later" ? " scheduled" : " published"),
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
// Refresh a visible student list when scheduled material is released. Never interrupt a draft.
let checking = false;
async function checkRelease() {
  const listVisible = () =>
    me?.role === "student" &&
    ["Home","Tasks","Grades","Academic Progress","Feedback","Calendar"].includes(section) &&
    !document.hidden &&
    !modal.open &&
    !$("#busy").open &&
    !$(".workhead");
  if (!api || checking || !listVisible()) return;
  const current = data;
  checking = true;
  try {
    // Read a complete index before reconciling removals. A partial page is not a deletion.
    const index=new Map();
    for(let offset=0;;offset+=200){
      const {data:posts,error}=await api.from("assignments").select("id,archived,publish_at").order("id").range(offset,offset+199);
      if(error||current!==data||!listVisible())return;
      for(const post of posts)index.set(post.id,post);
      if(posts.length<200)break;
    }
    const changed=index.size!==data.assignments.length||data.assignments.some(a=>{
      const remote=index.get(a.id);
      return !remote||!!remote.archived!==!!a.archived||remote.publish_at!==a.publish_at;
    });
    if(!changed)return;
    const scroll=scrollY;
    const previous=section;
    await load();
    if(previous!==section||!listVisible())return;
    render();
    scrollTo(0,scroll);
    toast("Classwork updated");
  } catch {
    /* Offline students can still use their open classroom. */
  } finally {
    checking = false;
  }
}
setInterval(checkRelease, 60000);
setInterval(refreshSubmissionBadge,20000);
setInterval(()=>ledger.refreshRosterPhotos(),20000);
window.addEventListener("focus",()=>ledger.refreshRosterPhotos());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)ledger.refreshRosterPhotos()});
window.addEventListener("focus",refreshSubmissionBadge);
document.addEventListener("visibilitychange",refreshSubmissionBadge);
setInterval(()=>checkVersion(),20000);
window.addEventListener("focus",()=>checkVersion());
document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkVersion()});
checkVersion();
window.addEventListener("pageshow",()=>checkVersion());
document.addEventListener("close",()=>setTimeout(()=>checkVersion(),250),true);
if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{if(e.data?.type==="wordside-release")void checkVersion()});
document.addEventListener("visibilitychange", checkRelease);
mobile.attach(api,async(n,id)=>{
 if(id!==me?.id)return;
 await load(me.role);
 if(id!==me?.id||!assignment(n.work)||document.querySelector("dialog[open],.workspace"))return;
 render(isTeacher()?"Submissions":"Tasks");
 const sub=data.submissions.find(x=>x.id===n.response&&x.assignment_id===n.work);
 await studio(assignment(n.work),sub||(!isTeacher()?latest(n.work):null));
});
if(!api)landing();
if (api) {
  let restoringSession=false, recoveryEvent=false, signedOut=false;
  let googleReturn = false;
  try {
    googleReturn = Boolean(sessionStorage.getItem("wordside:google-return"));
    sessionStorage.removeItem("wordside:google-return");
  } catch {}
  const oauthError = new URLSearchParams(location.hash.slice(1)).has("error") ||
    new URLSearchParams(location.search).has("error");
  api.auth.onAuthStateChange((event) => {
    if(event==="PASSWORD_RECOVERY")recoveryEvent=true;
    if (event === "SIGNED_OUT") {
      signedOut=true;
      modal.close();
      landing();
    }
  });
  api.auth
    .getSession()
    .then(async ({ data, error }) => {
      if (error) throw error;
      if (signedOut)return;
      if (data.session) {
        start("restore"); restoringSession=true;
        try {
          await load();
        } catch (err) {
          if(!navigator.onLine||/fetch|network|connection/i.test(err.message)){landing();classroomRetry();return}
          if (/No Wordside profile/.test(err.message) &&
              (googleReturn || data.session.user.app_metadata?.provider === "google")) {
            landing();googleOnboarding(data.session.user);
            return;
          }
          throw err;
        }
        if(signedOut)return;
        classroomLoading(me.role);
        render("");
        if (recoveryEvent&&me.role==="teacher") password("recover");
        else if(me.role==="student"){
          const last=sessionStorage.getItem("wordside-open:"+me.id),a=assignment(last);
          if(a&&!a.archived&&!cls(a.class_id)?.archived&&await ask("Resume your work?",a.title+" · Check your saved draft and submission status.","Open work"))await studio(a,latest(last));
          else sessionStorage.removeItem("wordside-open:"+me.id);
        }
      } else {
        landing();
        if(!googleReturn&&!oauthError)return;
        login();
        modal.querySelector("[role=alert]").textContent = "Google Sign-In was not completed. Try again or sign in with your password.";
      }
    })
    .catch(error=>{
      if(signedOut)return;
      if(!section)landing();
      if(/No Wordside profile/.test(error.message))return fail(error);
      classroomRetry();
    })
    .finally(()=>{if(restoringSession)finish()});
}


if(!window.wordsideAndroid)pwa.startWorker().catch(()=>{});
window.addEventListener("focus",repairPush);
window.addEventListener("online",()=>{repairPush();checkVersion()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)repairPush()});
function connectivity(){
 const note=document.getElementById("connection-state")||document.createElement("div");
 note.id="connection-state";note.setAttribute("role","status");
 if(!navigator.onLine){
  note.textContent="Offline · Keep writing. Reconnect before submitting.";
  document.body.append(note);
 }else{
  note.remove();
  if($("#answer"))toast("Back online. Check your draft and submit when ready.");
  else if($("#modal [data-action=onlineRetry]"))location.reload();
 }
}
window.addEventListener("online",connectivity);
window.addEventListener("offline",connectivity);
connectivity();

