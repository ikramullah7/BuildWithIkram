import { test, expect, type Page } from "@playwright/test";
import { signIn, database } from "./helpers/local";
import {
  formatQuestions,
  parseQuestions,
} from "../src/lib/learning/title-content";
export const questions =
  "Question: Which command prints the directory?\nA. pwd\nB. ls\nCorrect answer: A\n\nQuestion: Which lists files?\nA. pwd\nB. ls\nCorrect answer: B";
export const challenges =
  "Challenge: Create a directory\nSolution:\nRun mkdir sample.\n\nChallenge: List its contents\nSolution:\nRun ls sample.";
async function fill(page: Page, name: string) {
  await page.getByLabel("Title", { exact: true }).fill(name);
  await page
    .getByLabel("YouTube URL", { exact: true })
    .fill("https://youtu.be/abcdefghijk?t=5");
  await page.getByLabel("Quiz Questions", { exact: true }).fill(questions);
  await page
    .getByLabel("Practical Challenges", { exact: true })
    .fill(challenges);
}
test("title editor validates before saving, appends titles, replaces content and deletes individually", async ({
  page,
}) => {
  const db = database();
  await db.connect();
  const course = (
    await db.query(
      "insert into public.courses(title,description) values('Title editor fixture','Synthetic local test') returning id",
    )
  ).rows[0].id;
  try {
    await signIn(page, "admin@example.test");
    await page.goto(`/admin/?view=course&course=${course}`);
    await page
      .getByRole("link", { name: "Create New Title", exact: true })
      .click();
    await fill(page, "First title");
    await page
      .getByLabel("Quiz Questions", { exact: true })
      .fill(questions.replace("Correct answer: A", "Correct answer: H"));
    let requests = 0;
    page.on("request", (r) => {
      if (r.url().endsWith("/admin_title_save")) requests++;
    });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByLabel("Quiz Questions", { exact: true }),
    ).toHaveAttribute("aria-invalid", "true");
    expect(requests).toBe(0);
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
      "First title",
    );
    await page.getByLabel("Quiz Questions", { exact: true }).fill(questions);
    page.once("dialog", (d) => d.dismiss());
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
      "First title",
    );
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("link", { name: "First title", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Create New Title", exact: true })
      .click();
    await fill(page, "Second title");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator(".admin-title-list h3")).toHaveText([
      "First title",
      "Second title",
    ]);
    await page
      .getByRole("link", { name: "Edit title First title", exact: true })
      .click();
    await expect(
      page.getByLabel("Quiz Questions", { exact: true }),
    ).toHaveValue(formatQuestions(parseQuestions(questions)));
    await page
      .getByLabel("Quiz Questions", { exact: true })
      .fill("Question: Replacement?\nA. Yes\nB. No\nAnswer: A");
    await page
      .getByLabel("Practical Challenges", { exact: true })
      .fill("Challenge: Replacement task\nSolution: New solution.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.locator(".admin-title-list h3")).toHaveText([
      "First title",
      "Second title",
    ]);
    const stored = (
      await db.query(
        "select t.position,t.youtube_url,(select count(*)::int from learning_private.course_title_questions q where q.title_id=t.id) questions,(select count(*)::int from learning_private.course_title_challenges c where c.title_id=t.id) challenges from learning_private.course_titles t where course_id=$1 order by position",
        [course],
      )
    ).rows;
    expect(stored).toEqual([
      {
        position: 0,
        youtube_url: "https://www.youtube.com/watch?v=abcdefghijk",
        questions: 1,
        challenges: 1,
      },
      {
        position: 1,
        youtube_url: "https://www.youtube.com/watch?v=abcdefghijk",
        questions: 2,
        challenges: 2,
      },
    ]);
    page.once("dialog", (d) => d.dismiss());
    await page
      .getByRole("button", { name: "Delete title First title", exact: true })
      .click();
    await expect(
      page.getByRole("link", { name: "First title", exact: true }),
    ).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", { name: "Delete title First title", exact: true })
      .click();
    await expect(page.locator(".admin-title-list h3")).toHaveText([
      "Second title",
    ]);
  } finally {
    await db.query("select learning_private.remove_course_content($1)", [
      course,
    ]);
    await db.end();
  }
});
test("failed title saves retain the draft and stale edits cannot replace newer content", async ({
  page,
}) => {
  const db = database();
  await db.connect();
  const course = (
    await db.query(
      "insert into public.courses(title,description) values('Title conflict fixture','Synthetic local test') returning id",
    )
  ).rows[0].id;
  const other = await page.context().newPage();
  try {
    await signIn(page, "admin@example.test");
    await page.goto(`/admin/?view=new-title&course=${course}`);
    await fill(page, "Conflict title");
    await page.route("**/rest/v1/rpc/admin_title_save", (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ message: "Synthetic save failure" }),
      }),
    );
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Synthetic save failure",
    );
    await expect(
      page.getByLabel("Quiz Questions", { exact: true }),
    ).toHaveValue(questions);
    await page.unroute("**/rest/v1/rpc/admin_title_save");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page
      .getByRole("link", { name: "Edit title Conflict title", exact: true })
      .click();
    await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
      "Conflict title",
    );
    await other.goto(page.url());
    await expect(other.getByLabel("Title", { exact: true })).toHaveValue(
      "Conflict title",
    );
    await page.getByLabel("Title", { exact: true }).fill("Newer content");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("link", { name: "Newer content", exact: true }),
    ).toBeVisible();
    await other.getByLabel("Title", { exact: true }).fill("Stale content");
    await other.getByRole("button", { name: "Save", exact: true }).click();
    await expect(other.getByRole("main").getByRole("alert")).toContainText(
      "changed in another session",
    );
    await expect(other.getByLabel("Title", { exact: true })).toHaveValue(
      "Stale content",
    );
    expect(
      (
        await db.query(
          "select title from learning_private.course_titles where course_id=$1",
          [course],
        )
      ).rows[0].title,
    ).toBe("Newer content");
  } finally {
    await other.close();
    await db.query("select learning_private.remove_course_content($1)", [
      course,
    ]);
    await db.end();
  }
});

test("administrator title review exposes all saved content in accessible sections at four widths", async ({
  page,
}) => {
  test.setTimeout(90000);
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  const db = database();
  await db.connect();
  const course = (
    await db.query(
      "insert into public.courses(title,description) values('Title review fixture','Synthetic local test') returning id",
    )
  ).rows[0].id;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await signIn(page, "admin@example.test");
    await page.goto(`/admin/?view=new-title&course=${course}`);
    await fill(page, "Review title");
    await page
      .getByLabel("Practical Challenges", { exact: true })
      .fill(
        challenges +
          "\n\nChallenge: Literal HTML\nSolution: <script>window.injected=true</script>",
      );
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("link", { name: "Review title", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: "Review title",
        exact: true,
        level: 1,
      }),
    ).toBeVisible();
    const titleUrl = page.url();
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const [label, key] of [
        ["Quiz", "quiz"],
        ["Practical Challenges", "challenges"],
        ["YouTube Video", "video"],
      ]) {
        await page
          .getByRole("navigation", { name: "Title sections" })
          .getByRole("link", { name: label, exact: true })
          .click();
        await expect(
          page
            .getByRole("navigation", { name: "Title sections" })
            .getByRole("link", { name: label, exact: true }),
        ).toHaveAttribute("aria-current", "page");
        if (key === "quiz") {
          await expect(
            page.getByText("Correct answer", { exact: true }),
          ).toHaveCount(2);
          await expect(page.locator(".admin-review-options li")).toHaveCount(4);
        }
        if (key === "challenges") {
          await expect(
            page.getByText("Run mkdir sample.", { exact: true }),
          ).toBeVisible();
          await expect(page.locator(".admin-solution")).toHaveCount(3);
          expect(
            await page.evaluate(() => Object.hasOwn(window, "injected")),
          ).toBe(false);
        }
        if (key === "video") {
          await expect(
            page.getByRole("link", {
              name: /https:\/\/www.youtube.com\/watch/,
            }),
          ).toHaveAttribute(
            "href",
            "https://www.youtube.com/watch?v=abcdefghijk",
          );
          await expect(page.locator("iframe")).toHaveCount(0);
        }
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual(
          [],
        );
      }
      await page.getByRole("link", { name: "Edit title", exact: true }).click();
      await expect(page.getByLabel("Title", { exact: true })).toHaveValue(
        "Review title",
      );
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await page
        .getByRole("link", { name: "Review title", exact: true })
        .click();
    }
    await page.goto(titleUrl + "&tab=challenges");
    await page.reload();
    await expect(
      page.getByText("Run ls sample.", { exact: true }),
    ).toBeVisible();
    await page.goto(
      titleUrl.replace(
        `course=${course}`,
        "course=20000000-0000-0000-0000-000000000001",
      ),
    );
    await expect(
      page.getByText("Title unavailable in this course.", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Correct answer", { exact: true })).toHaveCount(
      0,
    );
    expect(errors).toEqual([]);
  } finally {
    await db.query("select learning_private.remove_course_content($1)", [
      course,
    ]);
    await db.end();
  }
});

test("title detail read timeout recovers without losing access to course navigation", async ({
  page,
}) => {
  test.setTimeout(45000);
  const db = database();
  await db.connect();
  const course = (
    await db.query(
      "insert into public.courses(title,description) values('Title timeout fixture','Synthetic local test') returning id",
    )
  ).rows[0].id;
  try {
    await signIn(page, "admin@example.test");
    await page.goto(`/admin/?view=new-title&course=${course}`);
    await fill(page, "Timeout title");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.route("**/rest/v1/rpc/admin_title_detail", () => {});
    await page
      .getByRole("link", { name: "Timeout title", exact: true })
      .click();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "took too long",
      { timeout: 16000 },
    );
    await page.unroute("**/rest/v1/rpc/admin_title_detail");
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(
      page.getByRole("navigation", { name: "Title sections" }),
    ).toBeVisible();
    await expect(page.getByText("Correct answer", { exact: true })).toHaveCount(
      2,
    );
  } finally {
    await db.query("select learning_private.remove_course_content($1)", [
      course,
    ]);
    await db.end();
  }
});

test("rich pasted content survives saving, review and reopening for editing", async ({
  page,
}) => {
  const db = database();
  await db.connect();
  const course = (
    await db.query(
      "insert into public.courses(title,description) values('Rich paste browser fixture','Synthetic') returning id",
    )
  ).rows[0].id;
  try {
    await signIn(page, "admin@example.test");
    await page.goto(`/admin/?view=new-title&course=${course}`);
    await fill(page, "Rich pasted title");
    await page
      .getByLabel("Quiz Questions", { exact: true })
      .fill(
        "Q1. Select useful commands\nSelect all that apply.\n- [ ] A. pwd\n- [ ] B. ls\n- [ ] C. invalid\n2. MCQ answers and explanations\nQuestion\tAnswer\tExplanation\n1\tA, B\tBoth commands are useful.",
      );
    await page
      .getByLabel("Practical Challenges", { exact: true })
      .fill(
        "Challenge 1: Inspect files\nDifficulty: Easy\nScenario\nYou need to inspect your directory.\n\nRequirements\n- List files.\nExpected structure\nnotes.txt\nSolution\nls\nExpected result: notes.txt is visible.",
      );
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page
      .getByRole("link", { name: "Rich pasted title", exact: true })
      .click();
    await expect(
      page.getByRole("navigation", { name: "Title sections" }),
    ).toBeVisible();
    await expect(page.getByText("Correct answer", { exact: true })).toHaveCount(
      2,
    );
    await expect(
      page.getByText("Both commands are useful.", { exact: false }),
    ).toBeVisible();
    await page
      .getByRole("navigation", { name: "Title sections" })
      .getByRole("link", { name: "Practical Challenges", exact: true })
      .click();
    await expect(page.locator(".admin-solution").first()).toContainText(
      "Expected structure\nnotes.txt",
    );
    await page.getByRole("link", { name: "Edit title", exact: true }).click();
    const quiz = await page
      .getByLabel("Quiz Questions", { exact: true })
      .inputValue();
    expect(quiz).toContain("Both commands are useful.");
    const challenge = await page
      .getByLabel("Practical Challenges", { exact: true })
      .inputValue();
    expect(challenge).toContain("Requirements");
    expect(challenge).toContain("Expected result: notes.txt is visible.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("link", { name: "Rich pasted title", exact: true }),
    ).toBeVisible();
  } finally {
    await db.query("select learning_private.remove_course_content($1)", [
      course,
    ]);
    await db.end();
  }
});
