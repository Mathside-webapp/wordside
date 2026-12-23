import { illustration } from "./features.js";
const icon = (i, size = 19) =>
  `<svg class="ico" width="${size}" height="${size}" aria-hidden="true"><use href="#i-${i}"/></svg>`;
const art = (i, spot = false) =>
  `<div aria-hidden="true" class="art ${spot ? "spot" : ""}" style="background-position:${(i % 2) * 100}% ${i > 1 ? 100 : 0}%"></div>`;
const button = (t, i, n, cls = "") =>
  `<${n == null ? "span" : 'button data-screen="' + n + '"'} class="btn ${cls}">${i ? icon(i) : ""}${t}</${n == null ? "span" : "button"}>`;
const brand = `<button class="brand" data-screen="0"><svg width="37" height="45" viewBox="0 0 40 48" aria-hidden="true"><path fill="#7955b5" d="M2 5Q2 2 5 2H35Q38 2 38 5V46L20 36 2 46Z"/><path fill="#ad91d6" d="M20 36L38 27V46Z"/><path fill="none" stroke="#fff9ef" stroke-width="2.6" d="M6 12H11L15 28 20 15 25 28 30 12H34"/><path fill="#ffe0a3" d="M20 5L21 8 24 9 21 10 20 13 19 10 16 9 19 8Z"/></svg>Wordside</button>`;
function home() {
  const p = 0;
  const entries = `<div class="entries">${button("Teacher sign in", "school", 1, "primary")}${button("Student sign in", "graduation-cap", 2)}</div>`;
  const links = `<nav><strong>Home</strong><a href="#features">Features</a><a href="#teachers">For teachers</a><a href="#students">For students</a></nav>`;
  return `<div class="opening" id="home"><header class="public"><div class="wrap">${brand}${links}<div class="row access"><button data-action="theme" aria-label="Switch theme">${icon("moon")}</button><button data-screen="1" class="signin">Sign in ${icon("arrow-right", 17)}</button><button class="mobile-menu" data-action="links" aria-label="Open navigation">${icon("menu", 24)}</button></div></div></header>
 <div class="wash"><section class="hero wrap"><div class="intro"><h1>${["Where English<br><em>comes to <u>life.</u></em>", "A library for<br><em>every learner.</em>", "Your English<br><em>journal awaits.</em>"][p]}</h1><p>Wordside brings reading, writing, assessment, and feedback together in one English learning space for teachers and students.</p>${entries}<div class="join">New teacher? <button data-action="signup">Create account ${icon("arrow-right", 15)}</button></div></div>
 <div class="picture">${art(p)}<i>✦</i><i>✧</i><i>✦</i></div></section><a class="explore" href="#features">Explore Wordside ${icon("arrow-down", 18)}</a></div></div>
 <section id="features"><div class="wrap"><h2><span>✦</span>${["Inside Wordside", "Explore the collection", "In your folio"][p]}<span>✦</span></h2>
 <div class="features">${["Reading Studio", "Writing Studio", "Assessments", "Feedback"].map((t, i) => `<button data-screen="${[6, 5, 3, 4][i]}"><div class="drawing-frame">${illustration(i)}</div><div><h3>${t}</h3><small>${["Read a passage and cite evidence in your answer.", "Draft, revise, and polish your work.", "Build activities and performance tasks.", "Read teacher comments and revisit your work."][i]}</small></div>${icon("arrow-right", 16)}</button>`).join("")}</div></div></section>
 <section class="audience wrap" id="teachers">
 <div class="still">${art(3)}</div>
 <div><h2>For teachers</h2><p>Set a reading passage, choose a deadline, and follow each response from first draft to revision.</p>
 <ul><li>${icon("users")}Organize classes and student accounts</li><li>${icon("clipboard-list")}Publish activities and performance tasks</li><li>${icon("message-square")}Score work and request revisions</li></ul>
 ${button("Teacher sign in", "school", 1, "primary")}</div></section>
 <section class="audience wrap" id="students">
 <div class="still">${art(2)}</div>
 <div><h2>For students</h2><p>Keep your assignments, personal notes, and feedback together in your English journal.</p>
 <ul><li>${icon("calendar-days")}See what’s due next</li><li>${icon("notebook-pen")}Save drafts on your device</li><li>${icon("book-open")}Read feedback and revise your writing</li></ul>
 ${button("Student sign in", "graduation-cap", 2, "primary")}</div></section>
 <footer class="wrap">${brand}<button data-action="terms">Terms and Conditions</button><button data-action="privacy">Privacy Policy</button><button data-action="contact">Contact</button></footer>`;
}

export { icon, art, brand, home };
