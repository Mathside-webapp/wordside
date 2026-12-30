import {classColorStyle,classCover,classThemes,coverColorStyle} from "./class-colors.js?v=83";
import {ask,credentials,progress} from "./dialogs.js?v=22";
import { api, data, demo, refreshLearnerPortraits, refreshLearnerRecord } from "./data.js?v=93";
import { icon } from "./home.js?v=moon15";
import { zipSync, strToU8 } from "./vendor/fflate.js";
const themes = classThemes;
const names={Library:"Sky Library",Window:"Balloon Books",Journal:"Story Cottage",Lavender:"Lavender Pages",Quill:"Moon Observatory",Stories:"Woodland Reader",Autumn:"Autumn Tales",Sky:"Waterfall Island",Royal:"Story Castle",Sunrise:"Sunrise School"};
const xml = (v) =>
  String(v)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function spreadsheet(rows,filename,tabs=[{name:"Roster",rows}]){
 const ns="http://schemas.openxmlformats.org/",sheet=ns+"spreadsheetml/2006/main",rel=ns+"officeDocument/2006/relationships",pkg=ns+"package/2006/relationships";
 const files={}, put=(path,s)=>files[path]=strToU8(s);
 const join=cb=>tabs.map(cb).join("");
 const ct=(path,type)=>'<Override PartName="/xl/'+path+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>';
 const relation=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'.xml"/>';
 put("[Content_Types].xml",'<Types xmlns="'+ns+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+ct("workbook","sheet.main")+ct("styles","styles")+join((t,i)=>ct("worksheets/sheet"+(i+1),"worksheet"))+'</Types>');
 put("_rels/.rels",'<Relationships xmlns="'+pkg+'">'+relation(1,"officeDocument","xl/workbook")+'</Relationships>');
 put("xl/workbook.xml",'<workbook xmlns="'+sheet+'" xmlns:r="'+rel+'"><sheets>'+join((t,i)=>'<sheet name="'+xml(t.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>')+'</sheets></workbook>');
 put("xl/_rels/workbook.xml.rels",'<Relationships xmlns="'+pkg+'">'+join((t,i)=>relation(i+1,"worksheet","worksheets/sheet"+(i+1)))+relation(tabs.length+1,"styles","styles")+'</Relationships>');
 const colors=["342350","604688","166357","FFFFFF","F5F3FB","D8F3E7","E1EDFF","FCE5F1","FFF0C9"];
 const formats=[[0,0,"left"],[2,1,"left"],[3,1],[4,1],[5,0,"left"],[6,0,"left"],[5,0],[6,0],[7,2],[8,2],[9,2],[10,2]];
 put("xl/styles.xml",'<styleSheet xmlns="'+sheet+'"><fonts count="3">'+["253247","FFFFFF","243452"].map((c,i)=>'<font>'+(i?"<b/>":"")+'<sz val="11"/><color rgb="FF'+c+'"/><name val="Calibri"/></font>').join("")+'</fonts><fills count="11"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+colors.map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>').join("")+'</fills><borders count="2"><border/><border>'+["left","right","top","bottom"].map(k=>'<'+k+' style="thin"><color rgb="FFD9DDE8"/></'+k+'>').join("")+'</border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+formats.length+'">'+formats.map(([fill,font,align],i)=>'<xf xfId="0" numFmtId="0" fontId="'+font+'" fillId="'+fill+'" borderId="'+(i?1:0)+'" applyAlignment="1" applyFill="1" applyFont="1" applyBorder="1"><alignment vertical="center" horizontal="'+(align||"center")+'" wrapText="1"/></xf>').join("")+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 function col(n){return n?col(Math.floor((n-1)/26))+String.fromCharCode(65+(n-1)%26):""}
 tabs.forEach(({name,rows},i)=>{
  const last=rows[0].length,end=col(last),scores=name!=="Roster";
  const cell=(v,s)=>'<c s="'+s+'"'+(typeof v==="number"?'><v>'+v+'</v>':' t="inlineStr"><is><t xml:space="preserve">'+xml(v).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"")+'</t></is>')+'</c>';
  const body=rows.map((row,r)=>'<row r="'+(r+2)+'" ht="'+(r?30:52)+'" customHeight="1">'+row.map((v,j)=>{
    const total=scores&&j===last-1;
    const style=!r?(total||i===1?3:2):!j?4+r%2:total?8:scores&&j===1?(v==="Male"?9:v==="Female"?10:6):v==="To review"?11:6+r%2;
    if(scores&&r&&last>4&&j>=last-2){
     const range="C"+(r+2)+":"+col(last-2)+(r+2);
     return j===last-1?'<c s="'+style+'"><f>SUM('+range+')</f><v>'+v+'</v></c>':'<c s="'+style+'" t="str"><f>(COUNTA('+range+')-COUNTIF('+range+', "—"))&amp;"/'+(last-4)+'"</f><v>'+v+'</v></c>';
    }
    return cell(v,style);
  }).join("")+'</row>').join("");
  put("xl/worksheets/sheet"+(i+1)+".xml",'<worksheet xmlns="'+sheet+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="2" topLeftCell="B3" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="34" customWidth="1"/><col min="2" max="'+last+'" width="21" customWidth="1"/></cols><sheetData><row r="1" ht="32" customHeight="1">'+cell(filename+"  ·  "+name,1)+'</row>'+body+'</sheetData><autoFilter ref="A2:'+end+(rows.length+1)+'"/><mergeCells count="1"><mergeCell ref="A1:'+end+'1"/></mergeCells></worksheet>');
 });
 const bytes=zipSync(files);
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
  const cover = (c) => classCover(c.theme);
  const members = (id) =>
    data.enrollments
      .filter((e) => e.class_id === id)
      .map((e) => e.student_id)
      .sort((a, b) => person(a).localeCompare(person(b)));
  const covers = (c) =>
    `<fieldset class="themes"><legend>Choose a class cover</legend>${themes.map((t) => `<label data-theme-color style="${coverColorStyle(t)}"><input type="radio" name="theme" value="${t}" ${cover(c) === t ? "checked" : ""}><span class="design ${t}"></span>${names[t]}</label>`).join("")}</fieldset>`;
  function card(c) {
    const students = members(c.id);
    return `<section class="room-card" data-class-color style="${classColorStyle(cover(c))}"><button class="room-banner ${cover(c)}" data-action="roster" data-value="${c.id}"><span><small>English · Grade ${c.grade}</small><strong>${esc(c.name)}</strong><small>${esc(c.year)} · ${students.length} ${students.length===1?"learner":"learners"}</small></span></button>
 <button type="button" class="room-more" data-action="classMenu" data-value="${c.id}" aria-label="Manage ${esc(c.name)}" title="Manage class" aria-haspopup="dialog"><span aria-hidden="true">⋮</span></button></section>`;
  }
  function table(){
    const group=id=>data.groups?.get(id)??2;
    function collect(kind){
    const c = cls(selected),
      items = data.assignments
        .filter(
          (a) =>
            a.class_id === selected &&
            a.kind === kind &&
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
    roster.sort((a,b)=>group(a)-group(b)||person(a).localeCompare(person(b)));
    const max = items.reduce((sum, a) => sum + a.points, 0);
    const rows = roster.map((id) => {
      const entries = items.map((a) => {
        const s = latest(a.id, id),
          r = s && review(s.id);
        return {
          s,
          label: r ? r.revise?"Revise":r.score??"Not rated" : s ? "To review" : "—",
          revise: r?.revise,
        };
      });
      const total = entries.reduce(
        (v, e) => v + (typeof e.label === "number" ? e.label : 0),
        0,
      );
      return {
        name: data.profiles.find((p) => p.id === id)?.name || "Former learner",
        gender:["Male","Female","Unspecified"][group(id)],
        entries,
        completed:entries.filter(e=>e.s).length+"/"+items.length,
        total,
      };
    });
    const headings=["Learner","Gender",...items.map(a=>a.title+(a.archived?" (archived)":"")+" / "+a.points),"Submitted","Total score / "+max];
    return {c,items,rows,headings};
    }
    const {c,items,rows,headings}=collect(kind);
    const pages=Math.max(1,Math.ceil(rows.length/15));
    page=Math.max(0,Math.min(page,pages-1));
    return {
      exportFile:()=>spreadsheet([], "Grade "+c.grade+" - "+c.name+" - "+c.year,["Activity","Performance task"].map((k,i)=>{
       const part=collect(k);
       return {name:i?"Performance Tasks":"Written Works",rows:[part.headings,...part.rows.map(r=>[r.name,r.gender,...r.entries.map(e=>e.label),r.completed,r.total])]};
      })),
      html: `<div class="record-filters"><label>Choose a class<select id="record-room">${data.classes.map((x) => `<option value="${x.id}" ${x.id === selected ? "selected" : ""}>Grade ${x.grade} · ${esc(x.name)} · ${esc(x.year)}${x.archived ? " (archived)" : ""}</option>`).join("")}</select></label>
 <div class="row">${btn("View roster", "roster", c.id, "btn", "users") + btn("Export Excel", "excel", "", "btn primary", "table-2")}</div></div>
 <div class="record-tabs">${["Activity", "Performance task"].map((k, i) => `<button data-action="recordKind" data-value="${k}" aria-pressed="${kind === k}">${icon(i ? "clipboard-list" : "files", 16)}${i ? "Performance Tasks" : "Written Works"}</button>`).join("")}</div>
 ${
   items.length
     ? `<div class="record-scroll" role="region" aria-label="Scores" tabindex="0"><table><thead><tr>${headings.map((t) => '<th scope="col">' + esc(t) + "</th>").join("")}</tr></thead>
 <tbody>${rows
   .slice(15 * page, 15 * page + 15)
   .map(
     (r) =>
       `<tr><th scope="row">${esc(r.name)}</th><td><span class="gender-tag" data-group="${r.gender}">${r.gender}</span></td>${r.entries.map((e) => "<td>" + (e.s ? btn(String(e.label), "response", e.s.id, "plain") : "—") + "</td>").join("")}<td>${r.completed}</td><td><b>${r.total}</b></td></tr>`,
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
  function classMenu(c) {
    if(!c)return;
    const list=members(c.id),hasOthers=data.profiles.some(p=>p.role==="student"&&!list.includes(p.id));
    const menu=(label,action,symbol,extra="")=>`<button type="button" class="member-action ${extra}" data-action="${action}" data-value="${esc(c.id)}"><i aria-hidden="true" class="class-menu-icon" data-clay-symbol="${symbol}"></i>${esc(label)}</button>`;
    show("Classroom options",`<div id="class-options">
      <header class="class-menu-header"><span class="class-menu-cover" aria-hidden="true">${esc(Array.from(String(c.name||"").trim())[0]?.toUpperCase()||"?")}</span><div><strong>${esc(c.name)}</strong><small>Grade ${esc(c.grade)} · ${list.length} ${list.length===1?"learner":"learners"}</small></div></header>
      ${c.archived?menu("Restore class","archive","undo-2"):menu("Add students","batch","user-plus")+menu("Edit class","editClass","pencil")+(hasOthers?menu("Enroll existing","enroll","users"):"")}
      ${menu("Class record","record","table-2")}${menu("Export roster","rosterExport","file-text")}
      ${c.archived?"":menu("Archive class","archive","archive","class-menu-archive")}
      ${menu("Delete class","discardClass","trash-2","class-menu-danger")}
    </div>`,c);
  }
  const rosterSearch=()=>'<div class="roster-search">'+icon("search")+'<input type="search" placeholder="Search learners" aria-label="Search learners"></div>';
  function learnerAvatar(id){
    const photo=data.learner_photos?.find(p=>p.id===id)?.photo;
    const name=data.profiles.find(p=>p.id===id)?.name||"Learner";
    const label=esc(Array.from(name.trim())[0]?.toUpperCase()||"?"), attr=' data-learner-avatar="'+esc(id)+'"';
    return photo?'<img class="roster-avatar learner-photo"'+attr+' alt="" src="'+esc(photo)+'">':'<span class="roster-avatar"'+attr+' aria-hidden="true">'+label+'</span>';
  }
  let refreshingRosterPhotos=false;
  async function refreshRosterPhotos(){
    const root=document.getElementById("roster");
    if(demo||!modal.open||!root||document.hidden||refreshingRosterPhotos)return;
    const avatars=[...root.querySelectorAll("[data-learner-avatar]")];
    if(!avatars.length)return;
    refreshingRosterPhotos=true;
    try{
      if(!await refreshLearnerPortraits(avatars.map(n=>n.dataset.learnerAvatar))||!root.isConnected||!modal.open)return;
      for(const node of avatars){
        const photo=data.learner_photos?.find(p=>p.id===node.dataset.learnerAvatar)?.photo;
        if(photo?node.tagName==="IMG"&&node.getAttribute("src")===photo:node.tagName==="SPAN")continue;
        node.replaceWith(document.createRange().createContextualFragment(learnerAvatar(node.dataset.learnerAvatar)));
      }
    }catch{/* Keep the current roster when offline. */}
    finally{refreshingRosterPhotos=false}
  }
  function bindRosterSelection(root){
    const all=root.querySelector("#all-members"),reset=root.querySelector('[data-action="resetSelected"]');
    if(!all||!reset)return;
    const boxes=()=>[...root.querySelectorAll(".member-line:not([hidden]) input[type=checkbox]")];
    const update=()=>{
      const visible=boxes(),selected=visible.filter(box=>box.checked).length;
      all.checked=visible.length>0&&selected===visible.length;all.indeterminate=selected>0&&selected<visible.length;
      all.disabled=!visible.length;reset.disabled=!selected;
    };
    all.onchange=()=>{boxes().forEach(box=>box.checked=all.checked);update()};
    root.addEventListener("change",e=>{if(e.target.type==="checkbox")update()});
    root.addEventListener("input",e=>{if(e.target.type==="search")update()});
    update();
  }
  function bindRosterSearch(root){
    const input=root.querySelector('input[type="search"]');
    if(input)input.oninput=()=>{
      let visible=0;
      root.querySelectorAll(".member-line").forEach(line=>{
        line.hidden=!line.textContent.toLowerCase().includes(input.value.trim().toLowerCase());
        if(!line.hidden)visible++;
        else if(line.querySelector('input[type=checkbox]'))line.querySelector('input[type=checkbox]').checked=false;
      });
      const all=root.querySelector("#all-members");if(all)all.checked=false;
      const empty=root.querySelector(".roster-no-match");if(empty)empty.hidden=visible!==0;
    };
  }
  function roster(c) {
    if(!c)return;
    const list=members(c.id);
    show(c.name+" · Roster",`<div id="roster" class="simple-roster" data-room="${esc(c.id)}">
      <p class="roster-info">Grade ${esc(c.grade)} · ${esc(c.year)} · ${list.length} ${list.length===1?"learner":"learners"}</p>
      ${rosterSearch()}
      ${!c.archived&&list.length?'<div class="roster-select-tools"><label><input type="checkbox" id="all-members"> Select visible</label>'+btn("Reset selected","resetSelected","","btn","key-round")+'</div>':""}
      ${list.map(id=>`<div class="member-line roster-learner ${c.archived?"":"roster-editable"}"><div class="roster-name">${c.archived?"":'<input type="checkbox" value="'+esc(id)+'" aria-label="Select '+person(id)+'">'}<button type="button" class="roster-student-open" data-action="learnerRecord" data-value="${esc(id)}" aria-label="View academic record for ${person(id)}">${learnerAvatar(id)}<span>${person(id)}</span></button></div>
        ${c.archived?"":'<div class="roster-row-actions">'+(`<button type="button" class="tool lrn-tool" data-action="lrn" data-value="${esc(id)}" aria-label="Set or update LRN${demo?" (unavailable in demo)":""}" title="Set or update LRN" ${demo?"disabled":""}>LRN</button>`)+tool("Reset password","resetOne",id,"key-round")+tool("Remove from class","removeMember",id,"trash-2")+'</div>'}</div>`).join("")}
      <p class="roster-no-match" ${list.length?"hidden":""}>${list.length?"No matching learners.":"No learners yet."}</p></div>`,c);
    const root=document.getElementById("roster");bindRosterSearch(root);bindRosterSelection(root);refreshRosterPhotos();
  }
  let rosterMemory=null;
  function rememberRoster(){
    const root=document.getElementById("roster");
    if(!root?.classList.contains("simple-roster"))return;
    rosterMemory={room:root.dataset.room,search:root.querySelector('input[type=search]')?.value||"",checked:[...root.querySelectorAll(".roster-learner input:checked")].map(n=>n.value),scroll:modal.scrollTop};
  }
  function restoreRoster(c){
    roster(c);
    if(rosterMemory?.room!==c.id)return;
    const root=document.getElementById("roster"),search=root.querySelector("input[type=search]");
    search.value=rosterMemory.search;search.dispatchEvent(new Event("input",{bubbles:true}));
    root.querySelectorAll(".roster-learner:not([hidden]) input[type=checkbox]").forEach(n=>{n.checked=rosterMemory.checked.includes(n.value);n.dispatchEvent(new Event("change",{bubbles:true}))});
    modal.scrollTop=rosterMemory.scroll;
  }
  const recordDate=value=>{const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleString("en",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):""};
  function studentRecord(c,id,refresh=true){
    if(!c||!members(c.id).includes(id))return;
    const parts=["Activity","Performance task"].map((kind,index)=>{
      const items=data.assignments.filter(a=>a.class_id===c.id&&a.kind===kind).map(a=>{
        const attempts=data.submissions.filter(s=>s.assignment_id===a.id&&s.student_id===id&&!s.cleared).sort((a,b)=>b.version-a.version);
        return {a,attempts};
      }).filter(x=>x.attempts.length).sort((a,b)=>String(b.attempts[0].created_at||"").localeCompare(String(a.attempts[0].created_at||"")));
      const finalized=items.filter(({attempts})=>{const r=review(attempts[0].id);return r&&!r.revise&&!attempts[0].requested&&r.score!=null&&Number.isFinite(Number(r.score))});
      const earned=finalized.reduce((n,{attempts})=>n+Number(review(attempts[0].id).score),0),possible=finalized.reduce((n,{a})=>n+Number(a.points||0),0);
      return {kind,index,items,finalized,earned,possible};
    });
    const submitted=parts.reduce((n,p)=>n+p.items.length,0),graded=parts.reduce((n,p)=>n+p.finalized.length,0);
    const scoreRow=(a,s,older=false)=>{
      const r=review(s.id),rated=r?.score!=null&&Number.isFinite(Number(r.score)),status=r?.revise?"Revision requested":s.requested?"Resubmission requested":rated?"Graded":r?"Not rated":"Awaiting review";
      const tone=r?.revise||s.requested?"attention":rated?"graded":"pending";
      const late=Date.parse(s.created_at)>Date.parse(a.due_at);
      return `<button type="button" class="learner-work-row ${older?"older-attempt":""}" data-action="learnerReview" data-value="${esc(s.id)}"><i aria-hidden="true" class="learner-work-icon ${a.kind==="Performance task"?"performance":""}"></i><span class="learner-work-info"><strong>${esc(older?"Attempt "+s.version:a.title)}</strong><small>${older?"":"Attempt "+esc(s.version)+" · "}${esc(recordDate(s.created_at))}${late?" · Late":""}${a.archived?" · Archived":""}</small></span><span class="learner-work-grade"><b>${rated?esc(r.score)+" / "+esc(a.points):"— / "+esc(a.points)}</b><small data-tone="${tone}">${status}</small></span>${icon("chevron-right",16)}</button>`;
    };
    show("Student record",`<div id="learner-record" data-room="${esc(c.id)}" data-student="${esc(id)}">
      <div class="learner-record-head">${learnerAvatar(id)}<div><h3>${person(id)}</h3><p>${esc(c.name)} · Grade ${esc(c.grade)} · ${esc(c.year)}</p></div></div>
      <div class="learner-record-summary"><div><strong>${submitted}</strong><span>Submitted work</span></div><div><strong>${graded}</strong><span>Graded</span></div><div><strong>${submitted-graded}</strong><span>Pending / revision</span></div></div>
      ${parts.map(p=>`<section class="learner-work-section"><header><h3>${p.index?"Performance tasks":"Activities"} <small>(${p.items.length})</small></h3><span>${p.finalized.length?"Graded points: "+esc(p.earned)+" / "+esc(p.possible):"No finalized grades"}</span></header>
      ${p.items.length?p.items.map(({a,attempts})=>`<div class="learner-work-entry">${scoreRow(a,attempts[0])}${attempts.length>1?'<details class="learner-attempt-history"><summary>Previous attempts ('+(attempts.length-1)+')</summary>'+attempts.slice(1).map(s=>scoreRow(a,s,true)).join("")+'</details>':""}</div>`).join(""):'<p class="learner-record-empty">No submitted '+(p.index?"performance tasks":"activities")+' yet.</p>'}
      </section>`).join("")}
      <div class="learner-record-actions">${btn("Back to roster","learnerRecordBack",c.id,"btn","arrow-left")}${!demo?btn("Refresh record","learnerRecordRefresh",id,"btn","refresh-cw"):""}</div>
    </div>`,c);
    const root=document.getElementById("learner-record");
    if(refresh&&!demo)refreshLearnerRecord(c.id,id).then(ok=>{if(ok&&root.isConnected&&modal.open){const openAttempts=[...root.querySelectorAll("details")].map(n=>n.open),y=modal.scrollTop;studentRecord(c,id,false);document.querySelectorAll("#learner-record details").forEach((n,i)=>n.open=!!openAttempts[i]);modal.scrollTop=y}}).catch(()=>{if(root.isConnected&&modal.open)toast("Showing last loaded record. Refresh to retry.")});
  }
  function learnerOptions(c,id){
    if(!c||c.archived||!members(c.id).includes(id))return;
    show("Student details",`<div id="roster" class="learner-options" data-room="${esc(c.id)}">
      <div class="roster-person">${learnerAvatar(id)}<strong>${person(id)}</strong></div>
      ${demo?"":btn("Set or update LRN","lrn",id,"member-action","key-round")}
      ${btn("Reset password","resetOne",id,"member-action","key-round")}
      ${btn("Reset multiple passwords","bulkReset",c.id,"member-action","users")}
      ${btn("Remove from class","removeMember",id,"member-action","trash-2")}
      <div class="dialog-actions">${btn("Back to roster","roster",c.id,"btn","arrow-left")}</div>
    </div>`,c);
  }
  function bulkReset(c){
    if(!c||c.archived)return;
    const list=members(c.id);
    show("Reset multiple passwords",`<div id="roster" class="bulk-roster" data-room="${esc(c.id)}">${rosterSearch()}
      <div class="row"><label><input type="checkbox" id="all-members"> Select visible</label>${btn("Reset selected","resetSelected","","plain","key-round")}</div>
      ${list.map(id=>`<div class="member-line"><label><input type="checkbox" value="${esc(id)}">${learnerAvatar(id)}${person(id)}</label></div>`).join("")}
      <p class="roster-no-match" hidden>No matching learners.</p><div class="dialog-actions">${btn("Back to roster","roster",c.id,"btn","arrow-left")}</div>
    </div>`,c);
    const root=document.getElementById("roster");bindRosterSearch(root);
    root.querySelector("#all-members").onchange=e=>root.querySelectorAll(".member-line:not([hidden]) input").forEach(box=>box.checked=e.target.checked);
  }
  async function confirmMembers(action, id) {
    const root = document.getElementById("roster");
    const room=cls(root.dataset.room);
    const ids =
      action === "resetSelected"
        ? Array.from(
            root.querySelectorAll(".member-line:not([hidden]) input:checked"),
            (x) => x.value,
          )
        : [id];
    const remove = action === "removeMember";
    if (!ids.length) {
      modal.querySelector("[role=alert]").textContent =
        "Select at least one learner.";
      return;
    }
    if(remove)return show("Remove learner?",`<p>${person(id)} will leave the class. Their account and work will be kept.</p><form id="members" data-op="remove-student" data-room="${root.dataset.room}" data-ids="${id}"><div class="dialog-actions">${btn("Cancel","roster",root.dataset.room)+submit("Remove learner")}</div></form>`,room);
    const target=ids.length===1?(data.profiles.find(p=>p.id===ids[0])?.name||"this learner"):ids.length+" selected learners";
    if(!await ask(ids.length===1?"Reset password?":"Reset passwords?","Continue to set a new password for "+target+"? Their current sign-in password will only change after you confirm the new password.","Continue"))return;
    if(!modal.open||!root.isConnected)return;
    const passwordBox=(label)=>'<label>'+label+'<input type="password" required minlength="12" maxlength="72" autocomplete="new-password"></label>';
    show(ids.length===1?"Reset password":"Reset passwords",`<form id="members" data-room="${root.dataset.room}" data-op="reset-student-passwords" data-ids="${ids.join(",")}">
    <p>Choose a new password for ${ids.length} learner${ids.length===1?"":"s"}. Use 12–72 characters. This replaces the password across all classes.</p>
    ${ids.length===1?'<input type="hidden" name="mode" value="each">':'<label>Reset mode<select name="mode"><option value="shared">Same password for everyone</option><option value="each">Enter a new password for each learner</option></select></label>'}
    <div class="reset-inputs"></div><label class="reveal-reset"><input type="checkbox" name="reveal"> Show passwords</label>
    <div class="dialog-actions">${btn("Cancel","roster",root.dataset.room)+submit(ids.length===1?"Reset password":"Reset passwords")}</div></form>`,room);
    const f=modal.querySelector("#members"),mode=f.elements.mode,box=f.querySelector(".reset-inputs");
    function update(){
      f.elements.reveal.checked=false;
      f.querySelector(".reveal-reset").hidden=false;
      box.innerHTML=mode.value==="each"?ids.map(id=>passwordBox(ids.length===1?"New password · "+person(id):person(id))).join(""):"<p>"+ids.map(person).join(", ")+"</p>"+(mode.value==="shared"?passwordBox("Shared password")+"<small>Ask everyone to change it immediately.</small>":"");
    }
    mode.onchange=update;update();
    f.elements.reveal.onchange=e=>box.querySelectorAll("input").forEach(i=>i.type=e.target.checked?"text":"password");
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
    else {
      const inputs=Array.from(f.querySelectorAll(".reset-inputs input"));
      const invalid=inputs.find(i=>i.value.trim()!==i.value||new TextEncoder().encode(i.value).length>72);
      if(invalid)throw Error("Use up to 72 bytes and remove spaces at the beginning or end.");
      const passwords=ids.map((_,i)=>inputs[f.elements.mode.value==="shared"?0:i].value);
      const results=[];
      for(let i=0;i<ids.length;i+=2){
        progress("Resetting "+(i+1)+"–"+Math.min(i+2,ids.length)+" of "+ids.length+" learners…");
        try{
          const {data:batch,error}=await api.functions.invoke(op,{body:{...body,student_ids:ids.slice(i,i+2),passwords:passwords?.slice(i,i+2)}});
          if(error||!batch?.results)break;
          results.push(...batch.results);
          if(batch.processed<batch.requested||batch.results.some(r=>r.status===429))break;
        }catch{break}
      }
      credentials((title,html)=>show(title,html,cls(body.class_id)),esc,ids.map((id,i)=>({name:data.profiles.find(p=>p.id===id)?.name,username:results[i]?.username,password:results[i]?.ok?results[i].temporary_password:"",status:results[i]?.error})),spreadsheet,"Password reset results");
      return;
    }
    const { data: result, error } = await api.functions.invoke(op, { body });
    if (error) throw error;
    if (result.results) {
      show(
        "Student accounts",
        `<p>Share each sign-in privately. Passwords are shown once. ${result.processed < result.requested ? "Processed " + result.processed + " of " + result.requested + ". Check the roster before retrying." : ""}</p>${result.results.map((r) => `<div class="account-result"><b>${op === "create-students" ? esc(body.students[r.index].name) : person(ids[r.index])}</b> ${r.ok ? `<code>${esc(r.username || "")}</code> <code>${esc(r.password || r.temporary_password)}</code>` : "Could not complete this request. Check the roster."}</div>`).join("")}`,
        cls(body.class_id),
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
      case "classMenu":
        classMenu(c);
        break;
      case "learnerRecord":
        rememberRoster();
        studentRecord(cls(document.getElementById("roster")?.dataset.room),v);
        break;
      case "learnerRecordBack":
        if(c)restoreRoster(c);
        break;
      case "learnerRecordRefresh":
        studentRecord(cls(document.getElementById("learner-record")?.dataset.room),v);
        break;
      case "learnerRecordReturn": {
        const [room,id]=String(v).split("|");render();studentRecord(cls(room),id);break;
      }
      case "learnerOptions":
        learnerOptions(cls(document.getElementById("roster")?.dataset.room),v);
        break;
      case "bulkReset":
        bulkReset(c);
        break;
      case "roster":
        roster(c);
        break;
      case "batch":
        show(
          "Add students",
          `<form id="members" data-op="create-students" data-room="${v}"><label>One name per line · up to 20 students<textarea name="names" required autofocus></textarea></label>${submit("Generate accounts")}</form>`,
          c,
        );
        break;
      case "removeMember":
      case "resetSelected":
      case "resetOne":
        confirmMembers(action, v).catch(error=>toast(error?.message||"Unable to open student account controls."));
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
          c,
        );
        break;
      default:
        return false;
    }
    return true;
  }
  return { card, covers, record, act, manage, spreadsheet, refreshRosterPhotos };
}

