import { createClient } from "@supabase/supabase-js";
const url = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!!url !== !!key || (key && !key.startsWith("sb_publishable_")))
  throw Error("Provide both the Wordside URL and publishable key.");
export const api = url ? createClient(url, key) : null;
export const demo =
  !api && (import.meta.env.DEV || import.meta.env.MODE === "demo");
const tables = [
  "profiles",
  "classes",
  "enrollments",
  "assignments",
  "submissions",
  "reviews",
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
    const enrolled = all.enrollments.filter((x) => x.student_id === me.id);
    data = { ...all, journal: all.journal.filter((x) => x.owner_id === me.id) };
    if (role === "student") {
      data.classes = all.classes.filter((c) =>
        enrolled.some((e) => e.class_id === c.id),
      );
      data.assignments = all.assignments.filter((a) =>
        data.classes.some((c) => c.id === a.class_id),
      );
      data.submissions = all.submissions.filter((x) => x.student_id === me.id);
    }
    return;
  }
  const {
    data: { user },
    error,
  } = await api.auth.getUser();
  if (error || !user) throw Error("Please sign in again.");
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
  data = Object.fromEntries(result);
  me = data.profiles.find((x) => x.id === user.id);
  if (!me)
    throw Error(
      "No approved Wordside profile. Contact your school administrator.",
    );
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
  } else {
    const q = api.from(table);
    const { error } = await (id
      ? q.update(values).eq("id", id).select().single()
      : q.insert(values));
    if (error) throw error;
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
