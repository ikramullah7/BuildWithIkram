import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("learning account sign-in, deletion request and sign-out", async ({
  page,
}) => {
  await page.goto("/account/");
  await expect(
    page.getByText(
      "Sign in to save your practical steps and quiz results across devices.",
    ),
  ).toHaveCount(0);
  await page
    .getByLabel("Email", { exact: true })
    .fill("learner-b@example.test");
  await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("Signed in as learner-b@example.test."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Request deletion", exact: true }),
  ).toHaveCount(0);
  const deletionLink = page.getByRole("link", {
    name: "Request account deletion",
    exact: true,
  });
  await expect(deletionLink).toHaveAttribute("href", "/account/delete/");
  await deletionLink.click();
  await expect(page).toHaveURL("/account/delete/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Request account deletion",
  );
  await expect(page.locator(".account-site.learner-site")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Request deletion", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("I want to request deletion").check();
  await page
    .getByRole("button", { name: "Request deletion", exact: true })
    .click();
  await expect(
    page.getByText("Your deletion request has been saved."),
  ).toBeVisible();
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await page.getByRole("link", { name: "Back to your account" }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
});

test("account recovery and registration forms have accessible controls", async ({
  page,
}) => {
  await page.goto("/account/");
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "autocomplete",
    "new-password",
  );
  await page
    .getByRole("button", { name: "Forgot password?", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Recover your password" }),
  ).toBeVisible();
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
});

test("sign-in and registration passwords can be shown and hidden without submitting or losing their value", async ({
  page,
}) => {
  let authSubmissions = 0;
  await page.route("**/auth/v1/**", async (route) => {
    if (route.request().method() === "POST") authSubmissions++;
    await route.fulfill({ json: {} });
  });
  await page.goto("/account/");
  const signInPassword = page.getByLabel("Password", { exact: true });
  await signInPassword.fill("Synthetic-password-123!");
  const signInToggle = page.getByRole("button", {
    name: "Show password",
    exact: true,
  });
  await signInToggle.focus();
  await page.keyboard.press("Enter");
  await expect(signInPassword).toHaveAttribute("type", "text");
  await expect(signInPassword).toHaveValue("Synthetic-password-123!");
  await page.keyboard.press("Space");
  await expect(signInPassword).toHaveAttribute("type", "password");
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  const password = page.getByLabel("Password", { exact: true });
  await password.fill("Synthetic-password-123!");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveCSS("padding-right", "56px");
  const toggle = page.getByRole("button", {
    name: "Show password",
    exact: true,
  });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("Synthetic-password-123!");
  await expect(
    page.getByRole("button", { name: "Hide password", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Space");
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveValue("Synthetic-password-123!");
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await toggle.click();
    await expect(password).toHaveAttribute("type", "text");
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: "Hide password", exact: true })
      .click();
  }
  await toggle.click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(password).toHaveAttribute("type", "password");
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await expect(password).toHaveAttribute("type", "password");
  await expect(password).toHaveValue("");
  await expect(toggle).toBeVisible();
  expect(authSubmissions).toBe(0);
});

test("administrator account hides learner deletion requests, including while permissions load", async ({
  page,
}) => {
  const { signIn } = await import("./helpers/local");
  await signIn(page, "admin@example.test");
  let release = () => {};
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/rest/v1/rpc/is_learning_admin", async (route) => {
    const response = await route.fetch();
    await blocked;
    await route.fulfill({ response });
  });
  try {
    await page.goto("/account/");
    await expect(
      page.getByText("Signed in as admin@example.test."),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Request deletion", exact: true }),
    ).toHaveCount(0);
    release();
    await expect(
      page.getByRole("link", { name: "Open administration", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Request account deletion",
        exact: true,
      }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Request deletion", exact: true }),
    ).toHaveCount(0);
  } finally {
    release();
  }
  await page.goto("/account/delete/");
  await expect(
    page.getByText("Administrator accounts cannot request deletion here."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Request deletion", exact: true }),
  ).toHaveCount(0);
});

test("account deletion requires sign-in and stays out of search indexes", async ({
  page,
  request,
}) => {
  await page.goto("/account/delete/");
  await expect(
    page.getByText("Sign in to your account before requesting deletion."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Request deletion", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
    "/account/delete/",
  );
  await page
    .getByRole("main")
    .getByRole("link", { name: "Sign in", exact: true })
    .click();
  await expect(page).toHaveURL("/account/");
});

test("deletion failures retain confirmation and signing out hides the form", async ({
  page,
}) => {
  const { signIn } = await import("./helpers/local");
  await signIn(page, "learner-a@example.test");
  await page.goto("/account/delete/");
  await page.route("**/rest/v1/rpc/request_account_deletion", (route) =>
    route.fulfill({
      status: 503,
      json: { message: "Synthetic service failure" },
    }),
  );
  const confirmation = page.getByLabel("I want to request deletion");
  await confirmation.check();
  await page
    .getByRole("button", { name: "Request deletion", exact: true })
    .click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Synthetic service failure",
  );
  await expect(confirmation).toBeChecked();
  const other = await page.context().newPage();
  try {
    await other.goto("/account/");
    await other.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(
      page.getByText("Sign in to your account before requesting deletion."),
    ).toBeVisible();
    await expect(confirmation).toHaveCount(0);
  } finally {
    await other.close();
  }
});
