import {ask} from "./dialogs.js?v=66";
import {rubricFor} from "./assessment.js?v=55";
import {sheetJS} from "./sf1.js";
const clean=v=>String(v??"").trim();
export function parseRubricRows(rows,type){
 const headers=type==="holistic"?["level","points","description"]:["criterion","points","description"];
 const at=rows.findIndex(r=>headers.slice(0,2).every(h=>r.some(v=>clean(v).toLowerCase()===h)));
 if(at<0)throw Error("Use the "+type+" sheet with "+headers.join(", ")+" columns.");
 const keys=rows[at].map(v=>clean(v).toLowerCase());
 return rows.slice(at+1).filter(r=>r.some(v=>clean(v))).map(r=>({text:clean(r[keys.indexOf(headers[0])]),points:clean(r[keys.indexOf("points")]),description:clean(r[keys.indexOf("description")])}));
}
export function normalizeRubric(rows,type){
 const list=rows.filter(r=>clean(r.text)||clean(r.points)||clean(r.description)).map(r=>{
  const text=clean(r.text),raw=clean(r.points),points=Number(raw),description=clean(r.description);
  if(!text||!raw||!Number.isInteger(points)||points<(type==="holistic"?0:1)||points>1000||text.length>5000||description.length>5000)throw Error("Complete each rubric row with a name and valid whole-number points.");
  return {text,points,...(description?{description}:{})};
 });
 if(list.length>40)throw Error("Use no more than 40 rubric rows.");
 let result=list;
 if(type==="holistic"&&list.length){
  if(list.length<2||new Set(list.map(r=>r.points)).size!==list.length||!Math.max(...list.map(r=>r.points)))throw Error("Use at least two distinct holistic score levels, with a positive maximum.");
  result=[{text:"Overall performance",points:Math.max(...list.map(r=>r.points)),kind:"holistic",levels:list.sort((a,b)=>b.points-a.points)}];
 }
 if(JSON.stringify(result).length>=10000)throw Error("Please shorten the rubric descriptions.");
 return result;
}
export const rubricTotal=(rows,type)=>type==="holistic"?Math.max(0,...rows.map(r=>Number(r.points)||0)):rows.reduce((sum,r)=>sum+(Number(r.points)||0),0);
export function rubricTemplate(XLSX){
 const book=XLSX.utils.book_new();
 const sheets=[
  ["Analytic", [["Criterion","Points","Description"],["Content",5,"Ideas are clear and accurate."],["Organization",5,"Ideas are logically organized."],["Evidence",5,"Relevant evidence supports the response."],["Language and mechanics",5,"Writing is clear with appropriate grammar and spelling."]]],
  ["Holistic",[["Level","Points","Description"],["Excellent",20,"Complete, accurate and well-organized response."],["Proficient",15,"Mostly complete and clear response."],["Developing",10,"Partial response; important details need improvement."],["Beginning",5,"Limited response."],["No evidence",0,"No assessable response."]]]
 ];
 for(const [name,rows] of sheets){
  const sheet=XLSX.utils.aoa_to_sheet(rows);
  sheet["!cols"]=[{wch:28},{wch:12},{wch:75}];
  XLSX.utils.book_append_sheet(book,sheet,name);
 }
 return book;
}
export function bindRubric(f,{tool,toast,onChange}){
 const root=f.querySelector(".rubric-editor"),box=root.querySelector(".rubric-rows"),type=root.querySelector("[data-rubric-type]"),file=root.querySelector("[data-rubric-file]"),note=root.querySelector("[data-rubric-note]");
 let current="analytic";
 function rows(){return [...box.querySelectorAll(".rubric-row")].map(row=>({text:row.querySelector("input[type=text]").value,points:row.querySelector("input[type=number]").value,description:row.querySelector("textarea").value}))}
 function add(v={}){
  const row=document.createElement("div");row.className="rubric-row";
  row.innerHTML='<input type="text" aria-label="'+(current==="holistic"?"Performance level":"Criterion name")+'" maxlength="5000" placeholder="'+(current==="holistic"?"e.g. Excellent":"e.g. Evidence")+'"><input type="number" aria-label="Points" min="'+(current==="holistic"?0:1)+'" max="1000" step="1" placeholder="0">'+tool("Remove rubric row","removeCriterion","","trash-2")+'<textarea aria-label="Description" maxlength="5000" rows="2" placeholder="Description / expectations (optional)"></textarea>';
  const [name,points]=row.querySelectorAll("input");name.value=v.text||"";points.value=v.points??"";row.querySelector("textarea").value=v.description||"";box.append(row);return row;
 }
 function replace(kind,list=[]){current=kind;type.value=kind;box.replaceChildren();root.querySelector(".rubric-heading span").textContent=kind==="holistic"?"Performance level":"Criterion";root.querySelector("[data-action=addCriterion]").lastChild.textContent=kind==="holistic"?"Add level":"Add criterion";note.textContent=kind==="holistic"?"Choose one level for the whole work. The highest level sets total points.":"Score each criterion separately; points are added.";list.forEach(add);if(!list.length){add();add()}onChange();}
 type.addEventListener("change",async()=>{const next=type.value;if(rows().some(r=>clean(r.text)||clean(r.points)||clean(r.description))&&!await ask("Switch rubric type?", "This clears the current rubric rows.", "Switch type")){type.value=current;return}replace(next)});
 file.addEventListener("change",async()=>{const selected=file.files[0];if(!selected)return;file.disabled=true;try{
  if(selected.size>5*1024*1024)throw Error("Choose a rubric workbook smaller than 5 MB.");
  const XLSX=await sheetJS(),book=XLSX.read(await selected.arrayBuffer(),{type:"array"});
  const name=book.SheetNames.find(s=>s.toLowerCase()===current)||book.SheetNames[0];
  const list=parseRubricRows(XLSX.utils.sheet_to_json(book.Sheets[name],{header:1,defval:"",blankrows:false,raw:true}),current);
  normalizeRubric(list,current);if(!list.length)throw Error("The rubric has no rows.");
  if(rows().some(r=>clean(r.text)||clean(r.points)||clean(r.description))&&!await ask("Replace rubric?", "The imported rows will replace your current criteria.", "Replace"))return;
  replace(current,list);toast("Rubric imported. Review the rows before publishing.");
 }catch(e){toast(e.message||"Unable to import rubric.")}finally{file.value="";file.disabled=false}});
 const download=root.querySelector("[data-rubric-download]");
 download.addEventListener("click",async()=>{
  download.disabled=true;
  try{const XLSX=await sheetJS();XLSX.writeFile(rubricTemplate(XLSX),"Wordside-Rubric-Template.xlsx");}
  catch(e){toast("Unable to download the Excel template. Please try again.");}
  finally{download.disabled=false}
 });
 replace("analytic");
 return {add,rows,total:()=>rubricTotal(rows(),current),collect:()=>normalizeRubric(rows(),current),restore:r=>replace(r[0]?.kind==="holistic"?"holistic":"analytic",r[0]?.kind==="holistic"?r[0].levels:r)};
}
export function rubricPreview(a,esc){
 const rubric=rubricFor(a);if(!rubric.length)return "";
 const holistic=rubric[0]?.kind==="holistic",items=holistic?rubric[0].levels:rubric;
 if(!Array.isArray(items))return "";
 return '<details class="rubric-preview"><summary>'+(holistic?"Holistic rubric":"Analytic rubric")+'</summary><p>'+(holistic?"One overall performance level":"Points from each criterion are added")+'</p><ul>'+items.map(r=>'<li><strong>'+esc(r.text)+' · '+esc(r.points)+' pts</strong>'+(r.description?'<p>'+esc(r.description)+'</p>':"")+'</li>').join("")+'</ul></details>';
}
