import {unzipSync,strFromU8} from "./vendor/fflate.js";
export async function previewMaterial(file,load){
 const dialog=document.createElement("dialog");dialog.className="material-viewer";dialog.setAttribute("aria-label","Attachment preview");
 dialog.innerHTML='<header><strong></strong><button type="button" aria-label="Close preview" title="Close preview">×</button></header><div class="material-controls"><button type="button" data-minus aria-label="Zoom out">−</button><output>100%</output><button type="button" data-plus aria-label="Zoom in">+</button><button type="button" data-fit>Fit width</button></div><div class="material-scroll" tabindex="0"><div class="material-pages" role="status">Opening attachment…</div></div>';
 dialog.querySelector("header strong").textContent=file.name;document.body.append(dialog);dialog.showModal();
 const scroll=dialog.querySelector(".material-scroll"),pages=dialog.querySelector(".material-pages"),controls=dialog.querySelector(".material-controls"),out=controls.querySelector("output");
 let zoom=1,url,pdf,observer,alive=true,resize=()=>{};
 function setZoom(next){zoom=Math.min(3,Math.max(.5,next));out.value=Math.round(zoom*100)+"%";controls.querySelector("[data-minus]").disabled=zoom<=.5;controls.querySelector("[data-plus]").disabled=zoom>=3;resize()}
 controls.querySelector("[data-minus]").onclick=()=>setZoom(zoom-.25);controls.querySelector("[data-plus]").onclick=()=>setZoom(zoom+.25);controls.querySelector("[data-fit]").onclick=()=>setZoom(1);
 dialog.querySelector("header button").onclick=()=>dialog.close();
 dialog.addEventListener("close",()=>{alive=false;observer?.disconnect();pdf?.destroy();if(url)URL.revokeObjectURL(url);dialog.remove()},{once:true});
 try{
  const blob=await load(file);if(!alive)return;if(!blob)throw Error("Attachment not available.");
  pages.replaceChildren();pages.removeAttribute("role");
  if(file.type==="application/pdf"){
   const lib=await import("../vendor/pdfjs/pdf.min.mjs");if(!alive)return;
   lib.GlobalWorkerOptions.workerSrc=new URL("../vendor/pdfjs/pdf.worker.min.mjs",import.meta.url).href;
   pdf=await lib.getDocument({data:new Uint8Array(await blob.arrayBuffer()),isEvalSupported:false,useWasm:false,enableXfa:false}).promise;
   if(!alive){pdf.destroy();return}
   const first=await pdf.getPage(1),ratio=first.getViewport({scale:1}).height/first.getViewport({scale:1}).width;
   const nodes=[];let generation=0;
   for(let i=1;i<=pdf.numPages;i++){const slot=document.createElement("div");slot.className="material-page";slot.dataset.page=i;slot.style.aspectRatio=1/ratio;slot.setAttribute("aria-label","Page "+i);pages.append(slot);nodes.push(slot)}
   function observe(){
    generation++;const g=generation;observer?.disconnect();const width=Math.max(180,Math.min(850,scroll.clientWidth-22))*zoom;
    for(const slot of nodes){slot.style.width=width+"px";slot.replaceChildren();slot.dataset.rendered=""}
    observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){
     const slot=entry.target;if(slot.dataset.rendered===String(g))continue;slot.dataset.rendered=String(g);
     (async()=>{const p=await pdf.getPage(+slot.dataset.page);if(!alive||generation!==g)return;const base=p.getViewport({scale:1}),scale=Math.min(width/base.width*Math.min(devicePixelRatio||1,1.6),2000/Math.max(base.width,base.height));const vp=p.getViewport({scale});slot.style.aspectRatio=base.width/base.height;const canvas=document.createElement("canvas");canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);slot.append(canvas);await p.render({canvasContext:canvas.getContext("2d"),viewport:vp}).promise})().catch(()=>{if(alive&&generation===g)slot.textContent="Unable to display this page."});
    }else if(entry.target.firstChild){entry.target.replaceChildren();entry.target.dataset.rendered=""}},{root:scroll,rootMargin:"450px"});
    nodes.forEach(n=>observer.observe(n));
   }
   resize=observe;observe();
  }else if(file.type.startsWith("image/")){
   const img=document.createElement("img");img.alt=file.name;url=URL.createObjectURL(blob);img.src=url;pages.append(img);resize=()=>img.style.width=Math.max(180,Math.min(850,scroll.clientWidth-22))*zoom+"px";resize();
  }else{
   const article=document.createElement("article");article.className="material-text";pages.append(article);
   if(file.type==="text/plain")article.textContent=await blob.text();
   else if(file.type==="application/vnd.openxmlformats-officedocument.wordprocessingml.document"){
    const files=unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:f=>f.name==="word/document.xml"&&f.originalSize<=8*1024*1024});
    if(!files["word/document.xml"])throw Error("Unable to read the document.");
    const xml=new DOMParser().parseFromString(strFromU8(files["word/document.xml"]),"application/xml");
    if(xml.querySelector("parsererror"))throw Error("Invalid document.");
    const ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    for(const p of xml.getElementsByTagNameNS(ns,"p")){const el=document.createElement("p");el.textContent=[...p.getElementsByTagNameNS(ns,"t")].map(t=>t.textContent).join("");article.append(el)}
    if(!article.textContent.trim())article.textContent="This Word document has no readable text. For images or exact formatting, attach a PDF.";
   }else throw Error("Unsupported document.");
   resize=()=>{article.style.fontSize=16*zoom+"px";article.style.width=Math.max(180,Math.min(800,scroll.clientWidth-22))*Math.max(1,zoom)+"px"};resize();
  }
 }catch{if(alive){pages.textContent="Unable to preview this attachment. Check your connection or ask your teacher for a PDF copy.";controls.hidden=true;}}
}
