// Isolated embedded PostgreSQL. Does not connect to the live Wordside project.
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db=new PGlite();
const id=()=>crypto.randomUUID();
const [teacher,other,solo,shared,foreign,keep,removed]=Array.from({length:7},id);
const [main,second,external,keepClass]=Array.from({length:4},id);
const [activity,performance,otherTask,keepTask,secondTask]=Array.from({length:5},id);
const [aSub,pSub,keepSub,secondSub]=Array.from({length:4},id);
const q=async(sql,...params)=>(await db.query(sql,params)).rows;
const count=async(table,where,...params)=>Number((await q("select count(*) as n from "+table+" where "+where,...params))[0].n);
const role=async(name)=>db.exec("reset role; set role "+name);
const manage=async(actor,op,target=null,classroom=null,deleteAccounts=false)=>{
  await role("service_role");
  try{return (await q("select public.wordside_manage_classroom($1,$2,$3,$4,$5) as result",actor,op,target,classroom,deleteAccounts))[0].result;}
  finally{await db.exec("reset role");}
};
const denied=fn=>assert.rejects(fn,e=>e.code==="42501");
try{
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    grant usage on schema auth to authenticated;`);
  await db.exec(readFileSync("supabase/sql/01-wordside.sql","utf8"));
  await db.exec(readFileSync("supabase/sql/03-classroom-management.sql","utf8"));
  for(const user of [teacher,other,solo,shared,foreign,keep,removed]){
    await q("insert into auth.users values($1,$2)",user,user+"@student.wordside.invalid");
    const teacherRole=[teacher,other].includes(user);
    await q("insert into profiles(id,name,role,created_by) values($1,'Test',$2,$3)",user,teacherRole?"teacher":"student",teacherRole?null:user===foreign?other:teacher);
  }
  for(const [cid,owner] of [[main,teacher],[second,teacher],[external,other],[keepClass,teacher]])
    await q("insert into classes(id,teacher_id,name,grade,year) values($1,$2,'Test',9,'2026')",cid,owner);
  for(const [cid,sid] of [[main,solo],[main,shared],[second,shared],[external,foreign],[keepClass,keep],[main,removed]])
    await q("insert into enrollments values($1,$2)",cid,sid);
  for(const [aid,cid,kind] of [[activity,main,"Activity"],[performance,main,"Performance task"],[otherTask,external,"Activity"],[keepTask,keepClass,"Activity"],[secondTask,second,"Activity"]])
    await q("insert into assignments(id,class_id,title,kind,category,prompt,points,due_at) values($1,$2,'Test',$3,'Writing','Write',10,now())",aid,cid,kind);
  for(const [sid,aid,learner] of [[aSub,activity,removed],[pSub,performance,solo],[keepSub,keepTask,keep],[secondSub,secondTask,shared]]){
    await q("insert into submissions(id,assignment_id,student_id,body,version) values($1,$2,$3,'Text',1)",sid,aid,learner);
    await q("insert into reviews(submission_id,score,feedback) values($1,8,'Feedback')",sid);
  }
  await q("insert into journal(owner_id,section,title,body) values($1,'Notebook','Note','Text')",solo);
  await role("authenticated");
  await denied(()=>q("select public.wordside_manage_classroom($1,'delete-class',$2,null,true)",teacher,main));
  await denied(()=>q("select * from wordside_private.pending_student_auth_deletions"));
  await denied(()=>q("select wordside_private.queue_student_auth_deletion($1,$2,null)",teacher,solo));
  await db.exec("reset role");
  await denied(()=>manage(other,"delete-class",main,null,true));
  await denied(()=>manage(teacher,"delete-assignment",otherTask));
  await denied(()=>manage(teacher,"delete-performance-task",activity));
  await denied(()=>manage(teacher,"delete-student",foreign));
  await denied(()=>manage(teacher,"reset-student-password",foreign,external));
  assert.equal((await manage(teacher,"reset-student-password",solo,main)).authorized_student,solo);
  assert.equal((await manage(teacher,"remove-student",removed,main)).work_retained,true);
  assert.equal(await count("enrollments","class_id=$1 and student_id=$2",main,removed),0);
  assert.equal(await count("submissions","id=$1",aSub),1);
  assert.equal((await manage(teacher,"delete-activity",activity)).assignment_deleted,true);
  assert.equal(await count("submissions","id=$1",aSub),0);
  assert.equal(await count("reviews","submission_id=$1",aSub),0);
  assert.equal((await manage(teacher,"delete-class",keepClass,null,false)).preserved_students,1);
  assert.equal(await count("profiles","id=$1",keep),1);
  assert.equal(await count("assignments","id=$1",keepTask),0);
  const deletion=await manage(teacher,"delete-class",main,null,true);
  assert.equal(deletion.class_deleted,true);
  assert.equal(deletion.preserved_students,1);
  assert.deepEqual(deletion.pending_auth_ids,[solo]);
  assert.equal(await count("profiles","id=$1",solo),0);
  assert.equal(await count("auth.users","id=$1",solo),1);
  assert.equal(await count("journal","owner_id=$1",solo),0);
  assert.equal(await count("reviews","submission_id=$1",pSub),0);
  assert.equal(await count("profiles","id=$1",shared),1);
  assert.equal(await count("profiles","id=$1",removed),1);
  assert.equal(await count("submissions","id=$1",secondSub),1);
  assert.equal((await manage(other,"retry-student-deletions")).pending_auth_count,0);
  assert.deepEqual((await manage(teacher,"retry-student-deletions")).pending_auth_ids,[solo]);
  await role("service_role");
  assert.equal((await q("select public.wordside_ack_student_deletion($1,$2) as ok",teacher,solo))[0].ok,false);
  await db.exec("reset role");
  await q("delete from auth.users where id=$1",solo);
  await role("service_role");
  assert.equal((await q("select public.wordside_ack_student_deletion($1,$2) as ok",teacher,solo))[0].ok,true);
  await db.exec("reset role");
  // Defense in depth: reject a globally destructive account action even if a
  // future import somehow enrolls that account in a different teacher's class.
  await q("insert into enrollments values($1,$2)",external,shared);
  await denied(()=>manage(teacher,"delete-student",shared,second));
  await q("delete from enrollments where class_id=$1 and student_id=$2",external,shared);
  assert.deepEqual((await manage(teacher,"delete-student",shared,second)).pending_auth_ids,[shared]);
  assert.equal(await count("submissions","id=$1",secondSub),0);
  assert.equal(await count("classes","id=$1",second),1);
  assert.equal(await count("classes","id=$1",external),1);
  assert.equal(await count("profiles","id=$1",foreign),1);
  console.log("Management SQL authorization, class/student isolation, deletion, retry and cascade tests passed.");
}finally{await db.close();}
