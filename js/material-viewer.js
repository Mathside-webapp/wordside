import {unzipSync,strFromU8} from "./vendor/fflate.js";
export async function previewMaterial(file,load){
 const dialog=document.createElement("dialog");dialog.className="material-viewer";dialog.setAttribute("aria-label","Attachment preview");
 dialog.innerHTML='<header><strong></strong><button type="button" aria-label="Close preview" title="Close preview">×</button></header><div class="material-standalone"></div>';
 dialog.querySelector("header strong").textContent=file.name;
 dialog.querySelector("header button").onclick=()=>dialog.close();
 dialog.addEventListener("close",()=>dialog.remove(),{once:true});
 document.body.append(dialog);dialog.showModal();
 return mountMaterial(dialog.querySelector(".material-standalone"),file,load);
}
export async function mountMaterial(host,file,load){
 host.classList.add("material-embed");
 host.innerHTML='<div class="material-controls"><button type="button" data-minus aria-label="Zoom out">−</button><output>100%</output><button type="button" data-plus aria-label="Zoom in">+</button><button type="button" data-fit>Fit width</button></div><div class="material-scroll" tabindex="0"><div class="material-pages" role="status">Opening attachment…</div></div>';
 const scroll=host.querySelector(".material-scroll"),pages=host.querySelector(".material-pages"),controls=host.querySelector(".material-controls"),out=controls.querySelector("output");
 let zoom=1,url,pdf,observer,alive=true,resize=()=>{};
 function setZoom(next){zoom=Math.min(3,Math.max(.5,next));out.value=Math.round(zoom*100)+"%";controls.querySelector("[data-minus]").disabled=zoom<=.5;controls.querySelector("[data-plus]").disabled=zoom>=3;resize()}
 controls.querySelector("[data-minus]").onclick=()=>setZoom(zoom-.25);controls.querySelector("[data-plus]").onclick=()=>setZoom(zoom+.25);controls.querySelector("[data-fit]").onclick=()=>setZoom(1);
 const owner=host.closest("dialog");
 const disconnect=new MutationObserver(()=>{if(!host.isConnected)dispose()});
 function dispose(){if(!alive)return;alive=false;disconnect.disconnect();owner?.removeEventListener("close",dispose);observer?.disconnect();pdf?.destroy();if(url)URL.revokeObjectURL(url)}
 owner?.addEventListener("close",dispose,{once:true});disconnect.observe(document.body,{childList:true,subtree:true});
 try{
  const blob=await load(file);if(!alive)return;if(!blob)throw Error("Attachment not available.");
  const type=file.type||blob.type||"";
  pages.replaceChildren();pages.removeAttribute("role");
  if(type==="application/pdf"){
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
  }else if(["image/jpeg","image/png","image/webp"].includes(type)){
   const img=document.createElement("img");img.alt=file.name;url=URL.createObjectURL(blob);img.src=url;pages.append(img);resize=()=>img.style.width=Math.max(180,Math.min(850,scroll.clientWidth-22))*zoom+"px";resize();
  }else if(["audio/mpeg","audio/mp4","audio/webm","video/webm"].includes(type)){
   const media=document.createElement(type.endsWith("/webm")?"video":"audio");media.controls=true;media.preload="metadata";url=URL.createObjectURL(blob);media.src=url;media.style.maxWidth="100%";pages.append(media);controls.hidden=true;
  }else{
   const article=document.createElement("article");article.className="material-text";pages.append(article);
   if(type==="text/plain")article.textContent=await blob.text();
   else if(type==="application/vnd.openxmlformats-officedocument.wordprocessingml.document"){
    const files=unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:f=>f.name==="word/document.xml"&&f.originalSize<=8*1024*1024});
    if(!files["word/document.xml"])throw Error("Unable to read the document.");
    const xml=new DOMParser().parseFromString(strFromU8(files["word/document.xml"]),"application/xml");
    if(xml.querySelector("parsererror"))throw Error("Invalid document.");
    const ns="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
    for(const p of xml.getElementsByTagNameNS(ns,"p")){const el=document.createElement("p");el.textContent=[...p.getElementsByTagNameNS(ns,"t")].map(t=>t.textContent).join("");article.append(el)}
    if(!article.textContent.trim())article.textContent="This Word document has no readable text. For images or exact formatting, attach a PDF.";
   }else if(type==="application/vnd.openxmlformats-officedocument.presentationml.presentation"){
    let expanded=0;
    const files=unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:f=>{
     if(!/^ppt\/slides\/slide\d+\.xml$/.test(f.name)||f.originalSize>2*1024*1024||expanded+f.originalSize>12*1024*1024)return false;
     expanded+=f.originalSize;return true;
    }});
    const paths=Object.keys(files).sort((a,b)=>Number(a.match(/slide(\d+)/)[1])-Number(b.match(/slide(\d+)/)[1]));
    if(!paths.length)throw Error("Unable to read presentation.");
    for(const path of paths){const xml=new DOMParser().parseFromString(strFromU8(files[path]),"application/xml");
     if(xml.querySelector("parsererror"))continue;
     const h=document.createElement("h3");h.textContent="Slide "+path.match(/slide(\d+)/)[1];article.append(h);
     const p=document.createElement("p");p.textContent=[...xml.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/main","t")].map(t=>t.textContent).join("\n");article.append(p);
    }
   }else throw Error("Unsupported document.");
   resize=()=>{article.style.fontSize=16*zoom+"px";article.style.width=Math.max(180,Math.min(800,scroll.clientWidth-22))*Math.max(1,zoom)+"px"};resize();
  }
 }catch{if(alive){pages.textContent="Unable to preview this attachment. Check your connection or try again.";controls.hidden=true;}}
}
