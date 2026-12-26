import assert from "node:assert/strict";
import {arrange,manageTeam} from "../js/teams.js";
import {actionArt,nightSky} from "../js/magic.js";
const ids=Array.from({length:45},(_,i)=>String(i));
for(const [mode,count] of [["pair",23],["group",7],["class",1]]){
 for(const random of [true,false]){
  const rows=arrange(ids,mode,count,random);
  assert.deepEqual(new Set(rows.map(r=>r.member)),new Set(ids));
  const sizes=Array.from({length:count},(_,i)=>{
   const members=rows.filter(m=>m.num===i+1);
   assert.equal(members.filter(m=>m.leads).length,1);
   return members.length;
  });
  assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1);
 }
}
const rows=[{member:"a",display_name:"Ana",num:1,leads:true},{member:"b",display_name:"Lee",num:1,leads:false}];
let html;
globalThis.document={querySelector:()=>({})};
async function test(mode,teacher,id,unassigned){
 await manageTeam({team_mode:mode,id:"task",member_limit:4,student_formed:true},{
  me:{id},teacher,api:{rpc:name=>name==="team_roster"?(unassigned?rows.map(r=>({...r,leads:false,num:null})):rows):[{member:"b",mark:4}]},
  checked:x=>x,show:(_,s)=>html=s,esc:String,submit:String
 });
}
await test("class",true,"teacher",false);
assert.match(html,/Representative/);assert.match(html,/Save leaders/);
await test("pair",false,"a",true);assert.match(html,/type="radio"/);
await test("group",false,"a",true);assert.match(html,/type="checkbox"/);
await test("group",false,"a",false);assert.match(html,/Save ratings/);
await test("group",false,"b",false);assert.doesNotMatch(html,/Save ratings|4\/5/);
assert.match(actionArt("answer"),/post-bird/);
assert.match(actionArt("post"),/post-bird/);
assert.match(actionArt("assign"),/magic-action write/);
assert.match(actionArt("deleteTask"),/magic-action erase/);
assert.match(nightSky,/night-rider/);
console.log("Team sizes, leader roles, student forms, privacy and animation routing passed.");
