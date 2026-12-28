import {filesIn} from "./r2-storage.js?v=57";
import {previewMaterial,mountMaterial} from "./material-viewer.js?v=59";
const bucket="wordside-outputs";
const allowed=/\.(pdf|txt|docx|pptx|webp|png|jpe?g|mp3|m4a|webm)$/i;
export function filePicker(a){
 return '<fieldset class="output-box output-attachments"><legend>Attach output · '+(a.require_output?"Required":"Optional")+'</legend><small>PDF, DOCX, PPTX, TXT, JPG, PNG, WebP, MP3, M4A or WebM · 10 files, 15 MB each</small><label class="btn">Attach files<input type="file" multiple accept=".pdf,.docx,.pptx,.txt,.jpg,.jpeg,.png,.webp,.mp3,.m4a,.webm"></label><div data-files></div><small role="status"></small></fieldset>';
}
function storage(key,value,mode){
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open("wordside-output-drafts",1);
  open.onupgradeneeded=()=>open.result.createObjectStore("files");
  open.onerror=()=>reject(open.error);
  open.onsuccess=()=>{
   const db=open.result,tx=db.transaction("files",mode==="get"?"readonly":"readwrite"),store=tx.objectStore("files");
   const req=mode==="get"?store.get(key):value.length?store.put(value,key):store.delete(key);
   tx.oncomplete=()=>{db.close();resolve(req.result)};
   tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
export async function bindFiles(form,key){
 const box=form.querySelector(".output-attachments"),input=box.querySelector("input"),target=box.querySelector("[data-files]"),status=box.querySelector("[role=status]");
 input.disabled=true;form.filesReady=false;
 let files=[];
 function draw(){
  form.outputFiles=files;
  target.replaceChildren(...files.map((file,i)=>{
   const row=document.createElement("div"),del=document.createElement("button");
   row.textContent=file.name+" · "+Math.ceil(file.size/1024)+" KB ";
   del.type="button";del.className="btn";del.textContent="Remove";
   del.onclick=()=>{files.splice(i,1);save()};row.append(del);return row;
  }));
 }
 async function save(){
  draw();status.textContent="Saving files…";
  try{await storage(key,files);status.textContent=files.length?"Files saved on this device until submission.":""}
  catch{status.textContent="Could not save files offline. Keep this page open."}
 }
 try{files=await storage(key,null,"get")||[];if(files.length)status.textContent="Recovered files. Review them before submitting."}catch{status.textContent="Offline file recovery unavailable."}
 input.disabled=false;form.filesReady=true;draw();
 input.onchange=()=>{
  const add=Array.from(input.files);input.value="";
  if(add.length+files.length>10||add.some(f=>!allowed.test(f.name)||!f.size||f.size>15728640||f.name.length>200)){status.textContent="Check the file type, name, size and number of attachments.";return}
  files.push(...add);save();
 };
}
export async function sendOutput({form,a,api,user,save,payload,key,progress}){
 const files=form.outputFiles||[],outputs=[],client=api?filesIn(api,bucket):null;
 if(!form.filesReady)throw Error("Wait for draft recovery.");
 if(a.require_output&&!files.length)throw Error("Attach the required output.");
 if(!payload.body.trim()&&!files.length)throw Error("Enter a response or attach a file.");
 if(!navigator.onLine)throw Error("Offline. Reconnect and submit your saved draft.");
 if(files.length&&!client)throw Error("Sign in to upload files.");
 const peers=new FormData(form).getAll("partner");
 if(form.querySelector("[name=partner]")&&!peers.length)throw Error("Select a classmate.");
 if(a.team_mode==="group"&&peers.length>=a.member_limit)throw Error("Choose fewer classmates.");
 let attempted=false;
 const timeout=new AbortController();
 const stop=setTimeout(()=>timeout.abort(),120000);
 try{
  for(const file of files){
   progress("Uploading "+(outputs.length+1)+" of "+files.length+"…");
   const path=user+"/"+a.id+"/"+crypto.randomUUID()+"."+file.name.split(".").pop().toLowerCase();
   const {error}=await client.upload(path,file,{contentType:file.type,signal:timeout.signal});
   if(error)throw Error("Upload failed. Check the file type and connection, then retry.");
   outputs.push({name:file.name,path});
  }
  progress("Confirming submission…");
  attempted=true;
  await save("submissions",{...payload,body:payload.body.trim()?payload.body:"Attached output",outputs,peers});
  try{localStorage.removeItem(key)}catch{}
  storage(key,[]).catch(()=>{});
 }catch(e){
  if(outputs.length&&(!attempted||/^[A-Z0-9]{5}$/.test(e.code||"")))await client.remove(outputs.map(f=>f.path)).catch(()=>{});
  if(attempted)throw Error("Submission unconfirmed. Refresh to check your team and attempts before retrying.");
  throw e;
 }finally{clearTimeout(stop)}
}
export async function loadOutput(api,file){
 const {data,error}=await filesIn(api,bucket).download(file.path);
 if(error)throw error;
 return data;
}
export async function getOutput(api,file){
 if(file)await previewMaterial(file,f=>loadOutput(api,f));
}
export function mountOutput(host,api,file){
 return mountMaterial(host,file,f=>loadOutput(api,f));
}
export function peerPicker(a,rows,user,esc){
 const list=rows.filter(x=>x.member!==user&&!x.num);
 return '<fieldset class="output-box"><legend>'+(a.team_mode==="pair"?"Choose your partner":"Choose up to "+(a.member_limit-1)+" classmates")+'</legend><p>Your team is saved when you submit. You will be the leader.</p><div class="room-scroll">'+(list.map(x=>'<label><input type="'+(a.team_mode==="pair"?"radio":"checkbox")+'" name="partner" value="'+x.member+'">'+esc(x.display_name)+'</label>').join("")||"Last learner remaining. You can submit alone.")+'</div></fieldset>';
}


