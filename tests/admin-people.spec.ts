import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, database, operator } from "./helpers/local";
test("learner detail separates history and confirms dependent resets with an audit reason", async ({
  page,
}) => {
  const db = database();
  await db.connect();
  const created = await operator.auth.admin.createUser({
    email: `reset-ui-${Date.now()}@example.test`,
    password: "Local-demo-123!",
    email_confirm: true,
  });
  expect(created.error).toBeNull();
  const id = created.data.user!.id;
  const reason = `Synthetic UI reset request ${id}`;
  try {
    await db.query(
      "insert into public.enrolments(user_id,course_id) values($1,'20000000-0000-0000-0000-000000000001')",
      [id],
    );
    await db.query(
      "insert into public.lesson_completions(user_id,lesson_id,revision) select $1,id,revision from public.lessons where course_id='20000000-0000-0000-0000-000000000001' and status='published'",
      [id],
    );
    await signIn(page, "admin@example.test");
    await page.goto("/admin/?view=learners");
    await page
      .getByLabel("Search learner account ID", { exact: true })
      .fill(id);
    await page
      .getByRole("link", { name: `Account ${id}`, exact: true })
      .click();
    await expect(
      page.getByText("3 of 3 published required lessons complete.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Reset selected progress",
        exact: true,
      }),
    ).toHaveCount(0);
    await page
      .getByRole("navigation", { name: "Learner sections" })
      .getByRole("link", { name: "Reset progress", exact: true })
      .click();
    await page
      .getByRole("combobox", { name: "Lesson to reset", exact: true })
      .selectOption("40000000-0000-0000-0000-000000000001");
    await expect(
      page.getByRole("heading", { name: "Affected lessons (3)", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Reset selected progress",
        exact: true,
      }),
    ).toBeDisabled();
    await page
      .getByRole("textbox", { name: "Reason for reset", exact: true })
      .fill(reason);
    await page
      .getByRole("checkbox", {
        name: `I confirm resetting these 3 lessons for account ${id}.`,
        exact: true,
      })
      .check();
    await page
      .getByRole("button", { name: "Reset selected progress", exact: true })
      .click();
    await expect(
      page.getByText("Progress reset. Submitted feedback has been retained.", {
        exact: true,
      }),
    ).toBeVisible();
    expect(
      (
        await db.query(
          "select count(*)::integer n from public.lesson_completions where user_id=$1",
          [id],
        )
      ).rows[0].n,
    ).toBe(0);
    await page
      .getByRole("navigation", { name: "Administration sections" })
      .getByRole("link", { name: "Activity", exact: true })
      .click();
    await page.getByLabel("Search activity", { exact: true }).fill(reason);
    await expect(
      page.getByText(`Reason: ${reason}`, { exact: true }),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await page.goto(
      "/admin/?view=learner&learner=10000000-0000-0000-0000-000000000004&tab=history",
    );
    await page
      .getByRole("link", {
        name: "Installing Linux on Windows: Passed 10/10",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("heading", { name: "Attempt feedback", exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "Selected attempt history" })
        .getByText("Correct:", { exact: false }),
    ).not.toHaveCount(0);
  } finally {
    await operator.auth.admin.deleteUser(id);
    await db.end();
  }
});
