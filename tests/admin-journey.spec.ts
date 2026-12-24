import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, operator, database, answerQuiz } from "./helpers/local";

test("admin publishes a course, lesson and bank without rebuilding; old results survive edits", async ({
  page,
  browser,
}) => {
  test.setTimeout(60000);
  const title = `Local admin course ${Date.now()}`;
  const email = `admin-learner-${Date.now()}@example.test`;
  const learner = await operator.auth.admin.createUser({
    email,
    password: "Local-demo-123!",
    email_confirm: true,
  });
  expect(learner.error).toBeNull();
  const db = database();
  await db.connect();
  let courseId = "";
  const context = await browser.newContext();
  const other = await context.newPage();
  try {
    await signIn(page, "admin@example.test");
    await page.goto("/admin/");
    await page
      .getByRole("link", { name: "Create course", exact: true })
      .click();
    await page.getByLabel("Course title", { exact: true }).fill(title);
    await page
      .getByLabel("Course description", { exact: true })
      .fill("Synthetic course created by the local browser test.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Titles", exact: true }),
    ).toBeVisible();
    courseId = (
      await db.query("select id from public.courses where title=$1", [title])
    ).rows[0].id;
    await db.query("update public.courses set demonstration=true where id=$1", [
      courseId,
    ]);
    await page.goto(`/admin/?view=course&course=${courseId}&tab=curriculum`);
    await page.getByRole("link", { name: "Add module", exact: true }).click();
    await page
      .getByLabel("Module title", { exact: true })
      .fill("Local test module");
    await page
      .getByRole("button", { name: "Save module", exact: true })
      .click();
    await page
      .getByRole("link", {
        name: "Add lesson to Local test module",
        exact: true,
      })
      .click();
    await page
      .getByLabel("Lesson title", { exact: true })
      .fill("Local test lesson");
    await page
      .getByLabel("Learning objectives", { exact: true })
      .fill("Understand the local test question.");
    await page
      .getByLabel("Lesson instructions (Markdown)", { exact: true })
      .fill("## Local instructions\nPractise with synthetic data.");
    await page
      .getByRole("button", { name: "Save and continue", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Add practical item", exact: true })
      .click();
    await page
      .getByLabel("Practical item 1", { exact: true })
      .fill("I completed the local test practice.");
    await page
      .getByRole("button", { name: "Save and continue", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Check understanding", exact: true }),
    ).toBeVisible();
    const lessonId = (
      await db.query("select id from public.lessons where course_id=$1", [
        courseId,
      ])
    ).rows[0].id;
    await page.goto(`/admin/?view=questions&course=${courseId}`);
    await page
      .getByRole("link", { name: "Create question bank", exact: true })
      .click();
    await page
      .getByRole("combobox", { name: "Course for this bank", exact: true })
      .selectOption(courseId);
    await page
      .getByLabel("Bank title", { exact: true })
      .fill("Local test bank");
    await page.getByRole("button", { name: "Save bank", exact: true }).click();
    await page.getByRole("link", { name: "Add question", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Question prompt", exact: true })
      .fill("Which local command prints the directory?");
    await page.getByLabel("Topic tag", { exact: true }).fill("navigation");
    for (const [i, label] of ["pwd", "rm", "shutdown", "reboot"].entries())
      await page
        .getByLabel(`Answer option ${i + 1}`, { exact: true })
        .fill(label);
    await page
      .getByRole("radio", { name: "Correct answer 1", exact: true })
      .check();
    await page
      .getByRole("textbox", { name: "Answer explanation", exact: true })
      .fill("pwd prints the working directory.");
    await page
      .getByRole("button", { name: "Save draft question version", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Publish question version", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Publish question version",
        exact: true,
      }),
    ).toBeDisabled();
    await expect(
      page.getByText("Question version published.", { exact: true }),
    ).toBeVisible();
    const questionUrl = page.url();
    await expect(
      new AxeBuilder({ page }).analyze().then((r) => r.violations),
    ).resolves.toEqual([]);
    await page.goto(
      `/admin/?view=lesson&course=${courseId}&lesson=${lessonId}&tab=quiz`,
    );
    await page.getByLabel("Questions per attempt", { exact: true }).fill("1");
    await page
      .getByLabel("Correct answers needed to pass", { exact: true })
      .fill("1");
    await page
      .getByRole("button", { name: "Save quiz configuration", exact: true })
      .click();
    await expect(
      page.getByText("Quiz configuration saved.", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("navigation", { name: "Lesson sections" })
      .getByRole("link", { name: "4. Publishing", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Publish lesson", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Unpublish lesson", exact: true }),
    ).toBeVisible();
    await page.goto(`/admin/?view=course&course=${courseId}&tab=publishing`);
    await page
      .getByRole("button", { name: "Publish course", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Unpublish course", exact: true }),
    ).toBeVisible();
    await signIn(other, email);
    await other.goto("/learn/");
    await other.getByRole("link", { name: title, exact: true }).click();
    await other.getByRole("button", { name: "Enrol in this course" }).click();
    await other
      .getByRole("link", { name: "Local test lesson", exact: true })
      .click();
    await other.getByLabel("I completed the local test practice.").check();
    await expect(
      other.getByRole("button", { name: "Start a quiz" }),
    ).toBeEnabled();
    await other.getByRole("button", { name: "Start a quiz" }).click();
    await expect(
      other.getByText("1. Which local command prints the directory?"),
    ).toBeVisible();
    await answerQuiz(other, true);
    await expect(
      other.getByRole("heading", { name: "Quiz passed" }),
    ).toBeVisible();
    await page.goto(questionUrl);
    await page
      .getByRole("textbox", { name: "Question prompt", exact: true })
      .fill("Updated prompt for future attempts");
    await page
      .getByRole("textbox", { name: "Answer explanation", exact: true })
      .fill("Updated explanation for future attempts.");
    await page
      .getByRole("button", { name: "Save draft question version", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Publish question version", exact: true })
      .click();
    await other.reload();
    await expect(
      other.getByText("1. Which local command prints the directory?"),
    ).toBeVisible();
    await expect(
      other.getByText("pwd prints the working directory.", { exact: false }),
    ).toBeVisible();
    await expect(
      other.getByText("Updated explanation for future attempts."),
    ).toHaveCount(0);
    await other.goto("/admin/");
    await expect(
      other.getByRole("alert").filter({
        hasText: "This account does not have administrator access.",
      }),
    ).toHaveText("This account does not have administrator access.");
  } finally {
    await context.close().catch(() => {});
    await operator.auth.admin.deleteUser(learner.data.user!.id);
    if (!courseId)
      courseId = (
        await db.query("select id from public.courses where title=$1", [title])
      ).rows[0]?.id;
    try {
      if (courseId) {
        await db.query(
          "delete from learning_private.quiz_configs where lesson_id in (select id from public.lessons where course_id=$1)",
          [courseId],
        );
        await db.query("delete from public.courses where id=$1", [courseId]);
      }
    } finally {
      await db.end();
    }
  }
});
