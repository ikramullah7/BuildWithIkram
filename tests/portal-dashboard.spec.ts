import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers/local";
import { portalFixture } from "./helpers/portal";
test("dashboard resumes title progress, best score/date and practical completion across sign-out", async ({
  page,
}) => {
  const fixture = await portalFixture();
  try {
    await signIn(page, "learner-b@example.test");
    await page.goto(`/learn/title/?id=${fixture.title}`);
    await page
      .getByRole("button", { name: "Take the Quiz", exact: true })
      .click();
    await expect(page.locator(".portal-question")).toHaveCount(5);
    const attempt = new URL(page.url()).searchParams.get("id");
    const keys = (
      await fixture.db.query(
        "select id,correct_option_ids from learning_private.portal_questions where attempt_id=$1 order by position",
        [attempt],
      )
    ).rows;
    for (const q of keys)
      for (const option of q.correct_option_ids) {
        await page.locator(`input[name="${q.id}"][value="${option}"]`).check();
        await expect(page.getByRole("status")).toContainText("Answers saved");
      }
    await page
      .getByRole("button", { name: "Submit quiz", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Quiz passed", exact: true }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Back to title", exact: true })
      .click();
    await page
      .getByRole("button", {
        name: "Take the Practical Challenge",
        exact: true,
      })
      .click();
    await page.locator(".portal-title-list h3 a").first().click();
    await page
      .getByLabel("I have completed this challenge", { exact: true })
      .check();
    await expect(
      page.getByRole("button", { name: "Reveal Solution", exact: true }),
    ).toBeEnabled();
    await page.goto("/dashboard/");
    const progress = page
      .locator('section[aria-label^="Course progress:"]')
      .filter({
        has: page.locator(`h2 a[href="/learn/course/?id=${fixture.course}"]`),
      });
    await expect(progress).toContainText("Best quiz score: 100%");
    await expect(progress.locator("time")).toHaveCount(1);
    await expect(progress).toContainText("1 of");
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
    await page.goto("/account/");
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await signIn(page, "learner-b@example.test");
    await page.goto("/dashboard/");
    await expect(progress).toContainText("Best quiz score: 100%");
    await expect(progress).toContainText("1 of");
    const assignment = (
      await fixture.db.query(
        "select id from learning_private.portal_assignments where title_id=$1",
        [fixture.title],
      )
    ).rows[0].id;
    await page.goto(`/learn/practice/?id=${assignment}`);
    await expect(page.locator(".portal-title-list h3 a").first()).toBeVisible();
    const links = await page
      .locator(".portal-title-list h3 a")
      .evaluateAll((nodes) => nodes.map((n) => (n as HTMLAnchorElement).href));
    for (const href of links) {
      await page.goto(href);
      if (
        !(await page
          .getByLabel("I have completed this challenge", { exact: true })
          .isChecked())
      )
        await page
          .getByLabel("I have completed this challenge", { exact: true })
          .check();
      await expect(
        page.getByRole("button", { name: "Reveal Solution", exact: true }),
      ).toBeEnabled();
    }
    await page.goto("/dashboard/");
    await expect(progress).toContainText("1 of 1 titles complete (100%).");
  } finally {
    await fixture.cleanup();
  }
});
