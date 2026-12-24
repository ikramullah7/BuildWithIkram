import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, database } from "./helpers/local";
test("curriculum builds a focused lesson, saves practice and moves modules", async ({
  page,
}) => {
  const db = database();
  await db.connect();
  const course = (
    await db.query(
      "insert into public.courses(title,description) values('Curriculum fixture','Synthetic description') returning id",
    )
  ).rows[0].id;
  try {
    await signIn(page, "admin@example.test");
    await page.goto(`/admin/?view=course&course=${course}&tab=curriculum`);
    for (const title of ["First module", "Second module"]) {
      await page.getByRole("link", { name: "Add module", exact: true }).click();
      await page.getByLabel("Module title", { exact: true }).fill(title);
      await page
        .getByRole("button", { name: "Save module", exact: true })
        .click();
      await expect(
        page.getByRole("region", { name: `Module: ${title}`, exact: true }),
      ).toBeVisible();
    }
    await page
      .getByRole("button", {
        name: "Move up module Second module",
        exact: true,
      })
      .click();
    await expect(
      page.getByText("Curriculum order saved.", { exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "Module: Second module", exact: true })
        .getByRole("button", {
          name: "Move up module Second module",
          exact: true,
        }),
    ).toBeDisabled();
    await page
      .getByRole("link", { name: "Add lesson to First module", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Lesson content", exact: true }),
    ).toBeVisible();
    await page
      .getByLabel("Lesson title", { exact: true })
      .fill("Focused lesson");
    await page
      .getByLabel("Learning objectives", { exact: true })
      .fill("Learn a synthetic task");
    await page
      .getByLabel("Lesson instructions (Markdown)", { exact: true })
      .fill("## Practice\nTry the task.");
    await page
      .getByRole("button", { name: "Save and continue", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Practical activities", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Add practical item", exact: true })
      .click();
    await page
      .getByLabel("Practical item 1", { exact: true })
      .fill("I tried the task.");
    await page
      .getByLabel("Verification, hints and troubleshooting (Markdown)", {
        exact: true,
      })
      .fill("## Check the result\nThe synthetic task should succeed.");
    await page
      .getByRole("button", { name: "Save and continue", exact: true })
      .click();
    await page
      .getByLabel("Quiz required for completion", { exact: true })
      .uncheck();
    await page
      .getByRole("button", { name: "Save and continue", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Publish lesson", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Unpublish lesson", exact: true }),
    ).toBeVisible();
    const lesson = (
      await db.query(
        "select id,practice_body from public.lessons where course_id=$1",
        [course],
      )
    ).rows[0];
    expect(lesson.practice_body).toContain("Check the result");
    await page.goto(
      `/admin/?view=lesson&course=${course}&lesson=${lesson.id}&tab=content`,
    );
    await page
      .getByLabel("Lesson title", { exact: true })
      .fill("Discard this title");
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("navigation", { name: "Lesson sections" })
      .getByRole("link", { name: "2. Practice", exact: true })
      .click();
    await page
      .getByRole("navigation", { name: "Lesson sections" })
      .getByRole("link", { name: "1. Content", exact: true })
      .click();
    await expect(page.getByLabel("Lesson title", { exact: true })).toHaveValue(
      "Focused lesson",
    );
    await page.goto(`/learn/lesson/?id=${lesson.id}`);
    await expect(
      page.getByRole("heading", { name: "Check the result", exact: true }),
    ).toBeVisible();
    await page.goto(`/admin/?view=course&course=${course}&tab=curriculum`);
    await expect(
      page.getByRole("heading", { name: "Curriculum", exact: true }),
    ).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  } finally {
    await db.query("delete from public.courses where id=$1", [course]);
    await db.end();
  }
});
