import {decodePortrait,encodePortrait,TEACHER_PORTRAIT_CHARS,LEARNER_PORTRAIT_CHARS} from "./portrait.js?v=26";

export function portraitEditor({show,modal,icon,existing,teacher,loadSource,save,done}){
 show("Edit profile picture",`<form id="portrait-editor"><div class="portrait-pick-row"><button class="btn" type="button" id="portrait-choose">${icon("image")} Choose photo</button><input type="file" hidden accept="image/jpeg,image/png,image/webp" aria-label="Choose photo"><button type="button" class="btn" id="portrait-reset" title="Reset crop">Reset</button></div><div class="portrait-preview"><canvas width="512" height="512" tabindex="0" aria-label="Move the photo inside the crop frame. Use arrow keys, plus or minus to adjust."></canvas><span class="portrait-grid" aria-hidden="true"></span><span class="portrait-placeholder">Choose a photo to start cropping</span></div><p class="portrait-help">Drag to reposition. Pinch or scroll to zoom. The circle shows your final profile picture.</p><div class="portrait-zoom-label"><label for="portrait-zoom">Zoom</label><output id="portrait-percent" for="portrait-zoom">100%</output></div><div class="portrait-zoom-row"><button type="button" class="btn" data-zoom="-20" title="Zoom out" aria-label="Zoom out">−</button><input id="portrait-zoom" type="range" min="100" max="600" value="100" aria-label="Zoom"><button type="button" class="btn" data-zoom="20" title="Zoom in" aria-label="Zoom in">+</button></div><div class="portrait-rotate-row"><button type="button" class="btn" data-rotate="-1" aria-label="Rotate left" title="Rotate left"><span aria-hidden="true">↶</span> Rotate left</button><button type="button" class="btn" data-rotate="1" aria-label="Rotate right" title="Rotate right"><span aria-hidden="true">↷</span> Rotate right</button></div><p class="portrait-message" role="status" aria-live="polite"></p><div class="portrait-footer"><button type="button" class="btn" data-action="close">Cancel</button><button type="button" id="portrait-apply" class="btn portrait-crop" disabled><svg class="ico" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/></svg> <span>Crop picture</span></button><button type="submit" class="btn primary" disabled>Save picture</button></div></form>`);
 const form=modal.querySelector("#portrait-editor"),file=form.querySelector("[type=file]"),canvas=form.querySelector("canvas"),ctx=canvas.getContext("2d",{alpha:false}),zoom=form.querySelector("#portrait-zoom"),percent=form.querySelector("#portrait-percent"),reset=form.querySelector("#portrait-reset"),submit=form.querySelector("[type=submit]"),message=form.querySelector(".portrait-message"),placeholder=form.querySelector(".portrait-placeholder"),choose=form.querySelector("#portrait-choose"),apply=form.querySelector("#portrait-apply");
 const controls=[zoom,reset,...form.querySelectorAll("[data-zoom],[data-rotate]")];
 const size=canvas.width,pointers=new Map(),base=()=>({x:0,y:0,zoom:1,turn:0});
 let image=null,crop=base(),token=0,busy=false,closed=false,loading=false,cropped=null,sourceRef=null,expected=null,originalReady=false;
 const visible=()=>!closed&&form.isConnected;
 const active=()=>!!image&&!busy&&!loading&&visible();
 const clamp=(v,lim)=>Math.max(-lim,Math.min(lim,v));
 function state(){
  const has=!!image;placeholder.hidden=has;canvas.classList.toggle("has-image",has);
  canvas.classList.toggle("crop-applied",!!cropped);
  form.classList.toggle("has-crop-image",has);form.classList.toggle("crop-confirmed",!!cropped);
  controls.forEach(c=>c.disabled=!active());
  choose.disabled=busy;apply.disabled=!active();submit.disabled=!active()||!cropped||!originalReady;
  apply.setAttribute("aria-pressed",String(!!cropped));
 }
 function release(){closed=true;token++;pointers.clear();image?.close?.();image=null}
 modal.addEventListener("close",release,{once:true});
 function draw(){
  if(!image)return;
  const c=crop,scale=c.zoom/Math.min(image.width,image.height),wide=image.width*scale,high=image.height*scale;
  c.x=clamp(c.x,Math.max(0,((c.turn%2?high:wide)-1)/2));
  c.y=clamp(c.y,Math.max(0,((c.turn%2?wide:high)-1)/2));
  ctx.save();ctx.fillStyle="#fff";ctx.fillRect(0,0,size,size);ctx.translate((.5+c.x)*size,(.5+c.y)*size);
  ctx.rotate(c.turn*Math.PI/2);ctx.imageSmoothingQuality="high";ctx.drawImage(image,-wide*size/2,-high*size/2,wide*size,high*size);ctx.restore();
  zoom.value=Math.round(c.zoom*100);percent.textContent=zoom.value+"%";
 }
 function invalidate(){
  if(cropped){cropped=null;message.textContent="Crop changed. Select Crop picture again.";}
  state();
 }
 function move(factor=1,point={x:0,y:0},dx=0,dy=0){
  if(!active())return;
  const c=crop,z=Math.min(6,Math.max(1,c.zoom*factor));
  c.x=point.x+(c.x-point.x)*z/c.zoom+dx;c.y=point.y+(c.y-point.y)*z/c.zoom+dy;c.zoom=z;
  invalidate();draw();
 }
 function position(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width-.5,y:(e.clientY-r.top)/r.height-.5}}
 function gesture(){const [a,b]=pointers.values();return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(.01,Math.hypot(a.x-b.x,a.y-b.y))}:{...a,d:1}}
 function validCrop(c){return c&&Number.isFinite(c.x)&&Number.isFinite(c.y)&&Number.isFinite(c.zoom)&&c.zoom>=1&&c.zoom<=6&&Number.isInteger(c.turn)&&c.turn>=0&&c.turn<4}
 async function select(source,restored=null,ref=null){
  const id=++token;loading=true;cropped=null;message.textContent="Preparing your picture…";state();
  let decoded;
  try{
   decoded=await decodePortrait(source);
   if(!visible()||id!==token)return;
   if(!decoded.width||!decoded.height)throw Error("This image could not be opened.");
   // Keep a full, bounded image for future reframing; do not crop the source.
   const ratio=Math.min(1,2048/Math.max(decoded.width,decoded.height));
   const normalized=document.createElement("canvas");normalized.width=Math.max(1,Math.round(decoded.width*ratio));normalized.height=Math.max(1,Math.round(decoded.height*ratio));
   const context=normalized.getContext("2d",{alpha:false});context.fillStyle="#fff";context.fillRect(0,0,normalized.width,normalized.height);context.imageSmoothingQuality="high";context.drawImage(decoded,0,0,normalized.width,normalized.height);
   image?.close?.();image=normalized;sourceRef=ref;crop=validCrop(restored)?{...restored}:base();pointers.clear();draw();
   message.textContent="Adjust your photo, then select Crop picture.";
  }catch(e){if(visible()&&id===token)message.textContent=e.message||"Could not open this picture."}
  finally{decoded?.close?.();if(visible()&&id===token){loading=false;state()}}
 }
 choose.onclick=()=>file.click();file.onchange=()=>{const source=file.files?.[0];if(source)select(source);file.value=""};
 reset.onclick=()=>{if(!active())return;crop=base();invalidate();draw();message.textContent="Crop reset. Adjust or select Crop picture."};
 zoom.oninput=()=>move(Number(zoom.value)/100/crop.zoom);
 form.querySelectorAll("[data-zoom]").forEach(b=>b.onclick=()=>move(Math.max(1,Math.min(6,crop.zoom+Number(b.dataset.zoom)/100))/crop.zoom));
 form.querySelectorAll("[data-rotate]").forEach(b=>b.onclick=()=>{
  if(!active())return;const direction=Number(b.dataset.rotate),c=crop;
  [c.x,c.y]=direction===1?[-c.y,c.x]:[c.y,-c.x];c.turn=(c.turn+direction+4)%4;invalidate();draw();
 });
 canvas.onpointerdown=e=>{if(!active()||e.button!==0||pointers.size>=2)return;canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,position(e));canvas.classList.add("dragging")};
 canvas.onpointermove=e=>{if(!active()||!pointers.has(e.pointerId))return;const before=gesture();pointers.set(e.pointerId,position(e));const after=gesture();move(after.d/before.d,before,after.x-before.x,after.y-before.y)};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);if(!pointers.size)canvas.classList.remove("dragging")};
 canvas.addEventListener("wheel",e=>{if(!active())return;e.preventDefault();move(Math.exp(-e.deltaY*(e.deltaMode ? .05 : .002)),position(e))},{passive:false});
 canvas.onkeydown=e=>{const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(delta){e.preventDefault();const step=e.shiftKey ? .05 : .015;move(1,undefined,delta[0]*step,delta[1]*step)}else if(["+","=","-"].includes(e.key)){e.preventDefault();move(e.key==="-"?1/1.2:1.2)}};
 apply.onclick=()=>{
  if(!active())return;
  try{
   draw();const output=document.createElement("canvas");output.width=output.height=teacher?512:240;output.getContext("2d",{alpha:false}).drawImage(canvas,0,0,output.width,output.height);
   cropped=encodePortrait(output,teacher?TEACHER_PORTRAIT_CHARS:LEARNER_PORTRAIT_CHARS);message.textContent="Crop applied. Save picture to update your profile.";
  }catch(error){cropped=null;message.textContent=error.message}
  state();
 };
 state();
 // Load the uncropped, owner-only source when one exists. Older avatars can
 // still be edited, but pixels removed by their previous crop cannot be restored.
 const startingToken=token;
 (async()=>{
  try{
   const saved=await loadSource();expected=saved?.avatar_path??null;originalReady=true;
   if(!visible())return;
   if(token!==startingToken){state();return}
   const url=saved?.url||existing;
   if(url){loading=true;state();message.textContent="Opening your picture…";const response=await fetch(url);if(!response.ok)throw Error();const blob=await response.blob();if(visible()&&token===startingToken)await select(blob,saved?.url?saved.crop:null,saved?.url?saved.source_path:null)}
   else state();
  }catch{if(visible()){if(token===startingToken)loading=false;message.textContent=originalReady?"Could not open the saved picture. Choose another photo.":"Could not confirm your current picture. Close and reopen the editor before saving.";state()}}
 })();
 form.onsubmit=async e=>{
  e.preventDefault();e.stopPropagation();if(!active()||!cropped||!originalReady)return;
  busy=true;pointers.clear();const close=modal.querySelector(".close"),cancel=form.querySelector("[data-action=close]");if(close)close.disabled=true;cancel.disabled=true;const block=e=>e.preventDefault();modal.addEventListener("cancel",block);state();message.textContent="Saving your profile picture…";
  try{
   const source=sourceRef?null:encodePortrait(image,TEACHER_PORTRAIT_CHARS);
   await save({picture:cropped,source,sourceRef,crop:{...crop},expected});if(visible()){modal.close();await done()}
  }catch(e){if(visible())message.textContent=e?.message||"Could not save your picture. Please try again."}
  finally{busy=false;modal.removeEventListener("cancel",block);if(visible()){if(close)close.disabled=false;cancel.disabled=false;state()}}
 };
}
