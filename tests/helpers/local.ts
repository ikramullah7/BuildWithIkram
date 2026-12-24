import { execFileSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";
import pg from "pg";
const status = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
  }),
);
if (status.API_URL !== "http://127.0.0.1:54321")
  throw new Error("Browser integration tests require local Supabase");
export const operator = createClient(status.API_URL, status.SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
export const database = () =>
  new pg.Client({
    connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  });
export async function signIn(
  page: Page,
  email: string,
  password = "Local-demo-123!",
) {
  await page.goto("/account/");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText(`Signed in as ${email}.`)).toBeVisible();
}
export async function answerQuiz(page: Page, correct: boolean) {
  const id = new URL(page.url()).searchParams.get("id");
  const db = database();
  await db.connect();
  try {
    const result = await db.query(
      "select id,correct_option,options from learning_private.attempt_questions where attempt_id=$1 order by position",
      [id],
    );
    expect(result.rows.length).toBeGreaterThan(0);
    for (const q of result.rows) {
      const chosen = correct
        ? q.correct_option
        : q.options.find((o: { id: string }) => o.id !== q.correct_option).id;
      await page.locator(`input[name="${q.id}"][value="${chosen}"]`).check();
    }
  } finally {
    await db.end();
  }
  await page.getByRole("button", { name: "Submit quiz", exact: true }).click();
}
