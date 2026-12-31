const SUPABASE_URL='https://uwcohsuqlrekzdqeydcw.supabase.co';
const KEY='sb_publishable_vNFfIUDR4wAt7TknhPTjtA_aMKGsBAf'; // Public publishable key, never a service key.
const prefixes={'wordside-materials':'activity-attachments','wordside-outputs':'student-submissions','wordside-portraits':'profile-pictures'};
const internal='_internal/registry-capability';
const noStore={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...noStore,'Content-Type':'application/json'}});
const validPath=/^[0-9a-f-]{36}\/[0-9a-f-]{36}(\/[0-9a-f-]{36}\.[a-z0-9]{1,8})?$/;
const objectKey=(b,p)=>prefixes[b]+'/'+p;
const headers=auth=>({apikey:KEY,...(auth?{Authorization:auth}:{}),'Content-Type':'application/json'});
async function rpc(name,args,auth){
 const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',headers:headers(auth),body:JSON.stringify(args)});
 if(!r.ok)throw new Error('Registry rejected request');
 return r.status===204?null:await r.json();
}
async function bounded(request,limit){
 const declared=Number(request.headers.get('Content-Length')||0);
 if(declared>limit)throw new Error('File too large');
 const reader=request.body?.getReader();if(!reader)throw new Error('Empty body');
 const chunks=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>limit){await reader.cancel();throw Error('Too large')}chunks.push(value)}}finally{reader.releaseLock()}
 if(!size)throw Error('Empty body');
 const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.byteLength}return bytes;
}
function mimeFor(request,p){
 let mime=(request.headers.get('Content-Type')||'').split(';')[0].toLowerCase();
 const map={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf',txt:'text/plain',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',mp3:'audio/mpeg',m4a:'audio/mp4',webm:'audio/webm'};
 if(!mime||mime==='application/octet-stream')mime=map[p.split('.').pop()]||mime;
 return mime;
}
function safeMime(m,b){
 return ['image/jpeg','image/png','image/webp'].includes(m)||b!=='wordside-portraits'&&['application/pdf','text/plain','application/vnd.openxmlformats-officedocument.wordprocessingml.document'].includes(m)||b==='wordside-outputs'&&['application/vnd.openxmlformats-officedocument.presentationml.presentation','audio/mpeg','audio/mp4','audio/webm'].includes(m);
}
async function cleanup(request,bucket){
 try{
  const {token}=JSON.parse(new TextDecoder().decode(await bounded(request,1024)));
  if(typeof token!=='string'||!/^[0-9a-f]{64}$/.test(token))return json({error:'Denied'},403);
  // Only a database-approved capability may bootstrap the private R2 control object.
  const rows=await rpc('r2_gc_claim',{t:token});
  const existing=await bucket.get(internal);
  if(!existing||await existing.text()!==token)await bucket.put(internal,token);
  for(const item of rows){if(Object.hasOwn(prefixes,item.bucket)&&validPath.test(item.path)){await bucket.delete(objectKey(item.bucket,item.path));await rpc('r2_gc_done',{t:token,p:item.path})}}
  return json({ok:true,removed:rows.length});
 }catch{return json({error:'Cleanup unavailable'},403)}
}
async function fileRequest({request,env}){
 const url=new URL(request.url),r2=env.WORDSIDE_STORAGE;
 if(request.method==='GET'&&url.searchParams.get('health')==='1'){
  if(!r2)return json({configured:false},503);
  try{return json({configured:true,ready:!!await r2.head(internal)})}catch{return json({configured:true,ready:false},503)}
 }
 if(!r2)return json({error:'File storage unavailable'},503);
 if(request.method==='POST')return cleanup(request,r2);
 const auth=request.headers.get('Authorization');
 if(!auth||!/^Bearer [^ ]+$/.test(auth))return json({error:'Sign in required'},401);
 let user;
 try{const response=await fetch(SUPABASE_URL+'/auth/v1/user',{headers:headers(auth)});if(!response.ok)return json({error:'Sign in required'},401);user=await response.json()}catch{return json({error:'Authentication unavailable'},503)}
 const b=url.searchParams.get('bucket'),p=url.searchParams.get('path');
 if(!Object.hasOwn(prefixes,b)||!p||!validPath.test(p))return json({error:'Invalid file reference'},400);
 const key=objectKey(b,p);
 try{
  if(request.method==='GET'){
   const q=new URL(SUPABASE_URL+'/rest/v1/wordside_r2_files');q.searchParams.set('bucket','eq.'+b);q.searchParams.set('path','eq.'+p);q.searchParams.set('select','mime');
   const response=await fetch(q,{headers:headers(auth)});if(!response.ok)return json({error:'File unavailable'},403);
   const rows=await response.json();if(!rows.length)return json({error:'File unavailable'},404);
   const obj=await r2.get(key);if(!obj)return json({error:'File unavailable'},404);
   return new Response(obj.body,{headers:{...noStore,'Content-Type':safeMime(rows[0].mime,b)?rows[0].mime:'application/octet-stream','Content-Disposition':'attachment','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }
  if(request.method==='PUT'){
   if(p.split('/')[0]!==user.id)return json({error:'Denied'},403);
   const control=await r2.get(internal);if(!control)return json({error:'File registry initializing'},503);
   const token=await control.text(),mime=mimeFor(request,p),limit=b==='wordside-portraits'?1572864:b==='wordside-materials'?100000000:15728640;
   if(!safeMime(mime,b))return json({error:'Unsupported file type'},415);
   const opts={httpMetadata:{contentType:mime},onlyIf:{etagDoesNotMatch:'*'}};
   let bytes, size;
   if(b==='wordside-materials'){
    const header=request.headers.get('Content-Length'),claimed=request.headers.get('X-Wordside-Size');
    size=Number(header||claimed||0);
    if(!request.body||!Number.isSafeInteger(size)||size<1||size>limit||(header&&claimed&&Number(header)!==Number(claimed)))return json({error:'Invalid file size'},413);
   }else{
    try{bytes=await bounded(request,limit);size=bytes.byteLength}catch{return json({error:'Invalid file size'},413)}
   }
   await rpc('r2_reserve',{b,p,m:mime,n:size},auth);
   try{
    let result;
    if(b==='wordside-materials'){
     // Stream through Cloudflare's fixed-length stream. Never load a 100 MB object into Worker memory.
     const stream=new FixedLengthStream(size);const writing=request.body.pipeTo(stream.writable);
     [result]=await Promise.all([r2.put(key,stream.readable,opts),writing]);
    }else result=await r2.put(key,bytes,opts);
    if(!result||result.size!==size)throw Error('Incomplete upload');
    await rpc('r2_confirm',{t:token,b,p,u:user.id});
   }catch(e){try{await rpc('r2_retire',{b,p},auth)}catch{}throw e}
   return json({path:p});
  }
  if(request.method==='DELETE'){
   const permitted=await rpc('r2_retire',{b,p},auth);
   if(!permitted)return json({error:'File is retained or unavailable'},409);
   await r2.delete(key);
   const control=await r2.get(internal);if(control)await rpc('r2_gc_done',{t:await control.text(),p});
   return json({ok:true});
  }
  return json({error:'Method not allowed'},405);
 }catch{return json({error:'File operation unavailable'},400)}
}


const nativeOrigin='https://localhost';
export async function onRequest(context){
 const {request}=context;
 const origin=request.headers.get('Origin');
 if(request.method==='OPTIONS'){
  if(origin!==nativeOrigin)return new Response(null,{status:403,headers:noStore});
  return new Response(null,{status:204,headers:{...noStore,'Access-Control-Allow-Origin':nativeOrigin,'Access-Control-Allow-Methods':'GET,PUT,DELETE,OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type, X-Wordside-Size','Access-Control-Max-Age':'600','Vary':'Origin'}});
 }
 const response=await fileRequest(context);
 if(origin!==nativeOrigin)return response;
 const result=new Response(response.body,response);
 result.headers.set('Access-Control-Allow-Origin',nativeOrigin);
 result.headers.append('Vary','Origin');
 return result;
}
