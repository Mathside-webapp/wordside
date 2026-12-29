
import { icon } from "./home.js?v=enchanted-4";
const busy = document.querySelector("#busy");
busy.oncancel = (e) => e.preventDefault();
const messages = {
  entry: ["Opening Wordside…", "Preparing your next chapter."],
  teacherHome: ["Opening your teacher classroom…", "Preparing your classes and assessments."],
  studentHome: ["Opening your student classroom…", "Preparing your reading and writing spaces."],
  adminHome: ["Opening Wordside administration…", "Preparing your classroom access tools."],
  login: ["Signing you in…", "Opening your Wordside classroom."],
  signup: ["Creating your account…", "Preparing your teacher registration."],
  reset: ["Sending your reset link…", "Checking your email address."],
  password: ["Updating your password…", "Saving your new sign-in details."],
  schedule:["Scheduling publication…","Saving your release time."],
  enrolling:["Creating student accounts…","Preparing student sign-ins."],
  resetting:["Resetting passwords…","Preparing secure sign-ins."],
  members:["Updating the roster…","Preparing your class accounts."],
  classes: ["Creating class…", "Preparing your class roster."],
  performance: ["Publishing performance task…", "Adding the task to your class."],
  journal: ["Saving entry…", "Updating your personal notes."],
  deleteAccount: ["Deleting account…", "Removing your classroom data."],
  deleteClass: ["Deleting class…", "Keeping student accounts."],
  deleteTask: ["Deleting assessment…", "Updating your class records."],
  remove: ["Deleting entry…", "Updating your workspace."],
  archive: ["Archiving class…", "Keeping student work on file."],
  unarchive: ["Restoring class…", "Returning it to your active classes."],
  enroll: ["Enrolling student…", "Updating the class roster."],
  grade: ["Publishing feedback…", "Saving the score and comments."],
  answer: ["Submitting your work…", "Please keep this window open."],
  assign: ["Publishing assessment…", "Adding the task to your class."],
  post: ["Posting to sections…","Updating your classroom."],
  teacher: ["Sending invitation…", "Preparing teacher access."],
  student: ["Creating student account…", "Preparing the sign-in details."],
  refresh: ["Refreshing your classroom…", "Checking for updates."],
  logout: ["Signing you out…", "Closing your classroom."],
  restore: ["Welcome back", "Opening your Wordside classroom."],
  competency: ["Saving competency…", "Updating your competency list."],
  clearWork: ["Clearing submission…", "Saving the reason for your student."],
  score: ["Saving score…", "Updating the class record."],
  decline: ["Saving decision…", "Updating the attempt request."],
  editWork: ["Saving changes…", "Updating the selected sections."],
  archiveWork: ["Archiving classwork…", "Keeping submissions and feedback on file."],
  restoreWork: ["Restoring classwork…", "Updating the selected sections."],
  removeLearner: ["Removing learner…", "Updating the class roster."],
  cleanFiles: ["Removing archived files…", "Keeping scores in your class record."],
  save: ["Saving changes…", "Updating your classroom."],
};

let pending = 0;
export function loadingMessage(action) {
  const [title, caption] = messages[action] || messages.save;
  busy.dataset.scene = action==="logout" ? "exit" : /^(login|restore|teacherHome|studentHome|adminHome)$/.test(action) ? "door" :
    /^(post|assign|performance|grade|teacher|answer|reset|schedule)$/.test(action) ? "mail" :
    /^(delete|archive|remove|clearWork|cleanFiles)/.test(action) ? "bin" : "plane";
  busy.querySelector("h2").textContent = title;
  busy.querySelector("p").textContent = caption;
}
export function start(action) {
  loadingMessage(action);
  pending++;
  if (!busy.open) busy.showModal();
}
export function finish() {
  pending = Math.max(0, pending - 1);
  if (!pending){busy.close()}
}
const passwordField = (signup) => '<label>Password<span class="password-wrap"><input name="password" type="password" required autocomplete="'+(signup ? "new-password" : "current-password")+'" '+(signup?'minlength="12" placeholder="At least 12 characters"':'placeholder="Enter your password"')+'><button type="button" data-action="reveal" aria-label="Show password">'+icon("eye")+'</button></span></label>';
const googleButton = (signup) => `<div class="oauth-divider"><span>or</span></div><button class="google-login" type="button" data-action="${signup?"google-signup":"google-login"}"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.5l-6.6-5.1c-1.8 1.2-4.1 1.9-6.9 1.9-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.9a12 12 0 0 1 0-7.8v-5.3H5.8a20 20 0 0 0 0 18.4z"/><path fill="#EA4335" d="M24 11.7c3 0 5.7 1 7.8 3.1l5.9-5.9A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.8 14.8l6.8 5.3c1.6-4.8 6.1-8.4 11.4-8.4z"/></svg><span>Continue with Google</span></button>`;
export function accessForm(mode) {
  if (mode !== "signup") return `<form id="login"><label>Email, username or LRN<input required name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Email or LRN"></label>${passwordField(false)}<button class="textlink" type="button" data-action="forgot">Forgot password? (Teachers only)</button><button type="submit" class="btn primary">${icon("log-in")}Sign in</button></form>${googleButton(false)}`;
  return `<form id="signup" data-step="0"><section class="reg-section" data-registration-step="0">
  <label>Full name<input name="name" required maxlength="100" autocomplete="name" placeholder="Your full name"></label>
  <label>Email address<input required name="username" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="you@school.edu"></label>
  ${passwordField(true)}
  <div class="confirm-reveal" aria-hidden="true"><div><label>Confirm password<span class="password-wrap"><input type="password" name="confirm" autocomplete="new-password" disabled minlength="12" placeholder="Repeat your password"><button disabled type="button" data-action="reveal" aria-label="Show password">${icon("eye")}</button></span></label></div></div>
  </section><section class="reg-section" data-registration-step="1" hidden>
  <label>School<input name="school" required disabled maxlength="160" autocomplete="organization" placeholder="School name"></label>
  <label>Grade levels taught<input name="grade_levels" required disabled maxlength="100" placeholder="e.g. Grade 9, Grade 10"></label>
  </section><section class="reg-section" data-registration-step="2" hidden>
  <p class="registration-policy">Use Wordside for authorized classroom work. Keep credentials private and submit only work you have permission to share. Teachers must have their school’s authorization before enrolling students.</p>
  <p class="registration-policy">Wordside uses essential session storage and saves drafts on this device. Connected classrooms store profiles, class work and grades in your school’s classroom database. Your teacher can read submitted work. Clear site data on shared devices after saving your work. No advertising or analytics cookies are used.</p>
  <label class="consent"><input type="checkbox" name="terms" required disabled> <span>I accept the <a href="#trust/terms">Terms and Conditions</a> and acknowledge the <a href="#trust/privacy">Privacy Policy</a>.</span></label>
  </section><button type="submit" class="btn primary" data-registration-submit>Continue ${icon("arrow-right")}</button><button type="button" class="textlink registration-back" data-action="reg-back" hidden>Back</button></form>${googleButton(true)}`;
}
export function updateConfirmation(form) {
  if (!form || form.id !== "signup") return;
  const confirm=form.elements.namedItem("confirm"), valid=form.elements.namedItem("password").value.length>=12, reveal=form.querySelector(".confirm-reveal");
  reveal.classList.toggle("revealed",valid); reveal.setAttribute("aria-hidden",String(!valid));
  confirm.disabled=!valid; confirm.required=valid;
  reveal.querySelector("button").disabled=!valid;
  if(!valid) confirm.value="";
}
export function registrationStep(form, next) {
  form.dataset.step=String(next);
  form.closest("dialog")?.scrollTo(0,0);
  form.querySelectorAll("[data-registration-step]").forEach(section=>{
    const n=Number(section.dataset.registrationStep); section.hidden=n!==next;
    section.querySelectorAll("input,button").forEach(el=>el.disabled=n>next);
  });
  updateConfirmation(form);
  form.querySelector("[data-registration-submit]").textContent=next===2?"Create account":"Continue";
  form.querySelector(".registration-back").hidden=next===0;
  const heading=document.querySelector("#modal-title");
  if(heading)heading.textContent=["Create account","Teacher information","Terms and Conditions"][next];
  form.querySelector("[data-registration-step]:not([hidden]) input")?.focus({preventScroll:true});
}
export function friendly(error) {
  const message = String(error?.message || "");
  if(message.startsWith("Use up to 72 bytes"))return message;
  if (message.startsWith("Add students to every selected"))return message;
  if (message.startsWith("Deletion could not be confirmed.")) return message;
  if (/invalid login|invalid_credentials/i.test(message))
    return "Check your sign-in details and try again.";
  if (/not confirmed/i.test(message))
    return "Verify your email before signing in.";
  if (/rate limit|too many/i.test(message))
    return "Too many attempts. Please wait a few minutes and try again.";
  if (/already registered|already exists/i.test(message))
    return "This email is already registered. Sign in or reset your password.";
  if (/fetch|network|timeout/i.test(message))
    return "Connection interrupted. Check your internet connection and try again.";
  if (/weak_password|password should/i.test(message))
    return "Choose a stronger password with at least 12 characters.";
  if (/No Wordside profile|approved Wordside profile/.test(message))
    return "Confirm your registration email before signing in. If you have already confirmed it, contact Wordside support.";
  if (/signup.*disabled|sign.?ups not allowed|signup_disabled/i.test(message))
    return "New registrations are temporarily disabled. Contact Wordside support.";
  if (/email_address_not_authorized|email address.*not authorized/i.test(message))
    return "This email cannot receive verification messages yet. Contact Wordside support.";
  if (/error sending confirmation|confirmation email/i.test(message))
    return "The verification email could not be sent. Please try again later.";
  if (
    /^(Check your LRN|Enter a complete 12-digit LRN|Use a browser with notifications|Allow notifications|Each accepted answer|Choose a valid image|Choose a JPG|Unable to read this image|This LRN|Weights must total|Please shorten the questions|Enter 1 to 20 student names|Student accounts are unavailable in the demo|Please sign in again|Your passwords|Enter your full name|Enter your teacher email|Enter your school|Enter your grade levels|Accept the terms|Account creation failed|Select an active class|Permission denied)/.test(
      message,
    ) &&
    !/(supabase|mathside)/i.test(message)
  )
    return message;
  return "We couldn’t complete that action. Please try again or contact your school administrator.";
}


