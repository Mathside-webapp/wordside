// Large source images are processed on-device. Only a small portrait reaches the database.
export const MAX_PORTRAIT_SOURCE=100*1024*1024;
export const TEACHER_PORTRAIT_CHARS=1450000;
export const LEARNER_PORTRAIT_CHARS=150000;
const supported=new Set(["image/jpeg","image/png","image/webp"]);
export function validatePortrait(file){
 if(!file||!file.size||file.size>MAX_PORTRAIT_SOURCE||!supported.has(file.type))
  throw Error("Choose a JPG, PNG or WebP image up to 100 MB.");
}
export async function decodePortrait(file){
 validatePortrait(file);
 if(typeof createImageBitmap==="function"){
  try{return await createImageBitmap(file)}catch{/* Older browsers may need the image decoder. */}
 }
 const url=URL.createObjectURL(file),image=new Image();
 try{
  await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error("Unable to read this image."));image.src=url});
  return image;
 }finally{URL.revokeObjectURL(url)}
}
export function encodePortrait(canvas,maxChars){
 for(const quality of [.90,.80,.65,.50,.35,.20]){
  const value=canvas.toDataURL("image/jpeg",quality);
  if(value.startsWith("data:image/jpeg;base64,")&&value.length<=maxChars)return value;
 }
 throw Error("Could not prepare this profile picture. Choose another image.");
}
export async function makeTeacherPortrait(file){
 const image=await decodePortrait(file);
 try{
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext("2d",{alpha:false});
  if(!ctx)throw Error("Unable to prepare your picture in this browser.");
  const size=Math.min(image.width,image.height);
  if(!size)throw Error("Unable to read this image.");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,512,512);
  ctx.drawImage(image,(image.width-size)/2,(image.height-size)/2,size,size,0,0,512,512);
  return encodePortrait(canvas,TEACHER_PORTRAIT_CHARS);
 }finally{image.close?.()}
}
