// Regression coverage for the class record and update guard after the two-sheet redesign.
import {readFileSync,writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {zipSync,strToU8,unzipSync,strFromU8} from "../js/vendor/fflate.js";
import {progressRows} from "../js/tracker.js";
const read=name=>readFileSync(new URL("../js/"+name+".js",import.meta.url),"utf8");
const records=read("records"),app=read("app");
const data={classes:[{id:"c",name:"Sample & Test",grade:9,year:"2026"}],profiles:[{id:"s",name:"=literal"},{id:"t",name:"Test"}],groups:new Map([["s",1],["t",0]]),
 enrollments:["s","t"].map(student_id=>({student_id,class_id:"c"})),
 assignments:[0,1,2].map(id=>({id,title:"Work "+id,exam:id===1?1:0,kind:id===2?"Performance task":"Activity",points:10,competency:"Reading",class_id:"c",due_at:"2026-01-01"})),
 submissions:[0,1,2].map(id=>({id,assignment_id:id,student_id:"s",version:1})),
 reviews:[0,1,2].map(id=>({submission_id:id,score:9-id}))};
let bytes;
const record=Function("data","document","zipSync","strToU8","capture","icon",records.replace(/^import .*$/gm,"").replace("export function records","function records").replace('const link = document.createElement("a");','return capture(bytes);')+";return records")(data,{addEventListener(){}},zipSync,strToU8,b=>bytes=b,()=>"");
const ledger=record({person:id=>id,btn:String,cls:id=>data.classes.find(c=>c.id===id),review:id=>data.reviews[id],latest:(a,id)=>data.submissions.find(s=>s.assignment_id===a&&s.student_id===id),esc:String});
const html=ledger.record();
assert.match(html,/Total score \/ 20/);
assert.doesNotMatch(html,/Exams|Weights|Initial grade/);
ledger.act("excel","");
const files=unzipSync(bytes);
assert.match(strFromU8(files["xl/workbook.xml"]),/Written Works.*Performance Tasks/);
assert.match(strFromU8(files["xl/worksheets/sheet1.xml"]),/Test.*=literal.*<v>17<\/v>/);
assert.match(strFromU8(files["xl/worksheets/sheet2.xml"]),/<v>7<\/v>/);
if(process.env.TEST_BOOK)writeFileSync(process.env.TEST_BOOK,bytes);
data.reviews[2].revise=true;
const [marked,empty]=progressRows(data,"active");
assert.equal(marked.percent,85);
assert.equal(empty.percent,null);
data.submissions.push({assignment_id:0,student_id:"s",version:2,id:3});
assert.equal(progressRows(data,"active")[0].percent,80);
const version=JSON.parse(readFileSync(new URL("../version.json",import.meta.url)));
assert.ok(app.includes("v.release>"+version.release));
assert.match(app,/modal.open\|\|\$\("form,.workspace"\)/);
console.log("Passed class record, two sheets, competency progress, revisions and update checks");

// A sidebar's minimum height must never apply to the update prompt.
const modal={open:true};
let notice=null,release=version.release,editing=false;
const document={
 body:{append(n){notice=n}},
 querySelector(){return editing||notice},
 createElement(tag){return {tag,setAttribute(){},showModal(){this.open=true},remove(){notice=null}}}
};
const check=Function("document","modal","btn","fetch",app.slice(app.indexOf("let postponedRelease"),app.indexOf("function teacherProfile"))+";return checkVersion")(document,modal,String,async()=>({json:async()=>({release})}));
async function poll(){check();await new Promise(resolve=>setImmediate(resolve))}
await poll();assert.equal(notice,null);
modal.open=false;await poll();assert.equal(notice,null);
release++;editing=true;await poll();assert.equal(notice,null);
editing=false;await poll();assert.equal(notice.tag,"dialog");assert.ok(notice.open);
assert.match(notice.innerHTML,/Later.*Update now/);
notice.onclose();await poll();assert.equal(notice,null);
release++;await poll();assert.ok(notice.open);
console.log("Passed modal, edit protection, dismissal and newer release checks");
