import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { portalFixture } from "./helpers/portal";
import { signIn } from "./helpers/local";
test("published title course navigation uses saved content and supports sign-in return", async ({
  page,
}) => {
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Lesson player</p>" }),
  );
  const fixture = await portalFixture();
  try {
    await page.goto(`/learn/course/?id=${fixture.course}`);
    await page
      .getByRole("link", { name: "Portal browser title", exact: true })
      .click();
    await expect(page.locator("iframe")).toBeVisible();
    await expect(page.locator("iframe")).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/abcdefghijk",
    );
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "Title progress" }),
    ).toHaveCount(0);
    expect(
      (
        await fixture.db.query(
          "select count(*)::int n from learning_private.portal_visits where title_id=$1",
          [fixture.title],
        )
      ).rows[0].n,
    ).toBe(0);
    let quizRequests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/rpc/portal_start_quiz")) quizRequests++;
    });
    await page
      .getByRole("button", { name: "Take the Quiz", exact: true })
      .click();
    await expect(
      page
        .getByRole("region", { name: "Continue learning" })
        .getByRole("status"),
    ).toHaveText("Sign in to continue learning so we can save your progress.");
    await expect(page.locator("iframe")).toBeVisible();
    expect(quizRequests).toBe(0);
    await page
      .getByRole("link", { name: "Sign in / account", exact: true })
      .click();
    await page
      .getByLabel("Email", { exact: true })
      .fill("learner-a@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page
      .getByRole("link", { name: "Continue learning", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Portal browser title", exact: true }),
    ).toBeVisible();
    await expect(page.locator("iframe")).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/abcdefghijk",
    );
    await expect(page.locator("iframe")).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Portal browser title", exact: true }),
    ).toBeVisible();
    await expect(page.locator("iframe")).toBeVisible();
    expect(
      (
        await fixture.db.query(
          "select count(*)::int n from learning_private.portal_visits where title_id=$1",
          [fixture.title],
        )
      ).rows[0].n,
    ).toBe(1);
    await page
      .getByRole("button", { name: "Take the Quiz", exact: true })
      .click();
    await expect(page).toHaveURL(/\/learn\/assessment\/\?id=/);
    await expect(
      page.getByRole("heading", {
        name: "Portal browser title: quiz",
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});
test("title detail remains accessible at all required widths", async ({
  page,
}) => {
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Lesson player</p>" }),
  );
  const fixture = await portalFixture();
  try {
    await signIn(page, "learner-b@example.test");
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`/learn/title/?id=${fixture.title}`);
      await expect(
        page.getByRole("heading", {
          name: "Portal browser title",
          exact: true,
        }),
      ).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  } finally {
    await fixture.cleanup();
  }
});

test("public title keeps video available and gates practical entry and post-sign-out quiz", async ({
  page,
}) => {
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>Lesson player</p>" }),
  );
  const fixture = await portalFixture();
  try {
    await page.goto(`/learn/title/?id=${fixture.title}`);
    await expect(page.locator("iframe")).toBeVisible();
    await page
      .getByRole("button", {
        name: "Take the Practical Challenge",
        exact: true,
      })
      .click();
    await expect(
      page
        .getByRole("region", { name: "Continue learning" })
        .getByRole("status"),
    ).toContainText("so we can save your progress");
    expect(
      (
        await fixture.db.query(
          "select count(*)::int n from learning_private.portal_assignments where title_id=$1",
          [fixture.title],
        )
      ).rows[0].n,
    ).toBe(0);
    await signIn(page, "learner-b@example.test");
    await page.goto(`/learn/title/?id=${fixture.title}`);
    await expect(
      page.getByRole("region", { name: "Title progress" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Account", exact: true }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.goto(`/learn/title/?id=${fixture.title}`);
    await expect(page.locator("iframe")).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Title progress" }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Take the Quiz", exact: true })
      .click();
    await expect(
      page
        .getByRole("region", { name: "Continue learning" })
        .getByRole("status"),
    ).toContainText("so we can save your progress");
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
    await fixture.db.query(
      "update learning_private.course_titles set status='draft' where id=$1",
      [fixture.title],
    );
    await page.reload();
    await expect(page.getByRole("main").getByRole("alert")).toHaveText(
      "This title is not available.",
    );
    await expect(page.locator("iframe")).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});
