import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const records=read("../js/records.js"),app=read("../js/app.js"),css=read("../css/moon.css");
assert.match(records,/tool\("Remove from class", "removeMember", id, "trash-2"\)/);
assert.match(css,/\[data-action=removeMember\].*background:#fff0f0/);
const source=records.slice(records.indexOf("  async function confirmMembers"),records.indexOf("  async function manage"));
let calls=[],allow=false;
const root={isConnected:true,dataset:{room:"class1"},querySelectorAll:()=>[{value:"s1"},{value:"s2"}]};
const box={innerHTML:"",querySelectorAll:()=>[]},mode={value:"each"},reveal={checked:false};
const form={elements:{mode,reveal},querySelector:s=>s===".reset-inputs"?box:{}};
const modal={open:true,querySelector:()=>form};
const confirm=Function("ask","data","modal","document","show","person","btn","submit",source+";return confirmMembers")(
 async(...args)=>{calls.push(["ask",...args]);return allow},
 {profiles:[{id:"s1",name:"Ana & Ben"}]},modal,{getElementById:()=>root},
 (...args)=>calls.push(["show",...args]),id=>id,()=>"",x=>x);
await confirm("resetOne","s1");
assert.equal(calls.length,1);assert.equal(calls[0][1],"Reset password?");assert.match(calls[0][2],/Ana & Ben/);
allow=true;calls=[];await confirm("resetOne","s1");
assert.deepEqual(calls.map(x=>x[0]),["ask","show"]);assert.match(calls[1][2],/type="hidden" name="mode" value="each"/);
calls=[];await confirm("resetSelected");
assert.deepEqual(calls.map(x=>x[0]),["ask","show"]);assert.match(calls[0][2],/2 selected learners/);
assert.match(calls[1][2],/Same password for everyone/);
calls=[];await confirm("removeMember","s1");
assert.deepEqual(calls.map(x=>x[0]),["show"]);assert.match(calls[0][2],/account and work will be kept/);
assert.ok(!app.includes("btn quick-create"));
assert.ok(app.includes('btn("Create class", "class", "", "btn primary", "plus")'));
assert.ok(app.includes('btn("Add competency","note","","btn primary","plus")'));
assert.ok(app.includes('panel-create'));
console.log("v28 roster trash icon, cancellable password confirmation, and panel-only creation controls passed.");
