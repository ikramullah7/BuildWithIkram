import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers/local";

test("admin navigation keeps Courses and Activity with an accessible account disclosure", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  await page.goto("/admin/");
  await expect(
    page
      .getByRole("navigation", { name: "Administration sections" })
      .getByRole("link"),
  ).toHaveText(["Courses", "Activity"]);
  await expect(
    page
      .locator("aside")
      .getByRole("link", { name: "Learner dashboard", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator("main .eyebrow")).toHaveCount(0);
  const summary = page.locator(".admin-account-menu > summary");
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect(
      page.getByRole("link", { name: "Account settings", exact: true }),
    ).not.toBeVisible();
    await summary.focus();
    await summary.press("Enter");
    await expect(
      page.getByRole("navigation", { name: "Administrator account" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Account settings", exact: true }),
    ).toHaveAttribute("href", "/account/");
    await expect(
      page.getByRole("button", { name: "Sign out", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await summary.press("Escape");
    await expect(summary).toBeFocused();
    await expect(
      page.getByRole("button", { name: "Sign out", exact: true }),
    ).not.toBeVisible();
  }
});

test("signing out from admin protects unsaved work and returns directly to admin sign-in", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  await page.goto("/admin/?view=new-course");
  await page
    .getByLabel("Course title", { exact: true })
    .fill("Unsaved navigation check");
  await page.locator(".admin-account-menu > summary").click();
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(page.getByLabel("Course title", { exact: true })).toHaveValue(
    "Unsaved navigation check",
  );
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Sign in to administration",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Administration sections" }),
  ).toHaveCount(0);
  await expect(page).toHaveURL(/\/admin\/\?view=new-course$/);
});

test("local sign-out clears admin access even when server revocation fails", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  await page.goto("/admin/");
  await page.locator(".admin-account-menu > summary").click();
  let revocations = 0;
  await page.route("**/auth/v1/logout*", (route) => {
    revocations += 1;
    return route.fulfill({
      status: 400,
      contentType: "application/json",
      body: JSON.stringify({
        error: "synthetic_failure",
        message: "Synthetic local revocation failure",
      }),
    });
  });
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Sign in to administration",
      exact: true,
    }),
  ).toBeVisible();
  await expect.poll(() => revocations).toBe(1);
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "Sign in to administration",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Administration sections" }),
  ).toHaveCount(0);
});
