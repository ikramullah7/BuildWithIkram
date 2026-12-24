import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { portalFixture } from "../helpers/portal";
import { operator } from "../helpers/local";
const local = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
  }),
);
assert.equal(local.API_URL, "http://127.0.0.1:54321");
test("real API: concurrent attempts, exact marking, owned reveal, publication and deletion history", async () => {
  const fixture = await portalFixture();
  const users: string[] = [];
  try {
    async function learner() {
      const email = `portal-${randomUUID()}@example.test`;
      const created = await operator.auth.admin.createUser({
        email,
        password: "Local-demo-123!",
        email_confirm: true,
      });
      assert.equal(created.error, null);
      users.push(created.data.user!.id);
      const client = createClient(local.API_URL, local.ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const signed = await client.auth.signInWithPassword({
        email,
        password: "Local-demo-123!",
      });
      assert.equal(signed.error, null);
      return client;
    }
    const client = await learner(),
      other = await learner();
    const starts = await Promise.all(
      Array.from({ length: 6 }, () =>
        client.rpc("portal_start_quiz", {
          target: fixture.title,
          retry: false,
        }),
      ),
    );
    for (const r of starts) assert.equal(r.error, null);
    assert.equal(new Set(starts.map((r) => r.data.id)).size, 1);
    const attempt = starts[0].data;
    assert.equal(attempt.questions.length, 5);
    assert.ok(!JSON.stringify(attempt).includes("correct_option_ids"));
    const wrongOwner = await other.rpc("portal_attempt", {
      attempt: attempt.id,
    });
    assert.ok(wrongOwner.error);
    const rows = (
      await fixture.db.query(
        "select id,correct_option_ids from learning_private.portal_questions where attempt_id=$1",
        [attempt.id],
      )
    ).rows;
    const selected = Object.fromEntries(
      rows.map((r) => [r.id, r.correct_option_ids]),
    );
    const submissions = await Promise.all([
      client.rpc("portal_submit_quiz", { attempt: attempt.id, selected }),
      client.rpc("portal_submit_quiz", { attempt: attempt.id, selected: {} }),
    ]);
    // The complete request must win or the incomplete request must be rejected without writing.
    const complete = submissions[0];
    assert.equal(complete.error, null);
    assert.equal(complete.data.score, 100);
    assert.equal(complete.data.passed, true);
    if (!submissions[1].error) assert.equal(submissions[1].data.score, 100);
    const retryStarts = await Promise.all(
      Array.from({ length: 4 }, () =>
        client.rpc("portal_start_quiz", { target: fixture.title, retry: true }),
      ),
    );
    for (const r of retryStarts) assert.equal(r.error, null);
    assert.equal(new Set(retryStarts.map((r) => r.data.id)).size, 1);
    assert.notEqual(retryStarts[0].data.id, attempt.id);
    const assignment = await client.rpc("portal_start_practice", {
      target: fixture.title,
    });
    assert.equal(assignment.error, null);
    assert.ok([3, 4].includes(assignment.data.challenges.length));
    for (const c of assignment.data.challenges)
      assert.equal("solution" in c, false);
    const challenge = assignment.data.challenges[0].id;
    assert.ok(
      (await client.rpc("portal_reveal_solution", { challenge })).error,
    );
    assert.ok(
      (
        await other.rpc("portal_complete_challenge", {
          challenge,
          completed: true,
        })
      ).error,
    );
    assert.equal(
      (
        await client.rpc("portal_complete_challenge", {
          challenge,
          completed: true,
        })
      ).error,
      null,
    );
    const revealed = await client.rpc("portal_reveal_solution", { challenge });
    assert.equal(revealed.error, null);
    assert.match(revealed.data, /Solution/);
    await fixture.db.query("begin");
    await fixture.db.query(
      "select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true)",
    );
    await fixture.db.query("select public.admin_portal_publish($1,false)", [
      fixture.course,
    ]);
    await fixture.db.query("commit");
    assert.ok(
      (await client.rpc("portal_attempt", { attempt: attempt.id })).error,
    );
    assert.ok(
      (await client.rpc("portal_reveal_solution", { challenge })).error,
    );
    const hidden = await client.rpc("portal_dashboard");
    assert.equal(hidden.error, null);
    assert.equal(hidden.data.courses.length, 0);
    assert.equal(
      hidden.data.latest_attempts.find(
        (a: { id: string }) => a.id === attempt.id,
      ).score,
      100,
    );
    await fixture.db.query(
      "select learning_private.remove_course_content($1)",
      [fixture.course],
    );
    const history = await client.rpc("portal_dashboard");
    assert.equal(history.error, null);
    assert.equal(
      history.data.latest_attempts.find(
        (a: { id: string }) => a.id === attempt.id,
      ).available,
      false,
    );
    assert.equal(
      history.data.latest_attempts.find(
        (a: { id: string }) => a.id === attempt.id,
      ).score,
      100,
    );
  } finally {
    for (const id of users) await operator.auth.admin.deleteUser(id);
    await fixture.cleanup();
  }
});
