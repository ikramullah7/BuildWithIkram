import { test, expect } from "@playwright/test";
import { signIn, operator, database, answerQuiz } from "./helpers/local";

test("network failure preserves quiz answers and retry submits saved attempt", async ({
  page,
}) => {
  const email = `network-${Date.now()}@example.test`;
  const user = await operator.auth.admin.createUser({
    email,
    password: "Local-demo-123!",
    email_confirm: true,
  });
  expect(user.error).toBeNull();
  const db = database();
  await db.connect();
  try {
    await db.query(
      "insert into public.enrolments(user_id,course_id) values($1,$2)",
      [user.data.user!.id, "20000000-0000-0000-0000-000000000001"],
    );
    await signIn(page, email);
    await page.goto("/learn/lesson/?id=40000000-0000-0000-0000-000000000001");
    await page.getByRole("button", { name: "Start a quiz" }).click();
    await expect(
      page.getByRole("heading", {
        name: "Check your understanding",
        exact: true,
        level: 2,
      }),
    ).toBeVisible();
    await page.route("**/rest/v1/rpc/submit_attempt", (route) =>
      route.abort("failed"),
    );
    await answerQuiz(page, true);
    await expect(
      page.getByRole("alert").filter({ hasText: /fetch|connect|network/i }),
    ).toBeVisible();
    await expect(page.locator("input[type=radio]:checked")).toHaveCount(10);
    await expect(
      page.getByRole("button", { name: "Submit quiz", exact: true }),
    ).toBeEnabled();
    await page.unroute("**/rest/v1/rpc/submit_attempt");
    await page.reload();
    await expect(page.locator("input[type=radio]:checked")).toHaveCount(10);
    // Lose the acknowledgement after the real backend has committed marking.
    await page.route("**/rest/v1/rpc/submit_attempt", async (route) => {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort("failed");
    });
    await page
      .getByRole("button", { name: "Submit quiz", exact: true })
      .click();
    await expect(
      page.getByRole("alert").filter({ hasText: /fetch|connect|network/i }),
    ).toBeVisible();
    expect(
      (
        await db.query(
          "select state from learning_private.attempts where user_id=$1",
          [user.data.user!.id],
        )
      ).rows[0].state,
    ).toBe("submitted");
    await page.unroute("**/rest/v1/rpc/submit_attempt");
    await page
      .getByRole("button", { name: "Submit quiz", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Quiz passed" }),
    ).toBeVisible();
    expect(
      (
        await db.query(
          "select count(*)::integer n from learning_private.attempts where user_id=$1",
          [user.data.user!.id],
        )
      ).rows[0].n,
    ).toBe(1);
  } finally {
    await operator.auth.admin.deleteUser(user.data.user!.id);
    await db.end();
  }
});

test("dashboard handles network and expired-token responses with recovery actions", async ({
  page,
}) => {
  await signIn(page, "history@example.test");
  await page.route("**/rest/v1/rpc/learner_dashboard", (route) =>
    route.abort("failed"),
  );
  await page.goto("/dashboard/");
  await expect(
    page.getByRole("button", { name: "Try again", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Linux foundations: local demonstration",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.unroute("**/rest/v1/rpc/learner_dashboard");
  await page.route("**/rest/v1/rpc/learner_dashboard", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ code: "PGRST301", message: "JWT expired" }),
    }),
  );
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(
    page.getByText("Your session has expired. Sign in again to continue."),
  ).toBeVisible();
  await page.unroute("**/rest/v1/rpc/learner_dashboard");
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(
    page.getByText("1 of 3 required lessons complete (33%)."),
  ).toBeVisible();
});

test("sign-out in another tab clears private dashboard data", async ({
  page,
  context,
}) => {
  await signIn(page, "history@example.test");
  await page.goto("/dashboard/");
  await expect(
    page.getByText("1 of 3 required lessons complete (33%)."),
  ).toBeVisible();
  const account = await context.newPage();
  await account.goto("/account/");
  await account.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByText(
      "Sign in to see your progress and pick up where you left off.",
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Linux foundations: local demonstration",
      exact: true,
    }),
  ).toHaveCount(0);
});

test("delayed account session response cannot restore an account after cross-tab sign-out", async ({
  page,
  context,
}) => {
  await signIn(page, "history@example.test");
  let release = () => {};
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  let received = false;
  await page.route("**/auth/v1/user", async (route) => {
    const response = await route.fetch();
    received = true;
    await blocked;
    await route.fulfill({ response });
  });
  try {
    await page.reload();
    await expect.poll(() => received).toBe(true);
    const other = await context.newPage();
    await other.goto("/account/");
    await other.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    const delivered = page.waitForResponse("**/auth/v1/user");
    release();
    await delivered;
    await expect(
      page.getByText("Signed in as history@example.test."),
    ).toHaveCount(0);
  } finally {
    release();
  }
});
