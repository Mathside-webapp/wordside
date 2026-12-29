export function ask(title,detail,accept="Continue"){
 return new Promise(resolve=>{
  const dlg=document.createElement("dialog");
  dlg.className="word-ask";dlg.setAttribute("aria-labelledby","word-ask-title");
  dlg.innerHTML='<form method="dialog"><h2 id="word-ask-title"></h2><p></p><div><button class="btn" value="cancel" autofocus>Cancel</button><button value="ok" class="btn primary"></button></div></form>';
  dlg.querySelector("h2").textContent=title;
  dlg.querySelector("p").textContent=detail;
  dlg.querySelector(".primary").textContent=accept;
  if (/^(Remove|Delete|Clear|Replace|Switch|Decline)\b/i.test(title)) dlg.querySelector(".primary").setAttribute("data-destructive","");
  dlg.querySelector("form").onsubmit=e=>e.stopPropagation();
  dlg.onclose=()=>{dlg.remove();resolve(dlg.returnValue==="ok")};
  document.body.append(dlg);dlg.showModal();
 });
}
export function progress(text){
 document.querySelector("#busy-caption").textContent=text;
}
export function credentials(show,esc,entries,excel,title="Student accounts"){
 const ok=entries.filter(e=>e.password);
 show(title,'<p>'+ok.length+' new passwords · '+entries.length+' learners. Keep these private. Students with an assigned LRN can use it in place of their username. Closing this window clears the passwords.</p>'+
 '<div class="credential-buttons"><button type="button">Show passwords</button><button type="button">Export Excel</button><button type="button">Done</button></div>'+
 '<div class="credential-results">'+entries.map(r=>'<article class="credential"><strong>'+esc(r.name)+'</strong>'+(r.password?
 (r.username?'<label>Username<code>'+esc(r.username)+'</code></label>':"")+(r.lrn?'<label>LRN sign-in<code>'+esc(r.lrn)+'</code></label>':"")+'<label>New password<code class="secret">••••••••••••</code></label>':(r.lrn?'<label>LRN sign-in<code>'+esc(r.lrn)+'</code></label>':"")+'<small>'+esc(r.status||"Unconfirmed. Check the roster before retrying.")+'</small>')+'</article>').join("")+'</div>');
 const dlg=document.querySelector("#modal");
 const [toggle,download,done]=dlg.querySelectorAll(".credential-buttons button");
 toggle.disabled=download.disabled=!ok.length;
 let visible=false;
 toggle.onclick=()=>{
  visible=!visible;
  toggle.textContent=visible?"Hide passwords":"Show passwords";
  dlg.querySelectorAll(".credential .secret").forEach((node,i)=>node.textContent=visible?ok[i].password:"••••••••••••");
 };
 download.onclick=async()=>{
  if(await ask("Download private sign-ins?","The Excel file contains student passwords in plain text. Save it somewhere private and give each learner only their own details.","Download")){
   excel([["Learner","Username","New password"],...ok.map(e=>[e.name,e.username||"",e.password])],"Private student sign-ins");
  }
 };
 done.onclick=()=>dlg.close();
 dlg.addEventListener("close",()=>{for(const e of entries)e.password="";if(!dlg.open)dlg.replaceChildren()},{once:true});
}