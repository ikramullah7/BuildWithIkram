// Temporary, local-only legacy fixtures for regression tests. Never reset owner data.
import pg from "pg";
import fs from "node:fs";
import { spawn } from "node:child_process";
const fixtureCourses = [
  "20000000-0000-0000-0000-000000000001",
  "20000000-0000-0000-0000-000000000002",
];
const fixtureUsers = [
  "10000000-0000-0000-0000-000000000001",
  "10000000-0000-0000-0000-000000000002",
  "10000000-0000-0000-0000-000000000003",
  "10000000-0000-0000-0000-000000000004",
];
const [command, ...args] = process.argv.slice(2);
if (!["playwright", "supabase", "node"].includes(command))
  throw new Error("Expected a local test command");
const db = new pg.Client({
  connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
});
await db.connect();
let addedCourses = [],
  addedUsers = [],
  prepared = false,
  child;
try {
  await db.query("select pg_advisory_lock(781245)");
  const existing = (
    await db.query(
      "select id,title,demonstration from public.courses where id=any($1::uuid[])",
      [fixtureCourses],
    )
  ).rows;
  if (existing.length)
    throw new Error(
      "Regression course IDs already exist; refusing to modify existing course data",
    );
  const expectedEmails = [
    "learner-a@example.test",
    "learner-b@example.test",
    "admin@example.test",
    "history@example.test",
  ];
  const users = (
    await db.query(
      `select u.id,u.email,
    exists(select 1 from auth.identities i where i.user_id=u.id and i.provider='email' and i.provider_id=u.id::text) identity_ok,
    exists(select 1 from learning_private.admins a where a.user_id=u.id) administrator
    from auth.users u where u.id=any($1::uuid[])`,
      [fixtureUsers],
    )
  ).rows;
  for (const u of users) {
    const index = fixtureUsers.indexOf(u.id);
    if (
      u.email !== expectedEmails[index] ||
      !u.identity_ok ||
      u.administrator !== (index === 2)
    )
      throw new Error(
        "A synthetic account was altered; refusing to repair or modify it",
      );
  }
  const conflicts = await db.query(
    "select 1 from auth.users where email=any($1::text[]) and not(id=any($2::uuid[]))",
    [expectedEmails, fixtureUsers],
  );
  if (conflicts.rowCount)
    throw new Error(
      "Synthetic email is used by another account; test fixtures refused",
    );
  const localEnv = fs.readFileSync(".env.local", "utf8");
  const configuredUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL ??
    localEnv
      .match(/^NEXT_PUBLIC_SUPABASE_URL=(.*)$/m)?.[1]
      ?.trim()
      .replace(/^["']|["']$/g, "");
  if (
    !["http://127.0.0.1:54321", "http://localhost:54321"].includes(
      configuredUrl,
    )
  )
    throw new Error(
      "Tests require the local Supabase URL; no hosted services are permitted",
    );
  addedCourses = fixtureCourses.filter(
    (id) => !existing.some((c) => c.id === id),
  );
  addedUsers = fixtureUsers.filter((id) => !users.some((u) => u.id === id));
  await db.query("begin");
  try {
    await db.query(
      fs.readFileSync("supabase/fixtures/legacy-learning.sql", "utf8"),
    );
    await db.query("commit");
    prepared = true;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
  const executable =
    command === "node" ? process.execPath : `node_modules/.bin/${command}`;
  child = spawn(executable, args, { stdio: "inherit", env: process.env });
  const forward = (signal) => child.kill(signal);
  const interrupt = () => forward("SIGINT"),
    terminate = () => forward("SIGTERM");
  process.on("SIGINT", interrupt);
  process.on("SIGTERM", terminate);
  const code = await new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (status) => resolve(status ?? 1));
  });
  process.removeListener("SIGINT", interrupt);
  process.removeListener("SIGTERM", terminate);
  process.exitCode = code;
} finally {
  if (prepared) {
    await db.query("begin");
    try {
      for (const id of addedCourses)
        await db.query("select learning_private.remove_course_content($1)", [
          id,
        ]);
      if (addedUsers.length)
        await db.query("delete from auth.users where id=any($1::uuid[])", [
          addedUsers,
        ]);
      await db.query("commit");
    } catch (e) {
      await db.query("rollback");
      process.exitCode = 1;
      console.error("Temporary fixture cleanup failed:", e.message);
    }
  }
  await db.query("select pg_advisory_unlock(781245)");
  await db.end();
}
