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
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Sign in",
    );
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
