import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {pendingReviewRows,badgeText,fetchReviewCount} from "../js/submission-badge.js";
const snapshot={
 classes:[{id:"active"},{id:"archive",archived:true}],
 assignments:[{id:"a",class_id:"active"},{id:"b",class_id:"active",archived:true},{id:"c",class_id:"archive"}],
 submissions:[
  {id:"old",assignment_id:"a",student_id:"1",version:1},
  {id:"new",assignment_id:"a",student_id:"1",version:2,sender:"1"},
  {id:"peer",assignment_id:"a",student_id:"2",version:1,sender:"1"},
  {id:"cleared",assignment_id:"a",student_id:"3",version:1,cleared:"teacher"},
  {id:"graded",assignment_id:"a",student_id:"4",version:1},
  {id:"archived",assignment_id:"b",student_id:"5",version:1},
  {id:"classArchive",assignment_id:"c",student_id:"6",version:1},
  {id:"solo",assignment_id:"a",student_id:"7",version:1}
 ],
 reviews:[{submission_id:"graded"}]
};
assert.deepEqual(pendingReviewRows(snapshot).map(s=>s.id),["new","solo"]);
assert.equal(badgeText(0),"");
assert.equal(badgeText(1),"1");
assert.equal(badgeText(99),"99");
assert.equal(badgeText(100),"99+");
assert.equal(badgeText(502),"99+");
const large=Array.from({length:502},(_,i)=>({id:"x"+i,assignment_id:"a",student_id:"s"+i,version:1}));
let pages=0;
const api={from:table=>({select(){return this},order(){return this},is(){return this},async range(start,end){pages++;return {data:(table==="submissions"?large:[]).slice(start,end+1),error:null}}})};
assert.equal(await fetchReviewCount(api,snapshot),502);
assert.equal(pages,3);
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const app=read("../js/app.js"),css=read("../css/moon.css"),access=read("../js/access.js");
assert.match(app,/setInterval\(refreshSubmissionBadge,20000\)/);
assert.match(app,/if\(v==="Submissions"&&isTeacher\(\)&&api\)await load\(me.role\)/);
assert.match(app,/badge.hidden=!count/);
assert.match(css,/\.submission-count\[hidden\]\{display:none!important\}/);
assert.match(css,/\.library .mast .user button.word-bell\{background:#fbf9ff;color:#a986d2/);
assert.ok(!access.includes("Students can enter their 12-digit LRN"));
assert.ok(access.includes("Email, username or 12-digit LRN"));
assert.match(app,/action==="quick"&&section==="Overview"/);
console.log("v25 badge counts, paginated polling, capped display, hidden zero, LRN hint and bell color passed.");
