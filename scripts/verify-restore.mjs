import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import pg from "pg";

const status = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
  }),
);
assert.equal(
  status.API_URL,
  "http://127.0.0.1:54321",
  "Restore verification only permits the local stack",
);
const container = "supabase_db_BuildWithIkram";
const database = `learning_restore_${randomUUID().replaceAll("-", "")}`;
const connection = "postgresql://postgres:postgres@127.0.0.1:54322/";
const source = new pg.Client({ connectionString: connection + "postgres" });
await source.connect();
let restored;
try {
  const before = await source.query(
    "select (select count(*)::integer from auth.users) users,(select count(*)::integer from public.courses) courses,(select count(*)::integer from learning_private.question_versions) versions,(select jsonb_agg(to_jsonb(a) order by id) from learning_private.attempt_questions a) snapshots",
  );
  const dump = execFileSync(
    "docker",
    [
      "exec",
      container,
      "pg_dump",
      "-U",
      "postgres",
      "-d",
      "postgres",
      "--format=custom",
      "--schema=public",
      "--schema=learning_private",
      "--schema=auth",
      "--schema=supabase_migrations",
    ],
    { maxBuffer: 128 * 1024 * 1024 },
  );
  mkdirSync("artifacts", { recursive: true });
  writeFileSync("artifacts/learning-local.dump", dump, { mode: 0o600 });
  await source.query(`create database "${database}" template template0`);
  restored = new pg.Client({ connectionString: connection + database });
  await restored.connect();
  await restored.query("drop schema public");
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      container,
      "pg_restore",
      "-U",
      "supabase_admin",
      "-d",
      database,
      "--exit-on-error",
    ],
    { input: dump, stdio: ["pipe", "pipe", "pipe"] },
  );
  const after = await restored.query(
    "select (select count(*)::integer from auth.users) users,(select count(*)::integer from public.courses) courses,(select count(*)::integer from learning_private.question_versions) versions,(select jsonb_agg(to_jsonb(a) order by id) from learning_private.attempt_questions a) snapshots",
  );
  assert.deepEqual(
    after.rows,
    before.rows,
    "Restored users, course content, versions and historical snapshots match",
  );
  await restored.query("set role authenticated");
  await restored.query(
    "select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false)",
  );
  assert.equal(
    (await restored.query("select count(*)::integer n from public.profiles"))
      .rows[0].n,
    1,
    "Restored RLS still isolates profiles",
  );
  await assert.rejects(
    restored.query("select * from learning_private.answer_options"),
    (e) => e.code === "42501",
  );
  console.log(
    "Local backup restored into an isolated temporary database; data, snapshots, RLS and answer-key denial verified. Dump: artifacts/learning-local.dump (sensitive, ignored).",
  );
} finally {
  await restored?.end();
  await source.query(`drop database if exists "${database}" with (force)`);
  await source.end();
}
