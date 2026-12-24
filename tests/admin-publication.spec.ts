import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn } from "./helpers/local";
import { portalFixture } from "./helpers/portal";

test("course and title publication controls are independent, confirmed and accessible", async ({
  page,
}) => {
  const fixture = await portalFixture();
  try {
    await signIn(page, "admin@example.test");
    await page.goto("/admin/");
    const row = page.locator(".admin-list-row").filter({
      has: page.getByRole("link", {
        name: "Portal browser fixture",
        exact: true,
      }),
    });
    await expect(
      row.getByRole("button", {
        name: "Unpublish course Portal browser fixture",
        exact: true,
      }),
    ).toBeVisible();
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    page.once("dialog", (d) => d.dismiss());
    await row
      .getByRole("button", {
        name: "Unpublish course Portal browser fixture",
        exact: true,
      })
      .click();
    await expect(
      row.getByRole("button", {
        name: "Unpublish course Portal browser fixture",
        exact: true,
      }),
    ).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await row
      .getByRole("button", {
        name: "Unpublish course Portal browser fixture",
        exact: true,
      })
      .click();
    await expect(
      row.getByRole("button", {
        name: "Publish course Portal browser fixture",
        exact: true,
      }),
    ).toBeVisible();
    await row
      .getByRole("link", { name: "Portal browser fixture", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Unpublish title Portal browser title",
        exact: true,
      }),
    ).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", {
        name: "Unpublish title Portal browser title",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Publish title Portal browser title",
        exact: true,
      }),
    ).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", { name: "Publish course", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Unpublish course", exact: true }),
    ).toBeVisible();
    await page.goto(`/learn/course/?id=${fixture.course}`);
    await expect(
      page.getByText("No titles are available in this course yet.", {
        exact: true,
      }),
    ).toBeVisible();
    await page.goto(`/admin/?view=course&course=${fixture.course}`);
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 1000 });
      await expect(
        page.getByRole("button", {
          name: "Publish title Portal browser title",
          exact: true,
        }),
      ).toBeVisible();
      expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", {
        name: "Publish title Portal browser title",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Unpublish title Portal browser title",
        exact: true,
      }),
    ).toBeVisible();
    await page.goto(`/learn/course/?id=${fixture.course}`);
    await expect(
      page.getByRole("link", { name: "Portal browser title", exact: true }),
    ).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});

test("JSON title creation and editing share the format and new titles stay draft", async ({
  page,
}) => {
  const fixture = await portalFixture();
  const questions = [
    {
      prompt: "Select both commands",
      options: ["pwd", "ls", "none"],
      correct_index: 0,
      correct_indices: [0, 1],
      explanation: "Both are commands.",
    },
  ];
  const challenges = [
    {
      title: "Explore your directory",
      instructions: "Run pwd and ls.",
      expected_outcomes: "Location and files are displayed.",
      solution: "pwd\nls",
    },
  ];
  try {
    await signIn(page, "admin@example.test");
    await page.goto(`/admin/?view=new-title&course=${fixture.course}`);
    await page.getByText("View question paste format", { exact: true }).click();
    expect(
      JSON.parse(
        await page.locator(".admin-format-guide pre").first().innerText(),
      ),
    ).toHaveLength(2);
    await page.getByLabel("Title", { exact: true }).fill("JSON title");
    await page
      .getByLabel("YouTube URL", { exact: true })
      .fill("https://youtu.be/abcdefghijk");
    await page
      .getByLabel("Quiz Questions", { exact: true })
      .fill(JSON.stringify(questions));
    await page
      .getByLabel("Practical Challenges", { exact: true })
      .fill(JSON.stringify(challenges));
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("button", {
        name: "Publish title JSON title",
        exact: true,
      }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Edit title JSON title", exact: true })
      .click();
    await expect(
      page.getByLabel("Quiz Questions", { exact: true }),
    ).toHaveValue(JSON.stringify(questions, null, 2));
    await expect(
      page.getByLabel("Practical Challenges", { exact: true }),
    ).toHaveValue(JSON.stringify(challenges, null, 2));
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("button", {
        name: "Publish title JSON title",
        exact: true,
      }),
    ).toBeVisible();
    await page.goto(`/learn/course/?id=${fixture.course}`);
    await expect(
      page.getByRole("link", { name: "Portal browser title", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "JSON title", exact: true }),
    ).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});
