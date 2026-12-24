import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers/local";
const course = "20000000-0000-0000-0000-000000000001",
  lesson = "40000000-0000-0000-0000-000000000001",
  bank = "60000000-0000-0000-0000-000000000001",
  learner = "10000000-0000-0000-0000-000000000004";
for (const width of [375, 768, 1280, 1440])
  test(`admin workspaces fit and remain accessible at ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: 1000 });
    await signIn(page, "admin@example.test");
    const views = [
      `view=course&course=${course}`,
      ...["content", "practice", "quiz", "publishing"].map(
        (tab) => `view=lesson&course=${course}&lesson=${lesson}&tab=${tab}`,
      ),
      `view=questions&course=${course}&bank=${bank}`,
      `view=question&course=${course}&bank=${bank}&question=71000000-0000-0000-0000-000000000001`,
      ...["progress", "history", "reset"].map(
        (tab) => `view=learner&learner=${learner}&tab=${tab}`,
      ),
      "view=activity",
    ];
    for (const query of views) {
      await page.goto(`/admin/?${query}`);
      await expect(
        page.getByRole("navigation", { name: "Administration sections" }),
      ).toBeVisible();
      await expect(page.locator("main h1")).toHaveCount(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        query,
      ).toBeLessThanOrEqual(width);
      expect(
        (await new AxeBuilder({ page }).analyze()).violations,
        query,
      ).toEqual([]);
    }
  });
