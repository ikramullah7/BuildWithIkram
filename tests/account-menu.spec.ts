import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers/local";

test("Account is always visible and signed-out options are accessible at four widths", async ({
  page,
}) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: "Account", exact: true });
  const options = page.getByRole("navigation", { name: "Account options" });
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(button).toBeVisible();
    await button.focus();
    await button.press("Enter");
    await expect(page.locator(".account-session")).toHaveText(
      "You are signed out.",
    );
    await expect(
      options.getByRole("link", { name: "Sign in", exact: true }),
    ).toHaveAttribute("href", "/account/");
    await expect(
      options.getByRole("button", { name: "Sign out", exact: true }),
    ).toHaveCount(0);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await button.press("Escape");
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute("aria-expanded", "false");
  }
  await button.click();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  await options.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
});

test("signed-in Account shows identity, dashboard and direct sign-out across tabs", async ({
  page,
}) => {
  await signIn(page, "learner-a@example.test");
  const other = await page.context().newPage();
  try {
    await page.goto("/");
    await other.goto("/");
    await other.getByRole("button", { name: "Account", exact: true }).click();
    await expect(other.locator(".account-session")).toContainText(
      "learner-a@example.test",
    );
    await page.getByRole("button", { name: "Account", exact: true }).click();
    const options = page.getByRole("navigation", { name: "Account options" });
    await expect(
      options.getByRole("link", { name: "Account settings", exact: true }),
    ).toHaveAttribute("href", "/account/");
    await options
      .getByRole("link", { name: "Your dashboard", exact: true })
      .click();
    await expect(page).toHaveURL(/\/dashboard\/$/);
    await expect(
      page.getByRole("button", { name: "Account", exact: true }),
    ).toHaveAttribute("aria-expanded", "false");
    await page.getByRole("button", { name: "Account", exact: true }).click();
    await options
      .getByRole("button", { name: "Sign out", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await expect(other.locator(".account-session")).toHaveText(
      "You are signed out.",
    );
    await expect(
      other
        .getByRole("navigation", { name: "Account options" })
        .getByRole("button", { name: "Sign out", exact: true }),
    ).toHaveCount(0);
    await page.reload();
    await page.getByRole("button", { name: "Account", exact: true }).click();
    await expect(page.locator(".account-session")).toHaveText(
      "You are signed out.",
    );
  } finally {
    await other.close();
  }
});

test("header sign-out protects unsaved changes", async ({ page }) => {
  await signIn(page, "admin@example.test");
  await page.goto("/admin/?view=new-course");
  await page
    .getByLabel("Course title", { exact: true })
    .fill("Unsaved account-menu fixture");
  await page.getByRole("button", { name: "Account", exact: true }).click();
  const signOut = page
    .getByRole("navigation", { name: "Account options" })
    .getByRole("button", { name: "Sign out", exact: true });
  page.once("dialog", (d) => d.dismiss());
  await signOut.click();
  await expect(page.getByLabel("Course title", { exact: true })).toHaveValue(
    "Unsaved account-menu fixture",
  );
  await expect(page.locator(".account-session")).toContainText(
    "admin@example.test",
  );
  page.once("dialog", (d) => d.accept());
  await signOut.click();
  await expect(
    page.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
});

test("header sign-out clears the local account even when revocation fails", async ({
  page,
}) => {
  await signIn(page, "learner-a@example.test");
  await page.goto("/");
  await page.route("**/auth/v1/logout*", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ message: "Synthetic revocation failure" }),
    }),
  );
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Account options" })
    .getByRole("button", { name: "Sign out", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(page.locator(".account-session")).toHaveText(
    "You are signed out.",
  );
  await expect(page.locator(".account-panel [role=alert]")).toHaveCount(0);
});
