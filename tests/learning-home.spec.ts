import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const challenges = Array.from({ length: 25 }, (_, i) => ({
  id: `challenge-${i}`,
  title: `Published task ${i + 1}`,
  title_id: "11111111-1111-4111-8111-111111111111",
  title_name: "Practice topic",
  course_title: "Synthetic course",
  demonstration: true,
}));

test("homepage course links and first ten published challenges", async ({
  page,
}) => {
  await page.route("**/rest/v1/rpc/published_challenges", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      page_size: 10,
      page_offset: 0,
    });
    await route.fulfill({ json: challenges.slice(0, 10) });
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Build practical skills, one course at a time.",
  );
  await expect(
    page.getByRole("link", { name: "Explore courses", exact: true }),
  ).toHaveAttribute("href", "/learn/");
  await expect(
    page.getByRole("link", { name: "Find a course", exact: true }),
  ).toHaveAttribute("href", "/learn/");
  await expect(
    page.getByRole("heading", { name: "Start with one course." }),
  ).toBeVisible();
  await expect(page.locator(".home-challenge-list > li")).toHaveCount(10);
  await expect(page.locator(".home-challenge-list h3")).toHaveText(
    challenges.slice(0, 10).map((c) => c.title),
  );
  await expect(page.locator(".home-challenge-list a")).toHaveCount(1);
  await expect(page.locator(".home-challenge-list")).not.toContainText(
    "Coming soon",
  );
  await expect(page.locator(".home-challenge-list a").first()).toHaveAttribute(
    "href",
    `/learn/title/?id=${challenges[0].title_id}`,
  );
  await expect(
    page.getByRole("link", { name: "View all challenges", exact: true }),
  ).toHaveAttribute("href", "/challenges/");
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("directory keeps only its first published entry clickable across pagination", async ({
  page,
}) => {
  await page.route("**/rest/v1/rpc/published_challenges", async (route) => {
    const { page_size, page_offset } = route.request().postDataJSON();
    await route.fulfill({
      json: challenges.slice(page_offset, page_offset + page_size),
    });
  });
  await page.goto("/challenges/");
  await expect(page.locator(".challenge-directory > li")).toHaveCount(20);
  await expect(page.locator(".challenge-directory a")).toHaveCount(1);
  await expect(page.locator(".challenge-directory")).not.toContainText(
    "Coming soon",
  );
  await expect(
    page.getByRole("button", { name: "Previous challenges" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Next challenges" }).click();
  await expect(page.locator(".challenge-directory > li")).toHaveCount(5);
  await expect(page.locator(".challenge-directory a")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Published challenge results" }),
  ).toBeFocused();
  await expect(page.locator(".challenge-directory h2").first()).toHaveText(
    "Published task 21",
  );
  await expect(
    page.getByRole("button", { name: "Next challenges" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Previous challenges" }).click();
  await expect(page.locator(".challenge-directory > li")).toHaveCount(20);
  await page.locator(".challenge-directory a").first().click();
  await expect(page).toHaveURL(`/learn/title/?id=${challenges[0].title_id}`);
});

test("challenge loading failures can be retried and empty publication is honest", async ({
  page,
}) => {
  let failed = true;
  await page.route("**/rest/v1/rpc/published_challenges", (route) =>
    failed
      ? route.fulfill({
          status: 503,
          json: { message: "Synthetic unavailable service" },
        })
      : route.fulfill({ json: [] }),
  );
  await page.goto("/");
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Challenges could not be loaded. Please try again.",
  );
  failed = false;
  await page.getByRole("button", { name: "Retry loading challenges" }).click();
  await expect(
    page.getByText("No published challenges are available yet."),
  ).toBeVisible();
  await expect(page.locator(".home-challenge-list > li")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Published challenge results" }),
  ).toBeFocused();
});

test("the first clickable entry comes from the current database response", async ({
  page,
}) => {
  await page.route("**/rest/v1/rpc/published_challenges", (route) =>
    route.fulfill({ json: challenges.slice(1, 11) }),
  );
  await page.goto("/");
  await expect(page.locator(".home-challenge-list > li")).toHaveCount(10);
  await expect(page.locator(".home-challenge-list a")).toHaveCount(1);
  await expect(page.locator(".home-challenge-list a")).toHaveText(
    "Published task 2",
  );
  await expect(
    page.getByRole("heading", { name: "Published task 1", exact: true }),
  ).toHaveCount(0);
});
