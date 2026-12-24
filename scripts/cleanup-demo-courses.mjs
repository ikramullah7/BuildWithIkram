// Explicitly requested cleanup of the two known local demonstration courses.
import pg from "pg";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const ids = [
  "20000000-0000-0000-0000-000000000001",
  "20000000-0000-0000-0000-000000000002",
];
const names = [
  "Linux foundations: local demonstration",
  "Draft demonstration course",
];
const db = new pg.Client({
  connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
});
await db.connect();
try {
  await db.query("begin");
  await db.query("select pg_advisory_xact_lock(781245)");
  await db.query("select pg_advisory_xact_lock(781239)");
  await db.query("select pg_advisory_xact_lock(781240)");
  const courses = (
    await db.query(
      "select * from public.courses where id=any($1::uuid[]) for update",
      [ids],
    )
  ).rows;
  for (const c of courses)
    if (!c.demonstration || c.title !== names[ids.indexOf(c.id)])
      throw new Error(
        "Course no longer matches a known demonstration; cleanup refused",
      );
  const unrelated = async () =>
    (
      await db.query(
        "select jsonb_build_object('users',(select count(*) from auth.users),'profiles',(select count(*) from public.profiles),'admins',(select count(*) from learning_private.admins),'other_courses',(select coalesce(jsonb_agg(to_jsonb(c) order by c.id),'[]') from public.courses c where not(c.id=any($1::uuid[])))) snapshot",
        [ids],
      )
    ).rows[0].snapshot;
  const before = await unrelated();
  const backup = { courses };
  const selectors = {
    modules: "select * from public.modules where course_id=any($1::uuid[])",
    lessons: "select * from public.lessons where course_id=any($1::uuid[])",
    enrolments:
      "select * from public.enrolments where course_id=any($1::uuid[])",
    completions:
      "select * from public.lesson_completions where lesson_id in(select id from public.lessons where course_id=any($1::uuid[]))",
    attempts:
      "select * from learning_private.attempts where lesson_id in(select id from public.lessons where course_id=any($1::uuid[]))",
  };
  for (const [key, sql] of Object.entries(selectors))
    backup[key] = (await db.query(sql, [ids])).rows;
  const archive = fs.mkdtempSync(
    path.join(os.tmpdir(), "buildwithikram-demo-cleanup-"),
  );
  fs.chmodSync(archive, 0o700);
  fs.writeFileSync(
    path.join(archive, "course-records.json"),
    JSON.stringify(backup, null, 2),
    { mode: 0o600 },
  );
  for (const id of ids)
    await db.query("select learning_private.remove_course_content($1)", [id]);
  const after = await unrelated();
  if (JSON.stringify(before) !== JSON.stringify(after))
    throw new Error("Unrelated record counts/content changed; rolling back");
  await db.query("commit");
  console.log(
    JSON.stringify({
      removed_courses: courses.length,
      remaining_courses: after.other_courses.length,
      unrelated_data_preserved: true,
      archive,
    }),
  );
} catch (e) {
  await db.query("rollback");
  throw e;
} finally {
  await db.end();
}
