import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../functions/api/files.js',import.meta.url),'utf8');
const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const u='11111111-1111-1111-1111-111111111111',p=u+'/22222222-2222-2222-2222-222222222222',token='a'.repeat(64);
const map=new Map(),records=new Map();
const r2={async head(k){return map.has(k)?{}:null},async get(k){let data=map.get(k);return data===undefined?null:{text:async()=>typeof data==='string'?data:new TextDecoder().decode(data),body:data}},async put(k,v){if(map.has(k)&&!k.startsWith('_internal/'))return null;map.set(k,v);return {}},async delete(k){map.delete(k)}};
const j=(data,status=200)=>Response.json(data,{status});
globalThis.fetch=async (url,options)=>{
 const path=new URL(url).pathname;
 if(path.endsWith('/auth/v1/user'))return options.headers.Authorization==='Bearer session'?j({id:u}):j({},401);
 if(path.endsWith('/wordside_r2_files'))return j(records.get(p)==='ready'?[{mime:'image/png'}]:[]);
 const {t,b,p:file}=JSON.parse(options.body);
 if(path.endsWith('r2_gc_claim'))return t===token?j([]):j({},403);
 if(path.endsWith('r2_reserve')){records.set(file,'reserved');return j(null)}
 if(path.endsWith('r2_confirm')){assert.equal(t,token);records.set(file,'ready');return j(null)}
 if(path.endsWith('r2_retire')){records.set(file,'deleting');return j(true)}
 if(path.endsWith('r2_gc_done')){records.delete(file);return j(null)}
 throw Error('Unhandled '+path)
};
const call=(method,opts={},path='?bucket=wordside-portraits&path='+encodeURIComponent(p))=>onRequest({request:new Request('https://wordside.pages.dev/api/files'+path,{method,...opts}),env:{WORDSIDE_STORAGE:r2}});
assert.equal((await call('GET')).status,401);
assert.equal((await call('POST',{body:JSON.stringify({token:'b'.repeat(64)})},'')).status,403);
assert.equal((await call('POST',{body:JSON.stringify({token})},'')).status,200);
assert.deepEqual(await (await call('GET',{},'?health=1')).json(),{configured:true,ready:true});
const auth={Authorization:'Bearer session','Content-Type':'image/png'};
assert.equal((await call('PUT',{headers:auth,body:new Uint8Array([1,2,3])})).status,200);
assert.equal(map.has('profile-pictures/'+p),true);
assert.equal((await call('PUT',{headers:auth,body:new Uint8Array([1])},'?bucket=wordside-portraits&path='+encodeURIComponent(p.replace(u,'33333333-3333-3333-3333-333333333333')))).status,403);
const get=await call('GET',{headers:auth});assert.equal(get.status,200);assert.deepEqual([...new Uint8Array(await get.arrayBuffer())],[1,2,3]);assert.equal(get.headers.get('Cache-Control'),'private, no-store');
assert.equal((await call('DELETE',{headers:auth})).status,200);
assert.equal(map.has('profile-pictures/'+p),false);
assert.equal((await call('GET',{headers:auth})).status,404);
console.log('R2 gateway mock tests passed: auth, bootstrap, upload, ownership, download, no cache, delete.');
