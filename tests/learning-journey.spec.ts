import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { operator, signIn, answerQuiz } from "./helpers/local";

test("enrol, practise, fail, resume, retry, pass and unlock across devices", async ({
  page,
  browser,
}) => {
  const email = `journey-${Date.now()}@example.test`;
  const created = await operator.auth.admin.createUser({
    email,
    password: "Local-demo-123!",
    email_confirm: true,
  });
  expect(created.error).toBeNull();
  const uid = created.data.user!.id;
  try {
    await signIn(page, email);
    await page.goto("/learn/");
    await page
      .getByRole("link", {
        name: "Linux foundations: local demonstration",
        exact: true,
      })
      .click();
    await page.getByRole("button", { name: "Enrol in this course" }).click();
    await expect(
      page.getByRole("link", {
        name: "Installing Linux on Windows",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Locked. Complete: Installing Linux on Windows."),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Installing Linux on Windows", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Verify", exact: true }),
    ).toBeVisible();
    await page.getByLabel("I installed a Linux distribution").check();
    await expect(
      page.getByLabel("I installed a Linux distribution"),
    ).toBeEnabled();
    await page.getByLabel("I checked the distribution").check();
    await expect(
      page.getByRole("button", { name: "Start a quiz" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "Start a quiz" }).click();
    await expect(
      page.getByRole("heading", {
        name: "Check your understanding",
        exact: true,
        level: 2,
      }),
    ).toBeVisible();
    await expect(
      new AxeBuilder({ page }).analyze().then((r) => r.violations),
    ).resolves.toEqual([]);
    const attemptUrl = page.url();
    const first = page.locator("input[type=radio]").first();
    await first.check();
    await page.reload();
    await expect(page.locator("input[type=radio]").first()).toBeChecked();
    await answerQuiz(page, false);
    await expect(
      page.getByRole("heading", { name: "Try again when you are ready" }),
    ).toBeVisible();
    await expect(
      page.getByText("Your score: 0/10.", { exact: false }),
    ).toBeVisible();
    await expect(
      page.getByText("Correct answer:", { exact: false }),
    ).toHaveCount(10);
    await expect(
      new AxeBuilder({ page }).analyze().then((r) => r.violations),
    ).resolves.toEqual([]);
    await page.getByRole("button", { name: "Try a new quiz" }).click();
    await expect(page).not.toHaveURL(attemptUrl);
    await answerQuiz(page, true);
    await expect(
      page.getByRole("heading", { name: "Quiz passed" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Back to lesson" }).click();
    await expect(
      page.getByText("Lesson completed.", { exact: false }),
    ).toBeVisible();
    await expect(
      new AxeBuilder({ page }).analyze().then((r) => r.violations),
    ).resolves.toEqual([]);
    const context = await browser.newContext();
    const other = await context.newPage();
    await signIn(other, email);
    await other.goto("/learn/course/?id=20000000-0000-0000-0000-000000000001");
    await expect(
      other.getByText("1 of 3 required lessons complete (33%)."),
    ).toBeVisible();
    await expect(
      other.getByRole("link", {
        name: "Find your way around Linux",
        exact: true,
      }),
    ).toBeVisible();
    await context.close();
  } finally {
    await operator.auth.admin.deleteUser(uid);
  }
});
