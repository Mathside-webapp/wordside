import { icon } from "./home.js?v=midnight-1";
const busy = document.querySelector("#busy");
busy.oncancel = (e) => e.preventDefault();
const messages = {
  login: ["Signing you in…", "Opening your Wordside classroom."],
  signup: ["Creating your account…", "Preparing your teacher registration."],
  reset: ["Sending your reset link…", "Checking your email address."],
  password: ["Updating your password…", "Saving your new sign-in details."],
  grade: ["Publishing feedback…", "Saving the score and comments."],
  answer: ["Submitting your work…", "Please keep this window open."],
  assign: ["Publishing assessment…", "Adding the task to your class."],
  teacher: ["Sending invitation…", "Preparing teacher access."],
  student: ["Creating student account…", "Preparing the sign-in details."],
  refresh: ["Refreshing your classroom…", "Checking for updates."],
  logout: ["Signing you out…", "Closing your classroom."],
  restore: ["Welcome back", "Opening your Wordside classroom."],
  save: ["Saving changes…", "Updating your classroom."],
};
let pending = 0;
export function start(action) {
  const [title, caption] = messages[action] || messages.save;
  busy.querySelector("h2").textContent = title;
  busy.querySelector("p").textContent = caption;
  pending++;
  if (!busy.open) busy.showModal();
}
export function finish() {
  pending = Math.max(0, pending - 1);
  if (!pending) busy.close();
}
export function accessForm(mode) {
  const signup = mode === "signup",
    student = mode === "student";
  const link = (text, action, value = "") =>
    `<button class="textlink" type="button" data-action="${action}" data-value="${value}">${text}</button>`;
  return `<p class="caption">${signup ? "Use your school email. Your administrator approves teacher access." : student ? "Use the username and password your teacher gave you." : "Use your teacher or administrator email."}</p>
 <form id="${signup ? "signup" : "login"}">
 ${signup ? '<label>Full name<input name="name" required maxlength="100" autocomplete="name" placeholder="Your full name"></label>' : ""}
 <label>${student ? "Student username" : "Email address"}<input required name="username" type="${student ? "text" : "email"}" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="${student ? "Your username" : "you@school.edu"}"></label>
 <label>Password<span class="password-wrap"><input name="password" type="password" required autocomplete="${signup ? "new" : "current"}-password" ${signup ? 'minlength="12" placeholder="At least 12 characters"' : 'placeholder="Enter your password"'}><button type="button" data-action="reveal" aria-label="Show password">${icon("eye")}</button></span></label>
 ${signup ? '<label>Confirm password<input type="password" name="confirm" autocomplete="new-password" required placeholder="Repeat your password"></label>' : ""}
 ${!signup && !student ? link("Forgot password?", "forgot") : ""}
 <button type="submit" class="btn primary">${icon(signup ? "user-plus" : "log-in")}${signup ? "Create account" : "Sign in"}</button>
 </form>
 <div class="switch">${signup ? "Already registered? " + link("Sign in", "entry", "teacher") : student ? link("Teacher sign in", "entry", "teacher") : "New teacher? " + link("Create account", "signup") + "<br>" + link("Student sign in", "entry", "student")}</div>`;
}
export function friendly(error) {
  const message = String(error?.message || "");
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
  if (/approved Wordside profile/.test(message))
    return "Your account needs approval. Contact your school administrator before signing in.";
  if (
    /^(Please sign in again|Your passwords|Enter your full name|Account creation failed|Select an active class|Permission denied)/.test(
      message,
    ) &&
    !/(supabase|mathside)/i.test(message)
  )
    return message;
  return "We couldn’t complete that action. Please try again or contact your school administrator.";
}
