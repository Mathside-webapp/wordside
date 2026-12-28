import {decodePortrait,encodePortrait,TEACHER_PORTRAIT_CHARS,LEARNER_PORTRAIT_CHARS} from "./portrait.js?v=26";

export function portraitEditor({show,modal,icon,existing,teacher,save,done}){
 show("Edit profile picture",`<form id="portrait-editor"><div class="portrait-pick-row"><button class="btn" type="button" id="portrait-choose">${icon("image")} Choose photo</button><input type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="Choose photo"><button type="button" class="btn" id="portrait-reset" disabled title="Reset position and zoom">Reset</button></div><div class="portrait-preview"><canvas width="512" height="512" tabindex="0" aria-label="Crop preview. Drag or use arrow keys to move the image."></canvas><span class="portrait-placeholder">Choose a photo to see the crop</span></div><p class="portrait-help">Drag the image to reposition it. Scroll or use the slider to resize.</p><label for="portrait-zoom">Zoom</label><div class="portrait-zoom-row"><button type="button" class="btn" data-zoom="-20" aria-label="Zoom out">−</button><input id="portrait-zoom" type="range" min="100" max="400" value="100" aria-label="Zoom"><button type="button" class="btn" data-zoom="20" aria-label="Zoom in">+</button></div><p class="portrait-message" role="status"></p><div class="portrait-footer"><button type="button" class="btn" data-action="close">Cancel</button><button type="button" id="portrait-apply" class="btn" disabled>Crop picture</button><button type="submit" class="btn primary" disabled>Save picture</button></div></form>`);
 const form=modal.querySelector("#portrait-editor"),file=form.querySelector("[type=file]"),canvas=form.querySelector("canvas"),ctx=canvas.getContext("2d",{alpha:false}),zoom=form.querySelector("#portrait-zoom"),reset=form.querySelector("#portrait-reset"),submit=form.querySelector("[type=submit]"),message=form.querySelector(".portrait-message"),placeholder=form.querySelector(".portrait-placeholder"),choose=form.querySelector("#portrait-choose");
 let image=null,x=.5,y=.5,token=0,drag=null,busy=false,closed=false,cropped=null;
 const apply=form.querySelector("#portrait-apply");
 const controls=[zoom,reset,...form.querySelectorAll("[data-zoom]")];
 function ready(value){canvas.classList.toggle("crop-applied",!!cropped);for(const control of controls)control.disabled=!value||!!cropped;apply.disabled=!value||busy;apply.textContent=cropped?"Edit crop":"Crop picture";submit.disabled=!value||!cropped||busy;placeholder.hidden=value;canvas.classList.toggle("has-image",value)}
 function release(){closed=true;token++;image?.close?.();image=null}
 modal.addEventListener("close",release,{once:true});
 function geometry(){const size=Math.min(image.width,image.height)/(Number(zoom.value)/100);return {size,w:image.width-size,h:image.height-size}}
 function draw(){if(!image)return;const {size,w,h}=geometry();ctx.fillStyle="#fff";ctx.fillRect(0,0,512,512);ctx.drawImage(image,w*x,h*y,size,size,0,0,512,512)}
 function move(dx,dy){if(!image||busy||cropped)return;const {size,w,h}=geometry(),scale=size/canvas.getBoundingClientRect().width;const clamp=v=>Math.max(0,Math.min(1,v));if(w>0)x=clamp(x-dx*scale/w);if(h>0)y=clamp(y-dy*scale/h);draw()}
 function setZoom(value){if(!image||busy||cropped)return;zoom.value=Math.max(100,Math.min(400,value));draw()}
 function resetCrop(){x=y=.5;zoom.value=100;draw()}
 async function select(source){const id=++token;cropped=null;ready(false);message.textContent="Opening picture…";try{const decoded=await decodePortrait(source);if(closed||id!==token||!form.isConnected){decoded.close?.();return}image?.close?.();image=decoded;resetCrop();ready(true);message.textContent=""}catch(e){if(id===token&&!closed){message.textContent=e.message||"Could not open this picture.";ready(!!image)}}}
 choose.onclick=()=>file.click();file.onchange=()=>{const source=file.files[0];if(source)select(source);file.value=""};
 zoom.oninput=draw;reset.onclick=resetCrop;form.querySelectorAll("[data-zoom]").forEach(b=>b.onclick=()=>setZoom(+zoom.value+Number(b.dataset.zoom)));
 canvas.onpointerdown=e=>{if(!image||busy||cropped||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.classList.add("dragging")};
 canvas.onpointermove=e=>{if(drag?.id!==e.pointerId)return;move(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY};
 function end(){drag=null;canvas.classList.remove("dragging")}
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=end;
 canvas.addEventListener("wheel",e=>{if(!image||busy||cropped)return;e.preventDefault();setZoom(+zoom.value+(e.deltaY>0?-10:10))},{passive:false});
 canvas.onkeydown=e=>{const d={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];if(d){e.preventDefault();move(...d)}};
 apply.onclick=()=>{
  if(!image||busy)return;
  if(cropped){cropped=null;message.textContent="Adjust the crop, then select Crop picture."}
  else{const output=document.createElement("canvas");output.width=output.height=teacher?512:240;output.getContext("2d",{alpha:false}).drawImage(canvas,0,0,output.width,output.height);try{cropped=encodePortrait(output,teacher?TEACHER_PORTRAIT_CHARS:LEARNER_PORTRAIT_CHARS);message.textContent="Crop applied. Save your picture or edit the crop."}catch(error){message.textContent=error.message}}
  canvas.classList.toggle("crop-applied",!!cropped);ready(!!image)
 };
 ready(false);
 if(existing){const pending=++token;fetch(existing).then(r=>{if(!r.ok)throw Error();return r.blob()}).then(b=>{if(pending===token&&!closed&&form.isConnected)select(b)}).catch(()=>{})}
 form.onsubmit=async e=>{e.preventDefault();e.stopPropagation();if(!image||!cropped||busy||submit.disabled)return;busy=true;submit.disabled=apply.disabled=true;choose.disabled=true;controls.forEach(c=>c.disabled=true);const close=modal.querySelector(".close"),cancel=form.querySelector("[data-action=close]");close.disabled=cancel.disabled=true;const block=e=>e.preventDefault();modal.addEventListener("cancel",block);message.textContent="Saving your profile picture…";try{await save(cropped);modal.close();await done()}catch(e){message.textContent=e?.message||"Could not save your picture. Please try again."}finally{busy=false;modal.removeEventListener("cancel",block);if(form.isConnected){choose.disabled=close.disabled=cancel.disabled=false;ready(!!image)}}};
}
