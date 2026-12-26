import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
const ref = "abcdefghijklmnopqrst";
const settings = {
  ADMIN_EMAIL: "owner@example.org",
  ADMIN_PASSWORD: "synthetic-password-only",
  SUPABASE_URL: `https://${ref}.supabase.co`,
  SUPABASE_PROJECT_REF: ref,
  SUPABASE_SERVICE_ROLE_KEY: "synthetic-not-a-real-key",
  SUPABASE_DB_URL: `postgresql://postgres:synthetic@db.${ref}.supabase.co/postgres`,
};
function run(overrides: Record<string, string | undefined> = {}) {
  return spawnSync(process.execPath, ["scripts/bootstrap-admin.mjs"], {
    env: { ...process.env, ...settings, ...overrides },
    encoding: "utf8",
  });
}
test("bootstrap validates without connecting or printing credentials", () => {
  const result = run();
  assert.equal(result.status, 0);
  assert.match(result.stdout, /No connection or changes made/);
  assert.ok(!result.stdout.includes(settings.ADMIN_PASSWORD));
  assert.ok(!result.stdout.includes(settings.SUPABASE_SERVICE_ROLE_KEY));
});
test("bootstrap refuses missing credentials, test accounts and mismatched targets", () => {
  for (const overrides of [
    { ADMIN_EMAIL: "" },
    { ADMIN_EMAIL: "admin@example.test" },
    { SUPABASE_URL: "https://another-project.supabase.co" },
    { SUPABASE_DB_URL: "postgresql://postgres:synthetic@localhost/postgres" },
  ]) {
    const result = run(overrides);
    assert.equal(result.status, 1);
    assert.ok(!result.stderr.includes(settings.ADMIN_PASSWORD));
  }
});
