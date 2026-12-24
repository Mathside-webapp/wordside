import test from "node:test";
import assert from "node:assert/strict";
import { managementHandler } from "../supabase/functions/_shared/management-handler.ts";

const teacher = crypto.randomUUID(), student=crypto.randomUUID(),
  other=crypto.randomUUID(), cls=crypto.randomUUID(), assignment=crypto.randomUUID();
function fixture({authError=false, forbidden=false, queued=[], pendingCount=queued.length, failAuth=false, reset=false}={}) {
  const calls=[];
  const service={
    auth:{
      getUser:async token=>({data:{user:authError?null:{id:teacher}},error:authError?"invalid":null}),
      admin:{
        deleteUser:async id=>{calls.push(["delete",id]); if(failAuth)throw Error("Auth outage"); return {error:null};},
        updateUserById:async (id,attrs)=>{calls.push(["reset",id,attrs.password]);return {error:null};}
      }
    },
    rpc:async (fn,args)=>{
      calls.push([fn,args]);
      if(forbidden)return {error:{code:"42501"},data:null};
      if(fn==="wordside_ack_student_deletion")return {error:null,data:true};
      return {error:null,data:reset?{authorized_student:student}:{pending_auth_ids:queued,pending_auth_count:pendingCount,class_deleted:true}};
    },
  };
  const invoke=(op,body,{token="mock",method="POST"}={})=>managementHandler(op,()=>service)(
    new Request("https://wordside.example.invalid",{method,headers:token?{authorization:"Bearer "+token,"content-type":"application/json"}:{},...(method==="POST"?{body:JSON.stringify(body)}:{})}));
  return {calls,invoke};
}
test("missing or invalid sessions and unconfirmed requests never call SQL",async()=>{
  let f=fixture();
  assert.equal((await f.invoke("delete-class",{class_id:cls,delete_accounts:true,confirm:true},{token:""})).status,401);
  assert.equal((await f.invoke("delete-class",{class_id:cls,delete_accounts:true})).status,400);
  assert.equal((await f.invoke("delete-class",{class_id:cls,confirm:true})).status,400);
  assert.equal((await f.invoke("delete-student",{student_id:student,confirm:true})).status,400);
  assert.equal((await f.invoke("delete-activity",{assignment_id:"bad",confirm:true})).status,400);
  assert.equal(f.calls.length,0);
  f=fixture({authError:true});
  assert.equal((await f.invoke("delete-class",{class_id:cls,delete_accounts:false,confirm:true})).status,401);
  assert.equal(f.calls.length,0);
});
test("actor is bound to verified identity and ownership failure prevents Auth deletion",async()=>{
  const f=fixture({forbidden:true});
  const response=await f.invoke("delete-class",{class_id:cls,delete_accounts:true,confirm:true,actor:other,role:"admin"});
  assert.equal(response.status,403);
  assert.equal(f.calls.length,1);
  assert.equal(f.calls[0][1].p_actor,teacher);
});
test("class deletion retains accounts by choice",async()=>{
  const f=fixture();
  const r=await f.invoke("delete-class",{class_id:cls,delete_accounts:false,confirm:true});
  assert.equal(r.status,200);
  assert.deepEqual(f.calls,[["wordside_manage_classroom",{p_actor:teacher,p_operation:"delete-class",p_target:cls,p_classroom:null,p_delete_accounts:false}]]);
});
test("only server-authorized Auth IDs are deleted and acknowledged",async()=>{
  const f=fixture({queued:[student],pendingCount:2});
  const r=await f.invoke("delete-class",{class_id:cls,delete_accounts:true,confirm:true,pending_auth_ids:[other]});
  assert.equal(r.status,202);
  const data=await r.json();
  assert.equal(data.pending_auth_count,1);
  assert.equal(data.retry_required,true);
  assert.equal("pending_auth_ids" in data,false);
  assert.deepEqual(f.calls[1],["delete",student]);
  assert.deepEqual(f.calls[2],["wordside_ack_student_deletion",{p_actor:teacher,p_student:student}]);
});
test("an Auth outage retains the queue for an explicit retry",async()=>{
  let f=fixture({queued:[student],failAuth:true});
  const r=await f.invoke("delete-student",{student_id:student,delete_account:true,confirm:true});
  assert.equal(r.status,202);
  assert.equal((await r.json()).pending_auth_count,1);
  f=fixture({queued:[student]});
  assert.equal((await f.invoke("retry-student-deletions",{confirm:true})).status,200);
});
test("remove-only and assignment-type endpoints preserve fixed server operation",async()=>{
  const f=fixture();
  assert.equal((await f.invoke("delete-student",{student_id:student,class_id:cls,delete_account:false,confirm:true})).status,200);
  assert.equal(f.calls[0][1].p_operation,"remove-student");
  assert.equal((await f.invoke("delete-performance-task",{assignment_id:assignment,operation:"delete-class",confirm:true})).status,200);
  assert.equal(f.calls[1][1].p_operation,"delete-performance-task");
});
test("reset only the authorized student, with generated temporary password",async()=>{
  const f=fixture({reset:true});
  const r=await f.invoke("reset-student-password",{student_id:student,class_id:cls,confirm:true,password:"attacker"});
  assert.equal(r.status,200);
  const data=await r.json();
  assert.equal(data.temporary_password,f.calls[1][2]);
  assert.equal(f.calls[1][1],student);
  assert.ok(data.temporary_password.length>=20);
  assert.notEqual(data.temporary_password,"attacker");
});

import { studentBatch } from "../supabase/functions/_shared/student-batch.ts";
test("batch creation validates every entry and delegates only allowed fields",async()=>{
  const seen=[];
  const single=async r=>{seen.push(await r.json()); return Response.json({username:"student"+seen.length,password:"temporary-secret"},{status:201});};
  const batch=studentBatch("create",single);
  const call=students=>batch(new Request("https://test.invalid",{method:"POST",headers:{authorization:"Bearer mock"},body:JSON.stringify({class_id:cls,confirm:true,students,role:"admin"})}));
  assert.equal((await call([{name:"Valid"},{name:""}])).status,400);
  assert.equal(seen.length,0);
  const r=await call([{name:" Ana ",role:"admin",id:other},{name:"Ben"}]);
  assert.equal(r.status,200);
  assert.deepEqual(seen,[{name:"Ana",class_id:cls,confirm:true},{name:"Ben",class_id:cls,confirm:true}]);
});
test("bulk reset reports per-student errors and rejects duplicate IDs",async()=>{
  let seen=0;
  const batch=studentBatch("reset",async()=>{seen++;return Response.json(seen===1?{temporary_password:"random"}:{error:"Permission denied"},{status:seen===1?200:403});});
  const call=student_ids=>batch(new Request("https://test.invalid",{method:"POST",headers:{authorization:"Bearer mock"},body:JSON.stringify({class_id:cls,confirm:true,student_ids})}));
  assert.equal((await call([student,student])).status,400);
  const r=await call([student,other]);
  assert.equal(r.status,207);
  assert.equal((await r.json()).results[1].ok,false);
});
