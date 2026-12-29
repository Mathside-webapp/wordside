const icon = (i, size = 19) =>
  `<svg class="ico" width="${size}" height="${size}" aria-hidden="true"><use href="#i-${i}"/></svg>`;
const art = (i, spot = false) =>
  `<div aria-hidden="true" class="art ${spot ? "spot" : ""}" style="background-position:${(i % 2) * 100}% ${i > 1 ? 100 : 0}%"></div>`;
const button = (t, i, n, cls = "") =>
  `<${n == null ? "span" : 'button data-screen="' + n + '"'} class="btn ${cls}">${i ? icon(i) : ""}${t}</${n == null ? "span" : "button"}>`;
const brand = `<button class="brand" data-screen="0"><svg width="37" height="45" viewBox="0 0 40 48" aria-hidden="true"><path fill="#7955b5" d="M2 5Q2 2 5 2H35Q38 2 38 5V46L20 36 2 46Z"/><path fill="#ad91d6" d="M20 36L38 27V46Z"/><path fill="none" stroke="#fff9ef" stroke-width="2.6" d="M6 12H11L15 28 20 15 25 28 30 12H34"/><path fill="#ffe0a3" d="M20 5L21 8 24 9 21 10 20 13 19 10 16 9 19 8Z"/></svg>Wordside</button>`;
// Each scene is decorative. Controls and copy remain in the normal reading order.
function landscape(actor) {
  const hero = actor === "reader";
  return `<figure class="landscape ${actor}" aria-hidden="true">
    <i class="puff high"></i><i class="puff low"></i>
    ${hero ? '<i class="glider"></i><i class="islet distant"><b></b></i>' : ''}
    <i class="islet"><b></b></i>
    <div class="puppet"><span class="body-art"></span><span class="portrait-art"><i></i><i></i></span></div>
    <i class="puff bank"></i><i class="puff bank second"></i><i class="puff bank third"></i>
    <i class="tuft"></i>
  </figure>`;
}

function home() {
  const signup = `<button class="btn primary create-account" data-action="signup">${icon("user-plus", 18)}Create account</button>`;
  const entries = `<div class="entries">${signup}${button("Sign in", "log-in", 1)}</div>`;
  const links = `<nav><a href="#home">Home</a><a href="#features">Features</a><a href="#teachers">For teachers</a><a href="#students">For students</a></nav>`;
  return `<div class="sky" id="home"><div class="sky-screen"><header class="sky-header"><div class="wrap"><button class="sky-logo" data-screen="0"><img src="./assets/sky/owl.webp" alt="">Wordside</button>${links}<div class="row access"><button class="sky-pause" type="button" data-action="sky-motion" aria-label="Pause scenery" title="Pause scenery"><span aria-hidden="true"></span></button><button data-screen="1" class="signin">Sign in</button>${signup}<button class="mobile-menu" data-action="links" aria-label="Open navigation">${icon("menu", 24)}</button></div></div></header>
 <div class="sky-top"><section class="sky-hero">${landscape("reader")}<div class="sky-copy"><h1>Where English<br><em>comes to <u>life.</u></em></h1><p>Wordside brings reading, writing, assessment, and feedback together in one English learning space for teachers and students.</p>${entries}</div>
 </section></div></div>
 <section id="features"><div class="wrap"><h2><span>✦</span>Inside Wordside<span>✦</span></h2>
 <div class="sky-cards">${["Reading Studio", "Writing Studio", "Classwork", "Feedback"].map((t, i) => `<button data-screen="${[6, 5, 3, 4][i]}"><img alt="" src="./assets/sky/card${i}.webp?v=63"><div><h3>${t}</h3><small>${["Read a passage and cite evidence in your answer.", "Draft, revise, and polish your work.", "Build activities and performance tasks.", "Read teacher comments and revisit your work."][i]}</small></div></button>`).join("")}</div></div></section>
 <div class="sky-lower"><section class="sky-row" id="teachers">${landscape("mentor")}

 <div><h2>For teachers</h2><p>Set a reading passage, choose a deadline, and follow each response from first draft to revision.</p>
 <ul><li>${icon("users")}Organize classes and student accounts</li><li>${icon("clipboard-list")}Publish activities and performance tasks</li><li>${icon("message-square")}Score work and request revisions</li></ul>
 ${button("Sign in", "log-in", 1, "primary")}</div></section>
 <section class="sky-row" id="students">${landscape("writer")}

 <div><h2>For students</h2><p>Track your assignments, grades, and feedback in one place.</p>
 <ul><li>${icon("calendar-days")}See what’s due next</li><li>${icon("notebook-pen")}Save drafts on your device</li><li>${icon("book-open")}Read feedback and revise your writing</li></ul>
 ${button("Sign in", "log-in", 1, "primary")}</div></section>
 </div></div><div class="wordside-footer"><footer class="wrap"><small><img src="./assets/sky/owl.webp" alt="" width="40" height="40">© ${new Intl.DateTimeFormat("en-PH",{year:"numeric",timeZone:"Asia/Manila"}).format(new Date())} Wordside</small><nav aria-label="Policies and help" id="trust-links"><a href="#trust/terms">Terms</a><a href="#trust/privacy">Privacy</a><a href="#trust/cookies">Cookies</a><a href="#trust/preferences">Cookie preferences</a><a href="#trust/center">Trust Center</a></nav><a class="developer-mail" href="https://mail.google.com/mail/?view=cm&fs=1&to=learningmathside%40gmail.com&su=Wordside" target="_blank" rel="noopener noreferrer" aria-label="Email the developer in Gmail (opens in a new tab)" title="Email the developer in Gmail"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="3"/><path d="m4 6 7 5.5q1 .8 2 0L20 6"/></svg></a></footer></div>`;
}

export { icon, art, brand, home };

