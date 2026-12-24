import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import pg from "pg";

const status = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
  }),
);
assert.equal(
  status.API_URL,
  "http://127.0.0.1:54321",
  "Integration suite only permits the local stack",
);
const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const db = new pg.Pool({
  connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
});
const course = "20000000-0000-0000-0000-000000000001",
  lesson = "40000000-0000-0000-0000-000000000001";

test("real API: concurrent creation and marking, answer isolation and interrupted retry", async () => {
  const email = `integration-${Date.now()}@example.test`;
  const created = await admin.auth.admin.createUser({
    email,
    password: "Integration-test-123!",
    email_confirm: true,
  });
  assert.ifError(created.error);
  const uid = created.data.user!.id;
  const learner = createClient(status.API_URL, status.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    assert.ifError(
      (
        await learner.auth.signInWithPassword({
          email,
          password: "Integration-test-123!",
        })
      ).error,
    );
    assert.ifError((await learner.rpc("enrol", { course })).error);
    const starts = await Promise.all(
      Array.from({ length: 4 }, () => learner.rpc("start_attempt", { lesson })),
    );
    for (const result of starts) assert.ifError(result.error);
    const attempt = starts[0].data;
    assert.ok(
      starts.every((s) => s.data.id === attempt.id),
      "Concurrent starts resume one attempt",
    );
    assert.ok(!JSON.stringify(attempt).includes("correct_option"));
    const denied = await learner
      .schema("learning_private")
      .from("answer_options")
      .select("*");
    assert.ok(denied.error, "Private schema cannot be read through Data API");
    const result = await db.query(
      "select id,correct_option from learning_private.attempt_questions where attempt_id=$1",
      [attempt.id],
    );
    const answers = Object.fromEntries(
      result.rows.map((r) => [r.id, r.correct_option]),
    );
    const abort = new AbortController();
    const interrupted = learner
      .rpc("submit_attempt", { attempt: attempt.id, answers })
      .abortSignal(abort.signal);
    const pending = Promise.resolve(interrupted);
    abort.abort();
    await pending;
    const submissions = await Promise.all(
      Array.from({ length: 5 }, () =>
        learner.rpc("submit_attempt", { attempt: attempt.id, answers }),
      ),
    );
    for (const submission of submissions) {
      assert.ifError(submission.error);
      assert.equal(submission.data.score, 10);
      assert.equal(submission.data.passed, true);
    }
    assert.ok(
      submissions.every(
        (s) => JSON.stringify(s.data) === JSON.stringify(submissions[0].data),
      ),
      "All retries return identical persisted feedback",
    );
    const marked = await db.query(
      "select count(*)::integer n from learning_private.submitted_answers where attempt_question_id in (select id from learning_private.attempt_questions where attempt_id=$1)",
      [attempt.id],
    );
    assert.equal(marked.rows[0].n, 10, "No duplicate answer records");
    const forged = await learner
      .from("lesson_completions")
      .insert({ user_id: uid, lesson_id: lesson, revision: 1 });
    assert.ok(forged.error, "Browser cannot forge completion after a pass");
    const leaked = await learner
      .from("lessons")
      .select("*")
      .eq("id", "40000000-0000-0000-0000-000000000002");
    assert.deepEqual(
      leaked.data,
      [],
      "Passing alone does not unlock prerequisite",
    );
  } finally {
    await admin.auth.admin.deleteUser(uid);
    await db.end();
  }
});

test("real API: reset racing submission has no deadlock and revokes completion", async () => {
  const created = await admin.auth.admin.createUser({
    email: `reset-${Date.now()}@example.test`,
    password: "Integration-test-123!",
    email_confirm: true,
  });
  assert.ifError(created.error);
  const uid = created.data.user!.id;
  const learner = createClient(status.API_URL, status.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const manager = createClient(status.API_URL, status.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const sql = new pg.Client({
    connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  });
  await sql.connect();
  try {
    assert.ifError(
      (
        await learner.auth.signInWithPassword({
          email: created.data.user!.email!,
          password: "Integration-test-123!",
        })
      ).error,
    );
    assert.ifError(
      (
        await manager.auth.signInWithPassword({
          email: "admin@example.test",
          password: "Local-demo-123!",
        })
      ).error,
    );
    assert.ifError((await learner.rpc("enrol", { course })).error);
    for (const item of [
      "50000000-0000-0000-0000-000000000001",
      "50000000-0000-0000-0000-000000000002",
    ])
      assert.ifError(
        (await learner.rpc("confirm_checklist", { item, confirmed: true }))
          .error,
      );
    const started = await learner.rpc("start_attempt", { lesson });
    assert.ifError(started.error);
    const rows = await sql.query(
      "select id,correct_option from learning_private.attempt_questions where attempt_id=$1",
      [started.data.id],
    );
    const answers = Object.fromEntries(
      rows.rows.map((r) => [r.id, r.correct_option]),
    );
    const [marked, reset] = await Promise.all([
      learner
        .rpc("submit_attempt", { attempt: started.data.id, answers })
        .abortSignal(AbortSignal.timeout(5000)),
      manager
        .rpc("admin_reset_progress", {
          learner: uid,
          lesson,
          reason: "Concurrent reset integration test",
          confirmed: true,
        })
        .abortSignal(AbortSignal.timeout(5000)),
    ]);
    assert.ifError(reset.error);
    if (marked.error) assert.equal(marked.error.message, "Attempt is not open");
    const final = await sql.query(
      "select state,invalidated_at from learning_private.attempts where id=$1",
      [started.data.id],
    );
    assert.ok(["submitted", "cancelled"].includes(final.rows[0].state));
    assert.ok(final.rows[0].invalidated_at);
    assert.equal(
      (
        await sql.query(
          "select count(*)::integer n from public.lesson_completions where user_id=$1",
          [uid],
        )
      ).rows[0].n,
      0,
    );
    const resumed = await learner.rpc("start_attempt", { lesson });
    assert.ifError(resumed.error);
    assert.notEqual(resumed.data.id, started.data.id);
  } finally {
    await admin.auth.admin.deleteUser(uid);
    await sql.end();
  }
});

test("real API rejects expired JWT and ignores self-assigned metadata roles", async () => {
  const { createHmac } = await import("node:crypto");
  const created = await admin.auth.admin.createUser({
    email: `roles-${Date.now()}@example.test`,
    password: "Integration-test-123!",
    email_confirm: true,
  });
  assert.ifError(created.error);
  const uid = created.data.user!.id;
  const learner = createClient(status.API_URL, status.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  try {
    assert.ifError(
      (
        await learner.auth.signInWithPassword({
          email: created.data.user!.email!,
          password: "Integration-test-123!",
        })
      ).error,
    );
    assert.ifError(
      (await learner.auth.updateUser({ data: { admin: true, role: "admin" } }))
        .error,
    );
    assert.equal(
      (await learner.rpc("is_learning_admin")).data,
      false,
      "User metadata does not grant admin membership",
    );
    assert.equal((await learner.rpc("admin_state")).error?.code, "42501");
    const header = Buffer.from(
      JSON.stringify({ alg: "HS256", typ: "JWT" }),
    ).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        sub: uid,
        role: "authenticated",
        aud: "authenticated",
        iat: Math.floor(Date.now() / 1000) - 7200,
        exp: Math.floor(Date.now() / 1000) - 3600,
      }),
    ).toString("base64url");
    const unsigned = `${header}.${payload}`;
    const token = `${unsigned}.${createHmac("sha256", status.JWT_SECRET).update(unsigned).digest("base64url")}`;
    const response = await fetch(
      `${status.API_URL}/rest/v1/rpc/learner_dashboard`,
      {
        method: "POST",
        headers: {
          apikey: status.ANON_KEY,
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: "{}",
      },
    );
    assert.equal(
      response.status,
      401,
      "Real expired JWT is denied by the backend",
    );
    assert.ok(
      !JSON.stringify(await response.json()).includes("latest_attempts"),
    );
    const tampered = await learner.rpc("submit_attempt", {
      attempt: "00000000-0000-0000-0000-000000000000",
      answers: {},
      score: 100,
    });
    assert.ok(tampered.error, "There is no score-taking submission endpoint");
  } finally {
    await admin.auth.admin.deleteUser(uid);
  }
});

test("real API serialises the per-learner rate boundary across different lessons", async () => {
  const created = await admin.auth.admin.createUser({
    email: `rate-${Date.now()}@example.test`,
    password: "Integration-test-123!",
    email_confirm: true,
  });
  assert.ifError(created.error);
  const uid = created.data.user!.id;
  const learner = createClient(status.API_URL, status.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const sql = new pg.Client({
    connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  });
  await sql.connect();
  let moduleId = "";
  try {
    assert.ifError(
      (
        await learner.auth.signInWithPassword({
          email: created.data.user!.email!,
          password: "Integration-test-123!",
        })
      ).error,
    );
    assert.ifError((await learner.rpc("enrol", { course })).error);
    moduleId = (
      await sql.query(
        "insert into public.modules(course_id,title) values($1,'Local concurrency fixture') returning id",
        [course],
      )
    ).rows[0].id;
    const lessons: string[] = [];
    for (let i = 0; i < 12; i++) {
      const id = (
        await sql.query(
          "insert into public.lessons(module_id,course_id,title,body,objectives,status) values($1,$2,$3,'Local test','Rate-limit test','published') returning id",
          [moduleId, course, `Concurrent local lesson ${i}`],
        )
      ).rows[0].id;
      lessons.push(id);
      await sql.query(
        "insert into learning_private.quiz_configs(lesson_id,bank_id,question_count,required_correct) values($1,'60000000-0000-0000-0000-000000000001',1,1)",
        [id],
      );
    }
    const results = await Promise.all(
      lessons.map((lesson) =>
        learner
          .rpc("start_attempt", { lesson })
          .abortSignal(AbortSignal.timeout(10000)),
      ),
    );
    assert.equal(
      results.filter((r) => !r.error).length,
      10,
      "Exactly ten concurrent new attempts permitted across lessons",
    );
    assert.equal(
      results.filter(
        (r) =>
          r.error?.message ===
          "Please wait a minute before starting another attempt",
      ).length,
      2,
    );
    assert.equal(
      (
        await sql.query(
          "select count(*)::integer n from learning_private.attempts where user_id=$1",
          [uid],
        )
      ).rows[0].n,
      10,
    );
    const existing = results.find((r) => !r.error)!.data;
    assert.equal(
      (await learner.rpc("start_attempt", { lesson: existing.lesson_id })).data
        .id,
      existing.id,
      "Resuming does not consume a new-attempt quota",
    );
  } finally {
    await admin.auth.admin.deleteUser(uid);
    if (moduleId)
      await sql.query("delete from public.modules where id=$1", [moduleId]);
    await sql.end();
  }
});
