import {resolvePortrait,clearPortraitCache} from "./r2-storage.js";
import { api, demo } from "./supabase.js";
export { api, demo };
const tables = [
  "profiles",
  "learner_photos",
  "classes",
  "enrollments",
  "assignments",
  "submissions",
  "reviews",
  "skill_notes",
  "journal",
];
const store = "wordside:sample:1";
const date = (n) => new Date(Date.now() + 86400000 * n).toISOString();
const tasks = [
  "The Last Lantern",
  "A Place I Remember",
  "Words in Context",
].map((title, i) => ({
  title,
  id: "a" + i,
  class_id: "c",
  kind: i === 1 ? "Performance task" : "Activity",
  points: 20,
  due_at: date(i + 1),
  category: ["Reading", "Writing", "Vocabulary"][i],
  prompt: [
    "Why does Ana keep the lantern burning? Support your answer with a detail from the passage.",
    "Describe a place that shaped you. Include sounds, smells and textures that bring the memory to life.",
    "Use “harbor” in two sentences, first as a noun and then as a verb.",
  ][i],
  passage: i
    ? ""
    : "On the last evening of summer, Ana climbed the hill above the harbor. Below her, the boats drifted back to shore, each carrying a small circle of light.\n\nShe counted them twice. Seven. There should have been eight.\n\nIn the window of the old house, her grandmother’s lantern still burned. Ana remembered the rule. As long as someone was out at sea, the light stayed on.\n\nShe settled on the steps with her coat around her knees. Somewhere beyond the breakwater, a bell began to ring.",
}));
const sample = () =>
  JSON.parse(localStorage.getItem(store)) || {
    profiles: [
      { id: "t", role: "teacher", name: "Ms. Reyes" },
      { id: "s", role: "student", name: "Lia Santos" },
    ],
    classes: [
      { id: "c", teacher_id: "t", name: "Dahlia", grade: 8, year: "2026–27" },
    ],
    enrollments: [{ class_id: "c", student_id: "s" }],
    assignments: tasks,
    submissions: [
      {
        id: "sub",
        assignment_id: "a1",
        student_id: "s",
        version: 1,
        created_at: date(-1),
        body: "The first thing I remember about my grandfather’s kitchen is the sound of rain. It tapped out a rhythm on the tin roof while he measured rice into a blue bowl.\n\nEvery Saturday, I sat by the window and watched him cook. He never used a clock. He knew the rice was ready by the way the steam curled above the pot.",
      },
    ],
    reviews: [],
    journal: [],
  };
export let me, data;
export async function load(role) {
  if (demo) {
    const all = sample();
    me = all.profiles.find((x) => x.role === role);
    if (role === "teacher")
      me = {
        ...me,
        email: "teacher@example.org",
        school: "Willow Grove School",
        grade_levels: "Grade 8",
        created_at: "2026-06-01",
      };
    const enrolled = all.enrollments.filter((x) => x.student_id === me.id);
    data = { ...all, journal: all.journal.filter((x) => x.owner_id === me.id) };
    if (role === "student") {
      data.classes = all.classes.filter((c) =>
        enrolled.some((e) => e.class_id === c.id),
      );
      data.assignments = all.assignments.filter(
        (a) =>
          data.classes.some((c) => c.id === a.class_id) &&
          !(Date.parse(a.publish_at) > Date.now()),
      );
      data.submissions = all.submissions.filter((x) => x.student_id === me.id);
    }
    return;
  }
  const {
    data: { user },
    error,
  } = await api.auth.getUser();
  if(error)throw error;
  if (!user) throw Error("Please sign in again.");
  const result = await Promise.all(
    tables.map(async (t) => {
      const rows = [];
      for (let offset = 0; ; offset += 500) {
        let q = api
          .from(t)
          .select()
          .order(
            t === "reviews"
              ? "submission_id"
              : t === "enrollments"
                ? "class_id"
                : "id",
          );
        if (t === "enrollments") q = q.order("student_id");
        const { data, error } = await q.range(offset, offset + 499);
        if (error) throw error;
        rows.push(...data);
        if (data.length < 500) break;
      }
      return [t, rows];
    }),
  );
  clearPortraitCache();
  data = Object.fromEntries(result);
  for(const p of data.learner_photos||[]){p.path=p.photo;p.photo=await resolvePortrait(api,p.path)}
  data.cleared=data.submissions.filter(s=>s.cleared);
  data.submissions=data.submissions.filter(s=>!s.cleared);
  const profile = data.profiles.find((x) => x.id === user.id);
  me = profile && { ...profile, email: user.email };
  if (me?.role==='teacher') {
    const groups=await api.rpc("record_groups");
    if(groups.error)throw groups.error;
    data.groups=new Map(groups.data.map(r=>[r.learner,r.roster_group]));
    const prefs=await api.from('teacher_preferences').select('portrait,archived').eq('owner_id',me.id).maybeSingle();
    if(prefs.error) throw prefs.error;
    me.prefs=prefs.data||{};
    me.prefs.portrait=await resolvePortrait(api,me.prefs.portrait);
  }
  if (!me)
    throw Error(
      "No Wordside profile exists. Confirm your registration email or contact Wordside support.",
    );
}
// Refresh only the learners in an open teacher roster. RLS and private R2
// authorization remain the source of truth; no public URLs or service keys.
export async function refreshLearnerPortraits(ids){
  if(demo||me?.role!=="teacher"||!ids.length)return false;
  const snapshot=data,owner=me.id,requested=[...new Set(ids)],remote=new Map();
  for(let offset=0;offset<requested.length;offset+=100){
    const {data:rows,error}=await api.from("learner_photos").select("id,photo").in("id",requested.slice(offset,offset+100));
    if(error||!Array.isArray(rows)||data!==snapshot||me?.id!==owner)return false;
    for(const p of rows)remote.set(p.id,p.photo);
  }
  const cached=new Map((snapshot.learner_photos||[]).map(p=>[p.id,p]));
  // Limit simultaneous authenticated R2 downloads, and reuse unchanged portraits.
  for(let offset=0;offset<requested.length;offset+=6){
    await Promise.all(requested.slice(offset,offset+6).map(async id=>{
      const path=remote.get(id),old=cached.get(id);
      if(!path){cached.delete(id);return}
      if(old?.path===path&&old.photo)return;
      const photo=await resolvePortrait(api,path);
      cached.set(id,{id,path,photo});
    }));
    if(data!==snapshot||me?.id!==owner)return false;
  }
  snapshot.learner_photos=[...cached.values()];
  return true;
}
// Refresh one roster member's work without reloading the whole teacher dashboard.
export async function refreshLearnerRecord(roomId, studentId){
  if(demo||me?.role!=="teacher")return false;
  const snapshot=data,owner=me.id;
  if(!snapshot.classes.some(c=>c.id===roomId&&c.teacher_id===owner)||
     !snapshot.enrollments.some(e=>e.class_id===roomId&&e.student_id===studentId))return false;
  const current=()=>data===snapshot&&me?.id===owner;
  async function fetchRows(table,filter,order="id"){
    const rows=[];
    for(let offset=0;;offset+=500){
      const {data:part,error}=await filter(api.from(table).select()).order(order).range(offset,offset+499);
      if(error||!Array.isArray(part)||!current())throw Error("Could not refresh student record.");
      rows.push(...part);if(part.length<500)return rows;
    }
  }
  const assignments=await fetchRows("assignments",q=>q.eq("class_id",roomId));
  const idSet=new Set(assignments.map(a=>a.id)), oldIds=new Set(snapshot.assignments.filter(a=>a.class_id===roomId).map(a=>a.id));
  const submissions=[];
  const ids=[...idSet];
  for(let i=0;i<ids.length;i+=100)submissions.push(...await fetchRows("submissions",q=>q.eq("student_id",studentId).in("assignment_id",ids.slice(i,i+100))));
  const reviews=[], subIds=submissions.map(s=>s.id);
  for(let i=0;i<subIds.length;i+=100)reviews.push(...await fetchRows("reviews",q=>q.in("submission_id",subIds.slice(i,i+100)),"submission_id"));
  if(!current())return false;
  const relevant=s=>s.student_id===studentId&&(oldIds.has(s.assignment_id)||idSet.has(s.assignment_id));
  const stale=new Set([...snapshot.submissions,...(snapshot.cleared||[])].filter(relevant).map(s=>s.id));
  const refreshed=new Set(subIds);
  snapshot.assignments=[...snapshot.assignments.filter(a=>a.class_id!==roomId),...assignments];
  snapshot.submissions=[...snapshot.submissions.filter(s=>!relevant(s)),...submissions.filter(s=>!s.cleared)];
  snapshot.cleared=[...(snapshot.cleared||[]).filter(s=>!relevant(s)),...submissions.filter(s=>s.cleared)];
  snapshot.reviews=[...snapshot.reviews.filter(r=>!stale.has(r.submission_id)&&!refreshed.has(r.submission_id)),...reviews];
  return true;
}
export async function save(table, values, id) {
  if (demo) {
    const all = sample();
    if (id)
      Object.assign(
        all[table].find((x) => x.id === id),
        values,
      );
    else
      all[table].push({
        id: crypto.randomUUID(),
        created_at: date(0),
        ...{
          classes: { teacher_id: me.id },
          submissions: { student_id: me.id },
          journal: { owner_id: me.id },
        }[table],
        ...values,
      });
    localStorage.setItem(store, JSON.stringify(all));
    if (table === "journal" && !id) return all.journal.at(-1);
  } else {
    const q = api.from(table);
    const { data: row, error } = await (id
      ? q.update(values).eq("id", id).select().single()
      : table === "journal"
        ? q.insert(values).select().single()
        : q.insert(values));
    if (error) throw error;
    return row;
  }
}
export async function provision(role, values) {
  if (demo)
    throw Error("Account creation requires a connected Supabase project.");
  const { data, error } = await api.functions.invoke("create-" + role, {
    body: values,
  });
  if (error)
    throw Error(
      (await error.context?.json?.().catch(() => null))?.error ||
        "Could not create the account. Check your connection.",
    );
  return data;
}

// Personal entries only. Classroom records use the reversible archive flow.
export async function deleteEntry(id) {
  if (
    !data.journal.some((entry) => entry.id === id && entry.owner_id === me.id)
  )
    throw Error("This entry is no longer available.");
  if (demo) {
    const all = sample();
    all.journal = all.journal.filter((entry) => entry.id !== id);
    localStorage.setItem(store, JSON.stringify(all));
    return;
  }
  const { error } = await api
    .from("journal")
    .delete()
    .eq("id", id)
    .eq("owner_id", me.id)
    .select("id")
    .single();
  if (error) throw error;
}

export async function deleteClassroomRecord(kind, id) {
  const isClass = kind === "class";
  if (
    me.role !== "teacher" ||
    !(isClass
      ? data.classes.some((c) => c.id === id && c.archived)
      : data.assignments.some((a) => a.id === id))
  )
    throw Error("Permission denied");
  if (demo) {
    const all = sample();
    const removedTasks = new Set(
      all.assignments
        .filter((a) => (isClass ? a.class_id === id : a.id === id))
        .map((a) => a.id),
    );
    const removedWork = new Set(
      all.submissions
        .filter((s) => removedTasks.has(s.assignment_id))
        .map((s) => s.id),
    );
    all.reviews = all.reviews.filter((r) => !removedWork.has(r.submission_id));
    all.submissions = all.submissions.filter((s) => !removedWork.has(s.id));
    all.assignments = all.assignments.filter((a) => !removedTasks.has(a.id));
    if (isClass) {
      all.classes = all.classes.filter((c) => c.id !== id);
      all.enrollments = all.enrollments.filter((e) => e.class_id !== id);
    }
    localStorage.setItem(store, JSON.stringify(all));
    return;
  }
  const { data: result, error } = await api.functions.invoke(
    isClass ? "delete-class" : "delete-assignment",
    {
      body: isClass
        ? { class_id: id, delete_accounts: false, confirm: true }
        : { assignment_id: id, confirm: true },
    },
  );
  if (
    error ||
    !result?.ok ||
    result.retry_required ||
    !result[isClass ? "class_deleted" : "assignment_deleted"]
  )
    throw Error(
      "Deletion could not be confirmed. Refresh the classroom before trying again.",
    );
}


