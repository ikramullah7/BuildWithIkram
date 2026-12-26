import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers/local";

test("dashboard reports required denominator, milestones, outcomes and next lesson", async ({
  page,
}) => {
  await signIn(page, "history@example.test");
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(
    page
      .getByRole("navigation", { name: "Account options" })
      .getByRole("link", { name: "Your dashboard", exact: true }),
  ).toBeVisible();
  await page.goto("/dashboard/");
  await expect(
    page.getByText("1 of 3 required lessons complete (33%)."),
  ).toBeVisible();
  await expect(
    page.getByText("Prepare your environment: 1/2 required lessons"),
  ).toBeVisible();
  await expect(
    page.getByText("Explore the command line: 0/1 required lessons"),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: "Continue learning: Find your way around Linux",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Not passed: 0/10 (needed 8)" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Passed: 10/10 (needed 8)" }),
  ).toBeVisible();
  await expect(
    new AxeBuilder({ page }).analyze().then((r) => r.violations),
  ).resolves.toEqual([]);
});
test("homepage leads to Learn and keeps services discoverable", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Build practical skills,",
  );
  await page
    .locator(".hero-actions")
    .getByRole("link", { name: "Explore learning" })
    .click();
  await expect(page).toHaveURL(/\/learn\/$/);
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("link").allTextContents()).resolves.toEqual([
    "Learn",
    "Challenges",
    "Projects",
    "Business",
    "About",
  ]);
});
