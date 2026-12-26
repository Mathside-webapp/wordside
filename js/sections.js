// One controller for panel filters and publishing. Persist only IDs per account and context.
export function sectionPicker(root, classes, key, esc, onFilter, first){
 if(!root || root.dataset.ready)return;
 root.dataset.ready="true";
 const compose=!onFilter, motion=()=>!matchMedia("(prefers-reduced-motion: reduce)").matches;
 let saved;
 try{saved=JSON.parse(sessionStorage.getItem(key))}catch{}
 const selected=new Set(classes.filter(c=>Array.isArray(saved)?saved.includes(c.id):compose&&c.id===first).map(c=>c.id));
 const uid="sections-"+(compose?"create":"browse");
 root.innerHTML='<div class="token-bar"><div class="tokens"></div><input type="search" aria-expanded="false" aria-controls="'+uid+'" autocomplete="off" placeholder="Search sections" aria-label="Search sections"><button type="button" class="clear-rooms">Clear</button><button type="button" class="toggle-rooms" aria-label="Toggle sections" aria-controls="'+uid+'">⌄</button></div>'+
 '<div class="room-list" hidden id="'+uid+'"><div class="room-tools"><button type="button">Select visible</button><output></output><button type="button">Done</button></div><div class="room-scroll">'+
 classes.map(c=>'<label><input type="checkbox" '+(compose?'name="class_id" ':'')+'value="'+esc(c.id)+'"><strong>'+esc(c.name)+'</strong><small>Grade '+esc(c.grade)+' · '+esc(c.year)+'</small></label>').join("")+
 '<small hidden>No matching sections</small></div></div>';
 const get=q=>root.querySelector(q), bar=get(".token-bar"), chips=get(".tokens"), search=get("input[type=search]"), menu=get(".room-list"), clear=get(".clear-rooms");
 const rows=Array.from(root.querySelectorAll(".room-scroll label"));
 const animate=(el,frames,duration=290)=>motion()&&el.animate?.(frames,{duration,easing:"cubic-bezier(.21,.85,.32,1)"});
 function open(event){
  if(!menu.hidden)return;
  menu.hidden=false;
  search.setAttribute("aria-expanded","true");
  const r=bar.getBoundingClientRect();
  menu.style.transformOrigin=Math.max(0,Math.min(r.width,(event?.clientX||r.left+24)-r.left))+"px top";
  animate(menu,[{opacity:0,transform:"translateY(-6px) scale(.94)"},{opacity:1,transform:"none"}],190);
 }
 function close(){
  menu.hidden=true;search.setAttribute("aria-expanded","false");
 }
 function refresh(){
  const q=search.value.trim().toLowerCase();
  rows.forEach((row,i)=>{
   const c=classes[i];
   row.hidden=!(c.name+" grade "+c.grade+" "+c.year).toLowerCase().includes(q);
   row.querySelector("input").checked=selected.has(c.id);
  });
  get(".room-scroll>small").hidden=rows.some(r=>!r.hidden);
  get("output").textContent=selected.size+" selected";
  clear.disabled=!selected.size;
  if(compose)search.setCustomValidity(selected.size?"":"Select at least one section.");
  else onFilter(selected,q);
 }
 function sync(){
  const before=new Map(Array.from(chips.children,n=>[n,n.getBoundingClientRect()]));
  for(const [n,rect] of before){
   if(selected.has(n.dataset.room))continue;
   if(motion()&&n.animate){
    const ghost=n.cloneNode(true), origin=bar.getBoundingClientRect();
    ghost.inert=true;ghost.classList.add("chip-ghost");
    Object.assign(ghost.style,{left:rect.left-origin.left+"px",top:rect.top-origin.top+"px",width:rect.width+"px"});
    bar.append(ghost);
    const animation=animate(ghost,[{opacity:1},{transform:"scale(1.07)",offset:.22},{opacity:0,transform:"scale(.58)"}],190);
    if(animation)animation.onfinish=()=>ghost.remove();else ghost.remove();
   }
   n.remove();
  }
  for(const id of selected){
   if(Array.from(chips.children).some(n=>n.dataset.room===id))continue;
   const c=classes.find(x=>x.id===id), n=document.createElement("button");
   n.type="button";n.dataset.room=id;n.className="room-chip";
   n.textContent=c.grade+" · "+c.name+" ×";n.title=c.year;
   n.setAttribute("aria-label","Remove "+c.name+" "+c.year);
   n.onclick=()=>{selected.delete(id);sync();search.focus({preventScroll:true})};
   chips.append(n);
  }
  for(const n of chips.children){
   const prev=before.get(n),now=n.getBoundingClientRect();
   if(prev)animate(n,[{transform:"translate("+(prev.left-now.left)+"px,"+(prev.top-now.top)+"px)"},{transform:"none"}]);
   else animate(n,[{opacity:0,transform:"scale(.68)"},{opacity:1,transform:"scale(1.08)",offset:.6},{transform:"scale(.98)",offset:.84},{transform:"none"}],350);
  }
  try{sessionStorage.setItem(key,JSON.stringify([...selected]))}catch{}
  refresh();
  if(compose)root.dispatchEvent(new Event("sectionschange",{bubbles:true}));
 }
 rows.forEach((row,i)=>row.querySelector("input").onchange=e=>{
  const id=classes[i].id;
  if(e.target.checked)selected.add(id);else selected.delete(id);
  sync();
 });
 get(".room-tools button").onclick=()=>{rows.forEach((row,i)=>{if(!row.hidden)selected.add(classes[i].id)});sync()};
 get(".room-tools button:last-child").onclick=close;
 get(".toggle-rooms").onclick=e=>menu.hidden?open(e):close();
 clear.onclick=()=>{selected.clear();sync();search.focus({preventScroll:true})};
 search.oninput=()=>{open();refresh()};
 search.onpointerdown=open;search.onclick=open;search.onfocus=open;search.oninvalid=open;

 root.onkeydown=e=>{
  if(e.key==="Escape"&&!menu.hidden){e.preventDefault();e.stopPropagation();close()}
  if(e.target===search&&["Enter","ArrowDown"].includes(e.key)){
   e.preventDefault();open();const row=rows.find(r=>!r.hidden);
   if(row)e.key==="Enter"?row.querySelector("input").click():row.querySelector("input").focus();
  }
 };
 root.onfocusout=e=>{if(e.relatedTarget&&!root.contains(e.relatedTarget))close()};
 const outside=e=>{if(!root.contains(e.target))close()};
 document.addEventListener("pointerdown",outside,true);
 const observer=new MutationObserver(()=>{if(!root.isConnected){observer.disconnect();document.removeEventListener("pointerdown",outside,true)}});
 observer.observe(document.body,{subtree:true,childList:true});
 sync();
}
