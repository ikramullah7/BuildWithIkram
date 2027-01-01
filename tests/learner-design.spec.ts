import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers/local";
import {
  themeId,
  themeTitle,
  themeAttempt,
  themePractice,
  themeDashboard,
} from "./helpers/theme-fixtures";

test("lesson layout shows requirements beside video on desktop and stacks on mobile", async ({
  page,
}) => {
  await page.route("**/rest/v1/rpc/portal_title", (r) =>
    r.fulfill({ json: themeTitle }),
  );
  await page.route("https://www.youtube-nocookie.com/**", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<title>Synthetic video</title>",
    }),
  );
  await page.goto(`/learn/title/?id=${themeId}`);
  await expect(
    page.getByRole("heading", { name: themeTitle.title, exact: true }),
  ).toBeVisible();
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const video = (await page.locator(".lesson-content").boundingBox())!;
    const requirements = (await page
      .getByRole("complementary", { name: "Lesson requirements" })
      .boundingBox())!;
    if (width >= 1100)
      expect(requirements.x).toBeGreaterThanOrEqual(video.x + video.width);
    else expect(requirements.y).toBeGreaterThanOrEqual(video.y + video.height);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("quiz uses whole answer rows with a visible selected state", async ({
  page,
}) => {
  await page.route("**/rest/v1/rpc/portal_attempt", (r) =>
    r.fulfill({ json: themeAttempt }),
  );
  await page.route("**/rest/v1/rpc/portal_save_answers", (r) =>
    r.fulfill({ json: true }),
  );
  await page.goto(`/learn/assessment/?id=${themeId}`);
  const option = page.locator(".portal-option").first();
  await option.click();
  await expect(page.getByRole("status")).toContainText("Answers saved");
  await expect(option.getByRole("radio")).toBeChecked();
  await expect(option).toHaveCSS("background-color", "rgb(239, 245, 255)");
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect((await option.boundingBox())!.height).toBeGreaterThanOrEqual(54);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("dashboard prioritises course continuation without changing progress values", async ({
  page,
}) => {
  await signIn(page, "history@example.test");
  await page.route("**/rest/v1/rpc/portal_dashboard", (r) =>
    r.fulfill({ json: themeDashboard }),
  );
  await page.goto("/dashboard/");
  const course = page.getByRole("region", {
    name: `Course progress: ${themeTitle.course_title}`,
  });
  const summary = page.getByRole("region", { name: "Learning summary" });
  await expect(
    course.getByRole("link", { name: "Continue learning", exact: true }),
  ).toHaveAttribute("href", `/learn/title/?id=${themeId}`);
  await expect(course.getByRole("progressbar")).toHaveAttribute("value", "0");
  await expect(course.getByRole("progressbar")).toHaveAttribute("max", "1");
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    const c = (await course.boundingBox())!,
      s = (await summary.boundingBox())!;
    expect(s.y).toBeGreaterThan(c.y + c.height);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("practical solution remains gated behind completion and explicit reveal", async ({
  page,
}) => {
  let revealed = 0;
  await page.route("**/rest/v1/rpc/portal_practice", (r) =>
    r.fulfill({ json: themePractice }),
  );
  await page.route("**/rest/v1/rpc/portal_complete_challenge", (r) =>
    r.fulfill({
      json: {
        ...themePractice,
        challenges: themePractice.challenges.map((c) => ({
          ...c,
          completed: true,
        })),
      },
    }),
  );
  await page.route("**/rest/v1/rpc/portal_reveal_solution", (r) => {
    revealed++;
    return r.fulfill({
      json: "Synthetic solution shown only on explicit reveal.",
    });
  });
  await page.goto(`/learn/practice/?id=${themeId}&challenge=challenge`);
  const reveal = page.getByRole("button", {
    name: "Reveal Solution",
    exact: true,
  });
  await expect(reveal).toBeDisabled();
  await expect(
    page.getByText(themePractice.challenges[0].instructions, { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("I have completed this challenge", { exact: true })
    .check();
  await expect(reveal).toBeEnabled();
  expect(revealed).toBe(0);
  await reveal.click();
  await expect(
    page.getByText("Synthetic solution shown only on explicit reveal."),
  ).toBeVisible();
  expect(revealed).toBe(1);
  for (const width of [375, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  }
});

test("account sign-in, registration and recovery remain accessible at four widths", async ({
  page,
}) => {
  await page.goto("/account/");
  for (const mode of [
    "Sign in",
    "Create an account",
    "Recover your password",
  ]) {
    if (mode === "Create an account")
      await page
        .getByRole("button", { name: "Create an account", exact: true })
        .click();
    if (mode === "Recover your password")
      await page
        .getByRole("button", { name: "Forgot password?", exact: true })
        .click();
    await expect(
      page.getByRole("heading", { name: mode, exact: true }),
    ).toBeVisible();
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    }
  }
});
