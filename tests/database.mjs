import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
assert.equal(
  readFileSync("supabase/sql/01-wordside.sql", "utf8"),
  readFileSync("supabase/migrations/20261201000000_wordside.sql", "utf8"),
  "The SQL Editor and CLI versions of the initial schema must match",
);
const db = new PGlite();
const ids = Array.from({ length: 7 }, () => crypto.randomUUID());
const [admin, teacher, other, student, stranger, course, second] = ids;
await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
grant usage on schema auth to authenticated;
insert into auth.users values ${ids.slice(0, 5).map((id) => "('" + id + "')")};`);
await db.exec(
  readFileSync("supabase/migrations/20261201000000_wordside.sql", "utf8"),
);
const query = async (q, ...args) => (await db.query(q, args)).rows;
const login = (id) => db.exec(`set role authenticated;set test.uid='${id}'`);
const denied = async (q, ...args) =>
  assert.rejects(query(q, ...args), (e) =>
    ["42501", "P0001", "23505"].includes(e.code),
  );
await query(
  "insert into profiles(id,name,role) values ($1,'Admin','admin')",
  admin,
);
const register = (a, b, c) =>
  query("select register_account($1,$2,'Test',$3)", a, b, c);
await db.exec("set role service_role");
await register(admin, teacher, null);
await register(admin, other, null);
await login(teacher);
await denied("select register_account($1,$2,'Test',null)", teacher, student);
const [{ id: cid }] = await query(
  "insert into classes(name,grade,year) values ('Iris',8,'2026') returning id",
);
await db.exec("set role service_role");
await denied("select register_account($1,$2,'Test',$3)", other, student, cid);
await register(teacher, student, cid);
await login(teacher);
const [{ id: aid }] = await query(
  "insert into assignments(class_id,title,kind,category,prompt,points,due_at) values ($1,'Rain','Activity','Writing','Describe',10,now()) returning id",
  cid,
);
await login(student);
assert.equal((await query("select * from assignments")).length, 1);
await denied("insert into classes(name,grade,year) values ('Test',8,'2026')");
await denied("update profiles set role='admin'");
const submit =
  "insert into submissions(assignment_id,body,version) values ($1,'My draft',$2) returning id";
const [{ id: sid }] = await query(submit, aid, 1);
await denied(submit, aid, 2);
const review =
  "insert into reviews(submission_id,score,feedback,revise) values ($1,$2,'Details',true)";
await denied(review, sid, 8);
for (const user of [stranger, other, admin]) {
  await login(user);
  for (const t of ["classes", "assignments", "enrollments", "submissions"])
    assert.equal((await query("select * from " + t)).length, 0);
  await denied(review, sid, 8);
  await denied(submit, aid, 1);
}
await login(teacher);
await denied(review, sid, 11);
await query(review, sid, 8);
await login(student);
assert.equal((await query("select score from reviews"))[0].score, 8);
await query(submit, aid, 2);
await login(teacher);
await query("update classes set archived=true");
await login(student);
await denied(submit, aid, 1);
await db.exec("set role anon");
await denied("select * from classes");
await db.close();
console.log("Postgres access and revision tests passed");
