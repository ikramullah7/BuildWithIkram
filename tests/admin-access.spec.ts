import { test, expect } from "@playwright/test";
import { signIn } from "./helpers/local";
const timeoutMessage =
  "The administrator access check took too long. Try again, or open your account to check your sign-in.";

test("stalled admin access times out, cancels the read and recovers on retry", async ({
  page,
}) => {
  test.setTimeout(45000);
  await signIn(page, "admin@example.test");
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let aborted = 0;
  page.on("requestfailed", (request) => {
    if (request.url().includes("/rpc/admin_state")) aborted++;
  });
  await page.route("**/rest/v1/rpc/admin_state", async (route) => {
    const response = await route.fetch();
    await held;
    await route.fulfill({ response }).catch(() => {});
  });
  try {
    await page.goto("/admin/");
    await expect(
      page.getByText("Checking administrator access…", { exact: true }),
    ).toBeVisible();
    await expect(page.locator("main").getByRole("alert")).toHaveText(
      timeoutMessage,
      { timeout: 15000 },
    );
    await expect(
      page.getByText("Checking administrator access…", { exact: true }),
    ).toHaveCount(0);
    await expect.poll(() => aborted).toBeGreaterThan(0);
    await page.unroute("**/rest/v1/rpc/admin_state");
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Courses", exact: true }),
    ).toBeVisible();
    release();
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  } finally {
    release();
  }
});

test("signed-out visitors sign in directly on admin without error or retry screens", async ({
  page,
}) => {
  let adminReads = 0;
  page.on("request", (r) => {
    if (r.url().includes("/rpc/admin_state")) adminReads++;
  });
  await page.goto("/admin/");
  await expect(
    page.getByRole("heading", {
      name: "Sign in to administration",
      exact: true,
    }),
  ).toBeVisible();
  await expect(page.locator("main .eyebrow")).toHaveCount(0);
  await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Try again", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
  expect(adminReads).toBe(0);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Courses", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/$/);
});

test("sign-out cancels pending admin access and a late read cannot restore private content", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let received = false;
  await page.route("**/rest/v1/rpc/admin_state", async (route) => {
    const response = await route.fetch();
    received = true;
    await held;
    await route.fulfill({ response }).catch(() => {});
  });
  const other = await page.context().newPage();
  try {
    await page.goto("/admin/");
    await expect.poll(() => received).toBe(true);
    await other.goto("/account/");
    await other.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: "Sign in to administration",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    release();
    await expect(
      page.getByRole("heading", { name: "Courses", exact: true }),
    ).toHaveCount(0);
  } finally {
    release();
    await other.close();
  }
});

test("incorrect administrator credentials stay in the form and can be corrected", async ({
  page,
}) => {
  await page.goto("/admin/");
  await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Incorrect-local-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    "The email or password is incorrect.",
  );
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(
    "admin@example.test",
  );
  await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Courses", exact: true }),
  ).toBeVisible();
});

test("non-administrators can switch accounts and the intended course URL is preserved", async ({
  page,
}) => {
  const url =
    "/admin/?view=course&course=20000000-0000-0000-0000-000000000001&tab=curriculum";
  await page.goto(url);
  await page
    .getByLabel("Email", { exact: true })
    .fill("learner-a@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Administrator access required",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Try again", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Use another account", exact: true })
    .click();
  await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Curriculum", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(new RegExp("view=course.*tab=curriculum"));
});

test("administrator password recovery is available without leaving the sign-in page", async ({
  page,
}) => {
  let recovery = false;
  await page.route("**/auth/v1/recover*", async (route) => {
    recovery = true;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });
  await page.goto("/admin/");
  await page
    .getByRole("button", { name: "Forgot password?", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Reset your password", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
  await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
  await page
    .getByRole("button", { name: "Send recovery email", exact: true })
    .click();
  await expect(page.locator("main").getByRole("status")).toHaveText(
    "If an account exists for this email, you’ll receive password recovery instructions.",
  );
  expect(recovery).toBe(true);
  await page
    .getByRole("button", { name: "Back to sign in", exact: true })
    .click();
  await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
});

test("slow sign-in stays locked until reload and a late response cannot replace another account", async ({
  page,
}) => {
  test.setTimeout(45000);
  let release = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const pattern = "**/auth/v1/token?grant_type=password";
  let passwordRequests = 0;
  await page.route(pattern, async (route) => {
    if (++passwordRequests > 1) {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    await held;
    await route.fulfill({ response }).catch(() => {});
  });
  try {
    await page.goto("/admin/");
    await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.locator("main").getByRole("alert")).toHaveText(
      "This is taking longer than expected. You can wait, or reload this page before trying again.",
      { timeout: 18000 },
    );
    await expect(page.getByLabel("Email", { exact: true })).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Signing in…", exact: true }),
    ).toBeDisabled();
    await page
      .getByRole("button", { name: "Reload sign-in", exact: true })
      .click();
    await expect(
      page.getByRole("heading", {
        name: "Sign in to administration",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByLabel("Email", { exact: true })
      .fill("learner-a@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: "Administrator access required",
        exact: true,
      }),
    ).toBeVisible();
    release();
    await page.goto("/account/");
    await expect(
      page.getByText("Signed in as learner-a@example.test.", { exact: true }),
    ).toBeVisible();
  } finally {
    release();
    await page.unroute(pattern).catch(() => {});
  }
});

test("administrator sign-in and recovery fit and remain accessible at four widths", async ({
  page,
}) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/admin/");
    await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
    await expect(page.locator("main .eyebrow")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page
      .getByRole("button", { name: "Forgot password?", exact: true })
      .click();
    await expect(page.locator("main .eyebrow")).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});
