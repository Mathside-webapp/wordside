import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {temporaryPassword,usernameBase,createStudentIdentity} from "../supabase/functions/enroll-roster/credentials.js";
const examples=new Set(Array.from({length:200},temporaryPassword));
assert.equal(examples.size,200);
for(const p of examples){
 assert.match(p,/^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789]{16}$/);
 assert.match(p,/[A-Z]/);assert.match(p,/[a-z]/);assert.match(p,/[2-9]/);
}
assert.equal(usernameBase(9,"Ana Reyes"),"g9.ana.reyes");
assert.equal(usernameBase(10,"  Ána Dela Cruz  "),"g10.ana.dela.cruz");
assert.equal(usernameBase(9,"你好"),"g9.student");
const calls=[];
const admin={async createUser(input){calls.push(input);return calls.length<3?{data:{user:null},error:{code:"email_exists"}}:{data:{user:{email:input.email}},error:null}}};
const p=temporaryPassword(),result=await createStudentIdentity(admin,9,"Ana Reyes",p);
assert.equal(result.data.user.email,"g9.ana.reyes3@student.wordside.invalid");
assert.deepEqual(calls.map(x=>x.email),["g9.ana.reyes@student.wordside.invalid","g9.ana.reyes2@student.wordside.invalid","g9.ana.reyes3@student.wordside.invalid"]);
assert.ok(calls.every(x=>x.email_confirm&&x.password===p));
let failed=0;await createStudentIdentity({async createUser(){failed++;return {data:{user:null},error:{code:"over_request_rate_limit"}}}},9,"Ana",p);
assert.equal(failed,1);
const read=p=>readFileSync(new URL(p,import.meta.url),"utf8");
const mode=read("../js/records.js");
assert.match(mode,/ids.length===1\?'<input type="hidden" name="mode" value="each">'/);
assert.ok(mode.includes("Same password for everyone"));
assert.ok(mode.includes("Enter a new password for each learner"));
assert.ok(!mode.includes("Generate unique passwords"));
for(const name of ["enroll-roster","create-students","create-student","reset-student-passwords","reset-student-password"]){
 const source=read("../supabase/functions/"+name+"/index.ts");
 assert.match(source,/from "\.\/credentials\.js"/);
 assert.ok(!source.includes("crypto.randomUUID()"));
 assert.equal(read("../supabase/functions/"+name+"/credentials.js"),read("../supabase/functions/enroll-roster/credentials.js"));
}
console.log("v27 name-based usernames, collision-safe creation, random 16-character passwords, and single/bulk reset UI passed");
