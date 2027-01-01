import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers/local";

test("signed-out dashboard offers inline sign-in and opens saved progress", async ({
  page,
}) => {
  await page.goto("/dashboard/");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toHaveText(
    "Learning dashboard",
  );
  await expect(
    main.getByText(
      "Your courses, practical milestones and saved quiz results.",
    ),
  ).toHaveCount(0);
  await expect(
    main.getByText(
      "Sign in to see your progress and pick up where you left off.",
    ),
  ).toBeVisible();
  await expect(main.getByRole("alert")).toHaveCount(0);
  const password = main.getByLabel("Password", { exact: true });
  await password.fill("Synthetic-password-123!");
  await main
    .getByRole("button", { name: "Show password", exact: true })
    .click();
  await expect(password).toHaveAttribute("type", "text");
  await expect(password).toHaveValue("Synthetic-password-123!");
  await main
    .getByRole("button", { name: "Hide password", exact: true })
    .click();
  await expect(password).toHaveAttribute("type", "password");
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(main.getByLabel("Email", { exact: true })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
  await main.getByLabel("Email", { exact: true }).fill("history@example.test");
  await main
    .getByLabel("Password", { exact: true })
    .fill("Incorrect-password!");
  await main.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(main.getByRole("alert")).toBeVisible();
  await expect(main.getByLabel("Email", { exact: true })).toHaveValue(
    "history@example.test",
  );
  await main.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
  await main.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/$/);
  await expect(
    page.getByText("1 of 3 required lessons complete (33%)."),
  ).toBeVisible();
  await expect(main.getByLabel("Password", { exact: true })).toHaveCount(0);
  await expect(main.locator(".page-intro")).toContainText(
    "Your courses, practical milestones and saved quiz results.",
  );
  await expect(main.locator(".page-intro")).not.toContainText("Sign in");
});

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
    .getByRole("link", { name: "Explore courses" })
    .click();
  await expect(page).toHaveURL(/\/learn\/$/);
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByRole("link").allTextContents()).resolves.toEqual([
    "Learn",
    "Dashboard",
    "Challenges",
    "Projects",
    "Business",
    "About",
  ]);
});
