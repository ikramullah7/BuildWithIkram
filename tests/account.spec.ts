import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("learning account sign-in, deletion request and sign-out", async ({
  page,
}) => {
  await page.goto("/account/");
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
  ).toBeDisabled();
  await page.getByLabel("I want to request deletion").check();
  await page
    .getByRole("button", { name: "Request deletion", exact: true })
    .click();
  await expect(
    page.getByText("Your deletion request has been saved."),
  ).toBeVisible();
  await expect(
    new AxeBuilder({ page }).analyze().then((r) => r.violations),
  ).resolves.toEqual([]);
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
});
