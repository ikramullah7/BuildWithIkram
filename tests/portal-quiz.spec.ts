import { test, expect } from "@playwright/test";
import { signIn } from "./helpers/local";
import { portalFixture } from "./helpers/portal";
test("quiz assignment and selected answers survive reload without exposing keys", async ({
  page,
}) => {
  const fixture = await portalFixture();
  try {
    await signIn(page, "learner-a@example.test");
    await page.goto(`/learn/title/?id=${fixture.title}`);
    await page
      .getByRole("button", { name: "Take the Quiz", exact: true })
      .click();
    await expect(page.locator(".portal-question")).toHaveCount(5);
    const url = page.url();
    const prompts = await page
      .locator(".portal-question legend")
      .allTextContents();
    await page.locator(".portal-question input").first().check();
    await expect(page.getByRole("status")).toContainText("Answers saved");
    await page.reload();
    await expect(page.locator(".portal-question input").first()).toBeChecked();
    await expect(page).toHaveURL(url);
    expect(
      await page.locator(".portal-question legend").allTextContents(),
    ).toEqual(prompts);
    const result = (
      await fixture.db.query(
        "select id from learning_private.portal_attempts where title_id=$1",
        [fixture.title],
      )
    ).rows;
    expect(result).toHaveLength(1);
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/rpc/portal_attempt"),
    );
    await page.reload();
    const data = await (await response).json();
    expect(JSON.stringify(data)).not.toContain("correct_option_ids");
    expect(JSON.stringify(data)).not.toContain("Explanation");
  } finally {
    await fixture.cleanup();
  }
});
test("failed partial save keeps selections and supports explicit retry", async ({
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
    await page.route("**/rest/v1/rpc/portal_save_answers", (route) =>
      route.fulfill({
        status: 503,
        json: { message: "Synthetic save failure" },
      }),
    );
    await page.locator(".portal-question input").first().check();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Synthetic save failure",
    );
    await expect(page.locator(".portal-question input").first()).toBeChecked();
    const editingUrl = page.url();
    page.once("dialog", (dialog) => dialog.dismiss());
    await page
      .getByRole("link", { name: "Your dashboard", exact: true })
      .click();
    await expect(page).toHaveURL(editingUrl);
    await expect(page.locator(".portal-question input").first()).toBeChecked();
    const cancelledBack = page
      .waitForEvent("dialog")
      .then((dialog) => dialog.dismiss());
    await page.evaluate(() => history.back());
    await cancelledBack;
    await expect(page).toHaveURL(editingUrl);
    await expect(page.locator(".portal-question input").first()).toBeChecked();
    await page.unroute("**/rest/v1/rpc/portal_save_answers");
    await page
      .getByRole("button", { name: "Save answers", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("Answers saved");
    await page.reload();
    await expect(page.locator(".portal-question input").first()).toBeChecked();
  } finally {
    await fixture.cleanup();
  }
});

test("accepting reload discards failed-save selections and restores server answers", async ({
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
    await page.route("**/rest/v1/rpc/portal_save_answers", (route) =>
      route.fulfill({
        status: 503,
        json: { message: "Synthetic save failure" },
      }),
    );
    await page.locator(".portal-question input").first().check();
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "Synthetic save failure",
    );
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await expect(page.locator(".portal-question")).toHaveCount(5);
    await expect(
      page.locator(".portal-question input").first(),
    ).not.toBeChecked();
  } finally {
    await fixture.cleanup();
  }
});

test("submission keeps answers hidden until individual reveal and retry creates a fresh quiz", async ({
  page,
}) => {
  const fixture = await portalFixture();
  try {
    await signIn(page, "learner-a@example.test");
    await page.goto(`/learn/title/?id=${fixture.title}`);
    await page
      .getByRole("button", { name: "Take the Quiz", exact: true })
      .click();
    await expect(page.locator(".portal-question")).toHaveCount(5);
    const firstUrl = page.url();
    await page
      .getByRole("button", { name: "Submit quiz", exact: true })
      .click();
    await expect(
      page.getByText("Answer every question before submitting.", {
        exact: true,
      }),
    ).toBeVisible();
    for (const question of await page.locator(".portal-question").all()) {
      await question.getByLabel("Second", { exact: true }).check();
      await expect(page.getByRole("status")).toContainText("Answers saved");
    }
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/rpc/portal_submit_quiz"),
    );
    await page
      .getByRole("button", { name: "Submit quiz", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Keep practising", exact: true }),
    ).toBeVisible();
    const result = await (await response).json();
    expect(result.score).toBe(0);
    expect(JSON.stringify(result)).not.toContain("correct_option_ids");
    expect(JSON.stringify(result)).not.toContain("Explanation");
    await expect(
      page.getByRole("button", { name: /Reveal answer for question/ }),
    ).toHaveCount(5);
    await expect(page.locator(".portal-feedback")).toHaveCount(0);
    await page
      .getByRole("button", {
        name: "Reveal answer for question 1",
        exact: true,
      })
      .click();
    await expect(page.locator(".portal-feedback")).toHaveCount(1);
    await page.getByRole("button", { name: "Retry Quiz", exact: true }).click();
    await expect(page).not.toHaveURL(firstUrl);
    await expect(page.locator(".portal-question")).toHaveCount(5);
    await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
    await expect(page.locator(".portal-feedback")).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});
