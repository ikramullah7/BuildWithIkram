import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const course = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Synthetic practical course",
  description: "Follow the supplied videos and practise the steps yourself.",
  demonstration: false,
};

test.beforeEach(async ({ page }) => {
  await page.route("**/rest/v1/rpc/published_challenges", (route) =>
    route.fulfill({ json: [] }),
  );
});

test("homepage features actual published course data and stays readable at four widths", async ({
  page,
}) => {
  await page.route("**/rest/v1/courses?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("status")).toBe("eq.published");
    expect(params.get("limit")).toBe("3");
    return route.fulfill({ json: [course] });
  });
  await page.goto("/");
  const courses = page.getByRole("region", { name: "Published courses" });
  await expect(courses.getByRole("article")).toHaveCount(1);
  await expect(courses.getByRole("heading")).toHaveText(course.title);
  await expect(courses).toContainText(course.description);
  await expect(courses.getByRole("link")).toHaveAttribute(
    "href",
    `/learn/course/?id=${course.id}`,
  );
  await expect(page.locator(".learning-video-placeholder")).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "How learning works" })
      .getByRole("heading"),
  ).toHaveText(["Watch", "Practise", "Check your understanding"]);
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    const headingBox = (await page.locator("h1").boundingBox())!;
    const stepsBox = (await page
      .getByRole("region", { name: "How learning works" })
      .boundingBox())!;
    if (width >= 1100)
      expect(stepsBox.x).toBeGreaterThanOrEqual(
        headingBox.x + headingBox.width,
      );
    else expect(stepsBox.y).toBeGreaterThan(headingBox.y + headingBox.height);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(
      (
        await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze()
      ).violations,
    ).toEqual([]);
  }
});

test("course failure recovers to an honest empty state with keyboard focus", async ({
  page,
}) => {
  let failed = true;
  await page.route("**/rest/v1/courses?*", (route) =>
    failed
      ? route.fulfill({ status: 503, json: { message: "Synthetic failure" } })
      : route.fulfill({ json: [] }),
  );
  await page.goto("/");
  const courses = page.getByRole("region", { name: "Published courses" });
  // Supabase retries transient GET failures; the component bounds them at 12s.
  await expect(courses.getByRole("alert")).toHaveText(
    "Courses could not be loaded. Please try again.",
    { timeout: 15000 },
  );
  failed = false;
  await courses.getByRole("button", { name: "Retry loading courses" }).click();
  await expect(courses.getByRole("status")).toHaveText(
    "No courses have been published yet.",
  );
  await expect(courses).toBeFocused();
  await expect(courses.getByRole("article")).toHaveCount(0);
});

test("Clear Blue persists on public routes and admin keeps its original colours", async ({
  page,
}) => {
  await page.route("**/rest/v1/courses?*", (route) =>
    route.fulfill({ json: [course] }),
  );
  await page.goto("/");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await expect(page.locator(".hero-actions .button")).toHaveCSS(
    "background-color",
    "rgb(36, 87, 230)",
  );
  await page
    .getByRole("link", { name: "View all courses", exact: true })
    .click();
  await expect(page).toHaveURL("/learn/");
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await page
    .getByRole("link", { name: "BuildWithIkram home", exact: true })
    .click();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await page.goto("/admin/");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(250, 250, 247)",
  );
  await expect(page.locator("main .button")).toHaveCSS(
    "background-color",
    "rgb(38, 86, 187)",
  );
  await expect(page.locator(".nav-wrap")).toHaveCSS("height", "100px");
});
