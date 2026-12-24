import { test, expect } from "@playwright/test";
test("homepage has one learning hero action and honest video and challenge previews", async ({
  page,
}) => {
  const external: string[] = [];
  page.on("request", (request) => {
    if (!["127.0.0.1", "localhost"].includes(new URL(request.url()).hostname))
      external.push(request.url());
  });
  await page.goto("/");
  const hero = page.locator(".hero");
  await expect(hero.locator(".hero-copy > p br")).toHaveCount(1);
  await expect(hero.getByRole("link")).toHaveCount(1);
  await expect(
    hero.getByRole("link", { name: "Explore learning", exact: true }),
  ).toHaveAttribute("href", "/learn/");
  await expect(
    hero.getByRole("heading", {
      name: "Check your understanding and retry",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    hero.getByText(
      "Start with the video, then use the lesson notes to guide your practice.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Which part of the work slows you down?",
      exact: true,
    }),
  ).toHaveCount(0);
  await expect(page.locator(".learning-video-placeholder")).toHaveCount(3);
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(page.locator(".home-challenge-list > li")).toHaveCount(10);
  await expect(
    page
      .locator(".home-challenge-list")
      .getByText("Coming soon", { exact: true }),
  ).toHaveCount(10);
  await page.setViewportSize({ width: 375, height: 1000 });
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
  expect(
    await page
      .locator(".learning-preview-caption")
      .evaluateAll((captions) =>
        captions.every(
          (c) =>
            c.getBoundingClientRect().bottom <=
            c.parentElement!.getBoundingClientRect().bottom + 1,
        ),
      ),
  ).toBe(true);
  const titles = await page
    .locator(".home-challenge-list h3")
    .allTextContents();
  await page
    .getByRole("link", { name: "Find your way around Linux", exact: true })
    .click();
  await expect(page).toHaveURL(/\/challenges\/#linux-navigation$/);
  await expect(page.locator("#linux-navigation")).toBeInViewport();
  await expect(page.locator(".challenge-directory > li")).toHaveCount(10);
  await expect(page.locator(".challenge-directory h2")).toHaveText(titles);
  await expect(
    page.getByRole("button", { name: /start challenge/i }),
  ).toHaveCount(0);
  expect(external).toEqual([]);
});
