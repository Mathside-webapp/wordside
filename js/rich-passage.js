export const RICH_PREFIX="wordside-rich:v1\n";
export const MATERIAL_LIMIT=100000000;
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const allowed=new Set(["P","DIV","BR","H2","H3","H4","B","STRONG","I","EM","U","S","SPAN","FONT","UL","OL","LI","BLOCKQUOTE"]);
const fonts=["Georgia","Arial","Times New Roman","Verdana","Courier New","Literata","Plus Jakarta Sans"];
const sizes={1:"10px",2:"12px",3:"16px",4:"18px",5:"24px",6:"32px",7:"48px","xx-small":"10px","x-small":"12px",small:"14px",medium:"16px",large:"18px","x-large":"24px","xx-large":"32px","xxx-large":"48px"};
const wraps=["inline","square-left","square-right","tight-left","tight-right","through-left","through-right","top-bottom","behind","front"];
const imgMimes=["image/png","image/jpeg","image/webp"];
const safeWidth=v=>Math.max(15,Math.min(100,Math.round(Number(v)||50)));
function makeImage(id,wrap,width,alt){
 const span=document.createElement("span");span.className="ws-inline-image";span.dataset.inlineId=id;span.dataset.wrap=wraps.includes(wrap)?wrap:"inline";span.dataset.width=safeWidth(width);span.style.setProperty("--ws-image-width",span.dataset.width+"%");span.contentEditable="false";
 const img=document.createElement("img");img.alt=String(alt||"Passage image").slice(0,200);img.draggable=false;span.append(img);return span;
}
function cleanStyle(src,dst){
 const style=src.style;
 if(["left","center","right","justify"].includes(style.textAlign||src.getAttribute("align")))dst.style.textAlign=style.textAlign||src.getAttribute("align");
 let family=(style.fontFamily||src.getAttribute("face")||"").replace(/['"]/g,"").split(",")[0].trim();
 if(fonts.includes(family))dst.style.fontFamily=family;
 let size=style.fontSize||src.getAttribute("size");if(sizes[size])size=sizes[size];if(/^\d+(?:\.\d+)?px$/.test(size||"")&&parseFloat(size)>=9&&parseFloat(size)<=64)dst.style.fontSize=size;
 const c=style.color||src.getAttribute("color");if(c&&/^(#[0-9a-f]{3,8}|rgb\([\d, .%]+\)|rgba\([\d, .%]+\)|[a-z]{3,20})$/i.test(c))dst.style.color=c;
 if(["bold","600","700","800","900"].includes(style.fontWeight))dst.style.fontWeight="bold";
 if(style.fontStyle==="italic")dst.style.fontStyle="italic";
 if((style.textDecorationLine||style.textDecoration).includes("underline"))dst.style.textDecoration="underline";
}
export function sanitizeRich(html){
 const template=document.createElement("template");template.innerHTML=String(html||"");const out=document.createElement("div");
 function copy(src,parent){
  if(src.nodeType===Node.TEXT_NODE){parent.append(document.createTextNode(src.textContent));return}
  if(src.nodeType!==Node.ELEMENT_NODE)return;
  if(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","SVG","MATH","LINK","META","IMG","VIDEO","AUDIO"].includes(src.tagName))return;
  if(src.dataset.inlineId&&idPattern.test(src.dataset.inlineId)){
   const el=makeImage(src.dataset.inlineId,src.dataset.wrap,src.dataset.width,src.querySelector("img")?.alt||"Passage image");parent.append(el);return;
  }
  if(!allowed.has(src.tagName)){for(const child of src.childNodes)copy(child,parent);return}
  const el=document.createElement(src.tagName==="FONT"?"span":src.tagName.toLowerCase());
  cleanStyle(src,el);for(const child of src.childNodes)copy(child,el);parent.append(el);
 }
 for(const child of template.content.childNodes)copy(child,out);return out.innerHTML;
}
export function richHTML(source,legacy){
 return String(source||"").startsWith(RICH_PREFIX)?sanitizeRich(source.slice(RICH_PREFIX.length)):legacy(source||"");
}
export async function loadInlineImages(root,attachments,fetchBlob){
 if(!root)return;
 const list=Array.from(root.querySelectorAll(".ws-inline-image[data-inline-id]"));
 await Promise.all(list.map(async wrap=>{
  const file=(attachments||[]).find(x=>x.inline_id===wrap.dataset.inlineId&&imgMimes.includes(x.type));
  const img=wrap.querySelector("img");if(!file||!img)return;
  try{const blob=await fetchBlob(file);if(!blob||!root.contains(wrap))return;const url=URL.createObjectURL(blob);const drop=()=>URL.revokeObjectURL(url);const observe=new MutationObserver(()=>{if(!wrap.isConnected||!root.contains(wrap)){drop();observe.disconnect()}});observe.observe(document.body,{childList:true,subtree:true});img.addEventListener("error",()=>{drop();observe.disconnect()},{once:true});img.src=url;img.loading="eager";if(wrap.dataset.wrap.startsWith("through"))wrap.style.setProperty("shape-outside",`url("${url}")`)}catch{}
 }));
}
export const richMarkup=`<div class="rich-toolbar" role="group" aria-label="Passage formatting">
 <button type="button" data-cmd="formatBlock" data-val="h3" title="Heading" aria-label="Heading">T</button>
 <button type="button" data-cmd="bold" title="Bold" aria-label="Bold"><b>B</b></button><button type="button" data-cmd="italic" title="Italic" aria-label="Italic"><i>I</i></button><button type="button" data-cmd="underline" title="Underline" aria-label="Underline"><u>U</u></button>
 <label class="rich-color" title="Text color"><span>A</span><input type="color" value="#342747" aria-label="Text color"></label>
 <select data-cmd="fontName" aria-label="Font family" title="Font family"><option value="">Font</option>${fonts.map(n=>`<option>${n}</option>`).join("")}</select>
 <select data-cmd="fontSize" aria-label="Font size" title="Font size"><option value="">Size</option>${[["1",10],["2",12],["3",16],["4",18],["5",24],["6",32],["7",48]].map(([v,n])=>`<option value="${v}">${n} px</option>`).join("")}</select>
 ${[["justifyLeft","Align left","≡"],["justifyCenter","Align center","≡"],["justifyRight","Align right","≡"],["justifyFull","Justify","≡"],["insertOrderedList","Numbered list","1."],["insertUnorderedList","Bulleted list","•"]].map(([cmd,label,symbol])=>`<button type="button" data-cmd="${cmd}" title="${label}" aria-label="${label}">${symbol}</button>`).join("")}
 <button type="button" id="rich-insert-image" title="Insert image" aria-label="Insert image"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 5 5 4-4 4 4"/></svg></button><input hidden type="file" id="rich-image-input" accept="image/jpeg,image/png,image/webp" aria-label="Choose inline image">
 <button type="button" id="rich-preview" title="Preview passage">Preview</button></div>
 <div id="passage-editor" class="rich-passage-editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Passage" data-placeholder="Write or paste a passage…"></div>
 <textarea id="passage" name="passage" hidden aria-hidden="true"></textarea>
 <div class="rich-image-tools" hidden><label>Wrap text<select id="rich-wrap"><option value="inline">In line with text</option><optgroup label="Square"><option value="square-left">Left</option><option value="square-right">Right</option></optgroup><optgroup label="Tight"><option value="tight-left">Left</option><option value="tight-right">Right</option></optgroup><optgroup label="Through (transparent shape)"><option value="through-left">Left</option><option value="through-right">Right</option></optgroup><option value="top-bottom">Top and bottom</option><option value="behind">Behind text</option><option value="front">In front of text</option></select></label><label>Image width <input id="rich-width" type="range" min="15" max="100" value="50"></label><button id="rich-remove" type="button" class="btn">Remove image</button></div><small class="rich-status" role="status"></small><article class="prose rich-passage-view" hidden></article>`;
export function bindRich(form,{source,editing,canInsert,legacy,loadImage,attachmentCount}){
 const area=form.querySelector(".passage-area"),editor=area.querySelector("#passage-editor"),hidden=area.querySelector("#passage"),preview=area.querySelector("article"),toolbar=area.querySelector(".rich-toolbar"),imageTools=area.querySelector(".rich-image-tools"),wrapField=area.querySelector("#rich-wrap"),widthField=area.querySelector("#rich-width"),status=area.querySelector(".rich-status"),imageInput=area.querySelector("#rich-image-input"),imageButton=area.querySelector("#rich-insert-image"),previewButton=area.querySelector("#rich-preview");
 const pending=new Map(),urls=new Map();let range=null,selected=null;
 editor.innerHTML=richHTML(source?.passage,legacy);if(source&&!editing){editor.querySelectorAll("[data-inline-id]").forEach(n=>n.remove());}
 if(editing&&source)loadInlineImages(editor,source.attachments,loadImage);
 const retain=()=>{const ids=new Set([...editor.querySelectorAll("[data-inline-id]")].map(x=>x.dataset.inlineId));for(const [id,url] of urls)if(!ids.has(id)){URL.revokeObjectURL(url);urls.delete(id);pending.delete(id)}};
 const sync=()=>{retain();const html=sanitizeRich(editor.innerHTML);hidden.value=(editor.textContent.trim()||editor.querySelector("[data-inline-id]"))?RICH_PREFIX+html:"";return hidden.value};
 const remember=()=>{const s=getSelection();if(s?.rangeCount&&editor.contains(s.anchorNode)&&editor.contains(s.focusNode))range=s.getRangeAt(0).cloneRange()};
 const restore=()=>{editor.focus();const s=getSelection();s.removeAllRanges();if(range&&editor.contains(range.commonAncestorContainer))s.addRange(range);else{const r=document.createRange();r.selectNodeContents(editor);r.collapse(false);s.addRange(r)}};
 function command(cmd,val){if(editor.hidden)return;restore();document.execCommand("styleWithCSS",false,true);document.execCommand(cmd,false,val||null);remember();sync();}
 toolbar.addEventListener("pointerdown",e=>{if(e.target.closest("button[data-cmd]"))e.preventDefault()});
 toolbar.addEventListener("click",e=>{const b=e.target.closest("button[data-cmd]");if(b)command(b.dataset.cmd,b.dataset.val)});
 toolbar.querySelectorAll("select[data-cmd]").forEach(s=>s.onchange=()=>{if(s.value)command(s.dataset.cmd,s.value);s.value=""});
 toolbar.querySelector("[type=color]").oninput=e=>command("foreColor",e.target.value);
 editor.addEventListener("keyup",remember);editor.addEventListener("pointerup",remember);editor.addEventListener("input",sync);
 editor.addEventListener("paste",e=>{e.preventDefault();document.execCommand("insertText",false,e.clipboardData.getData("text/plain"));sync()});
 editor.addEventListener("drop",e=>e.preventDefault());
 function selectImage(el){selected?.classList.remove("selected");selected=el;imageTools.hidden=!selected;if(selected){selected.classList.add("selected");wrapField.value=selected.dataset.wrap;widthField.value=selected.dataset.width}}
 editor.addEventListener("click",e=>selectImage(e.target.closest(".ws-inline-image")));
 function editImage(){if(!selected)return;selected.dataset.wrap=wrapField.value;selected.dataset.width=safeWidth(widthField.value);selected.style.setProperty("--ws-image-width",selected.dataset.width+"%");const url=urls.get(selected.dataset.inlineId)||selected.querySelector("img")?.getAttribute("src");if(url&&selected.dataset.wrap.startsWith("through"))selected.style.setProperty("shape-outside",`url("${url}")`);else selected.style.removeProperty("shape-outside");sync()}
 wrapField.onchange=widthField.oninput=editImage;
 area.querySelector("#rich-remove").onclick=()=>{selected?.remove();selectImage(null);sync()};
 imageButton.disabled=!canInsert;imageButton.title=canInsert?"Insert image":"New images can be inserted while creating classwork";
 imageButton.onclick=()=>{remember();imageInput.click()};
 imageInput.onchange=()=>{
  const file=imageInput.files[0];imageInput.value="";if(!file)return;
  if(!imgMimes.includes(file.type)||!file.size||file.size>MATERIAL_LIMIT){status.textContent="Choose a JPG, PNG or WebP image up to 100 MB.";return}
  if(pending.size+attachmentCount()>=3){status.textContent="Up to three files total, including inline images.";return}
  const id=crypto.randomUUID(),image=makeImage(id,"inline",50,file.name);const url=URL.createObjectURL(file);image.querySelector("img").src=url;urls.set(id,url);pending.set(id,file);
  restore();const selection=getSelection(),r=selection.getRangeAt(0);r.deleteContents();r.insertNode(image);const next=document.createRange();next.setStartAfter(image);next.collapse(true);selection.removeAllRanges();selection.addRange(next);remember();selectImage(image);status.textContent="Select the image to change its wrapping and width.";sync();
 };
 previewButton.onclick=()=>{
  if(!editor.hidden){sync();preview.innerHTML=richHTML(hidden.value,legacy)||"<p>No passage yet.</p>";preview.querySelectorAll(".ws-inline-image").forEach(el=>{const url=urls.get(el.dataset.inlineId);if(url){el.querySelector("img").src=url;if(el.dataset.wrap.startsWith("through"))el.style.setProperty("shape-outside",`url("${url}")`)}});if(editing&&source)loadInlineImages(preview,source.attachments,loadImage);editor.hidden=true;preview.hidden=false;imageTools.hidden=true;toolbar.querySelectorAll("button,select,input").forEach(x=>{if(x!==previewButton)x.disabled=true});previewButton.textContent="Edit"}
  else{editor.hidden=false;preview.hidden=true;toolbar.querySelectorAll("button,select,input").forEach(x=>x.disabled=false);imageButton.disabled=!canInsert;previewButton.textContent="Preview";editor.focus()}
 };
 form.closest("dialog")?.addEventListener("close",()=>{for(const url of urls.values())URL.revokeObjectURL(url)},{once:true});
 sync();return {sync,files:()=>{retain();return [...pending].map(([inline_id,file])=>({inline_id,file}))},editor};
}
