import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {groupWork,inbox} from "../js/inbox.js";
const task={kind:"Activity",title:"Evidence",class_id:"a",created_at:"2026-12-26",attachments:[{path:"1",name:"text.pdf",type:"application/pdf"}]};
const other={...task,class_id:"b",attachments:[{...task.attachments[0],path:"2"}]};
assert.deepEqual(groupWork([task,other,task]).map(g=>g.length),[2,1]);
for(const change of [{due_at:"tomorrow"},{kind:"Performance task"},{created_at:"another publication"},{points:20},{questions:[{}]},{team_mode:"pair"}]){
 assert.equal(groupWork([task,{...other,...change}]).length,2);
}
for(const f of readdirSync("js").filter(f=>f.endsWith(".js"))){
 assert.doesNotMatch(readFileSync("js/"+f,"utf8"),/\b(?:alert|confirm|prompt)\s*\(/);
}
let poll,who="first",rows=[],badge={},toast="";
globalThis.setInterval=(fn,ms)=>{assert.equal(ms,18000);poll=fn};
globalThis.document={addEventListener(){},querySelector:s=>s===".word-bell"?{querySelector:()=>badge,setAttribute(){}}:null};
const api={from(t){assert.equal(t,"notices");return this},select(){return this},eq(k,v){assert.equal(k,"recipient");assert.equal(v,who);return this},order(){return this},limit(n){assert.equal(n,60);return {data:rows}}};
const box=inbox({api,current:()=>who,icon:()=>"",toast:t=>toast=t});
rows=[{id:1,seen:false,detail:"First"}];
box.bell();await new Promise(r=>setImmediate(r));
assert.equal(badge.textContent,"1");assert.equal(toast,"");
rows=[{id:2,seen:false,detail:"New"},...rows];await poll();
assert.equal(badge.textContent,"2");assert.equal(toast,"New");
box.reset();who="second";rows=[];box.bell();await new Promise(r=>setImmediate(r));
assert.equal(badge.textContent,"");
console.log("Passed section grouping, native dialog scan, notification refresh and account isolation");
