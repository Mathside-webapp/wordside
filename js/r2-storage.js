// Files stay in R2; only their paths and metadata reach PostgreSQL.
export function filesIn(api,bucket){
 const request=async(method,path,body,options={})=>{
  try{
   const {data,error}=await api.auth.getSession();
   if(error||!data.session)throw Error("Sign in to access files.");
   const url=new URL("api/files",window.wordsideAndroid?"https://wordside.pages.dev/":document.baseURI);
   url.searchParams.set("bucket",bucket);url.searchParams.set("path",path);
   const headers={Authorization:"Bearer "+data.session.access_token};
   if(body){headers["Content-Type"]=options.contentType||body.type||"application/octet-stream";if(Number.isSafeInteger(body.size))headers["X-Wordside-Size"]=String(body.size)}
   const result=await fetch(url,{method,headers,body,signal:options.signal,cache:"no-store"});
   if(!result.ok)throw Error(result.status===413?"The file exceeds the allowed upload size.":result.status===415?"This file type is not supported.":result.status===401?"Sign in again before uploading.":result.status===403?"Your account does not have permission for this file.":result.status===503?"File storage is temporarily unavailable. Please try again.":"File operation failed. Check your connection and permissions.");
   return {data:method==="GET"?await result.blob():await result.json(),error:null};
  }catch(error){return {data:null,error}}
 };
 return {upload:(path,file,options)=>request("PUT",path,file,options),
 download:path=>request("GET",path),
 async remove(paths){for(const path of paths){const r=await request("DELETE",path);if(r.error)return r}return {data:[],error:null}}};
}
export async function uploadPortrait(api,user,image){
 const path=user+"/"+crypto.randomUUID();
 const blob=await (await fetch(image)).blob();
 const {error}=await filesIn(api,"wordside-portraits").upload(path,blob);
 if(error)throw error;
 return path;
}
const portraitCache=new Map();
export function clearPortraitCache(){for(const url of portraitCache.values())URL.revokeObjectURL(url);portraitCache.clear()}
export async function resolvePortrait(api,path){
 if(!path||!/^([0-9a-f-]{36})\/([0-9a-f-]{36})$/i.test(path))return null;
 if(portraitCache.has(path))return portraitCache.get(path);
 const {data,error}=await filesIn(api,"wordside-portraits").download(path);
 if(error)return null;
 const url=URL.createObjectURL(data);portraitCache.set(path,url);return url;
}

