import { test, expect } from "@playwright/test";
import { signIn } from "./helpers/local";
import { portalFixture } from "./helpers/portal";
test("quiz assignment survives reload but unfinished selections reset without exposing keys", async ({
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
    await expect(page.locator(".portal-question")).toHaveCount(5);
    await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
    await expect(page).toHaveURL(url);
    expect(
      await page.locator(".portal-question legend").allTextContents(),
    ).toEqual(prompts);
    await page.locator(".portal-question input").first().check();
    await expect(page.getByRole("status")).toContainText("Answers saved");
    await page
      .getByRole("link", { name: "Back to title", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Take the Quiz", exact: true })
      .click();
    await expect(page).toHaveURL(url);
    await expect(page.locator(".portal-question")).toHaveCount(5);
    await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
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
      .getByRole("button", { name: "Retry saving answers", exact: true })
      .click();
    await expect(page.getByRole("status")).toContainText("Answers saved");
    await page.reload();
    await expect(page.locator(".portal-question")).toHaveCount(5);
    await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});

test("accepting reload discards failed-save selections and starts unanswered", async ({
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
    await expect(
      page.getByRole("heading", { name: "Keep practising", exact: true }),
    ).toBeFocused();
    const resultPanel = page.getByRole("region", { name: "Keep practising" });
    const retry = resultPanel.getByRole("button", {
      name: "Retry Quiz",
      exact: true,
    });
    await expect(retry).toBeVisible();
    await expect(retry).toBeEnabled();
    await expect(retry).toHaveClass("button");
    for (const width of [375, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await resultPanel.scrollIntoViewIfNeeded();
      await expect(retry).toBeInViewport();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true);
    }
    await page.reload();
    await expect(retry).toBeVisible();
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
    await retry.click();
    await expect(page).not.toHaveURL(firstUrl);
    await expect(page.locator(".portal-question")).toHaveCount(5);
    await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
    await expect(page.locator(".portal-feedback")).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});

test("quiz submission focuses missing answers and Enter submits instead of only saving", async ({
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
    await expect(
      page.getByRole("button", { name: "Save answers", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Submit quiz", exact: true })
      .click();
    await expect(page.locator(".portal-question input").first()).toBeFocused();
    await expect(
      page.getByText("Choose an answer for this question.", { exact: true }),
    ).toBeInViewport();
    for (const question of await page.locator(".portal-question").all()) {
      await question.getByLabel("Second", { exact: true }).check();
      await expect(page.getByRole("status")).toContainText("Answers saved");
    }
    await page.locator(".portal-question input:checked").last().focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("heading", { name: "Keep practising", exact: true }),
    ).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});

test("Submit quiz waits for the final automatic save and marks exactly once", async ({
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
    const questions = await page.locator(".portal-question").all();
    for (const question of questions.slice(0, -1)) {
      await question.getByLabel("Second", { exact: true }).check();
      await expect(page.getByRole("status")).toContainText("Answers saved");
    }
    let releaseSave!: () => void;
    const heldSave = new Promise<void>((resolve) => {
      releaseSave = resolve;
    });
    let submissions = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/rpc/portal_submit_quiz")) submissions++;
    });
    await page.route("**/rest/v1/rpc/portal_save_answers", async (route) => {
      await heldSave;
      await route.continue();
    });
    await questions.at(-1)!.getByLabel("Second", { exact: true }).check();
    await expect(page.getByRole("status")).toContainText("Saving answers");
    const submit = page.getByRole("button", {
      name: "Submit quiz",
      exact: true,
    });
    try {
      await expect(submit).toBeEnabled();
      await submit.click();
      await expect(page.getByRole("status")).toContainText(
        "Waiting for your answers to save",
      );
      expect(submissions).toBe(0);
    } finally {
      releaseSave();
    }
    await expect(
      page.getByRole("heading", { name: "Keep practising", exact: true }),
    ).toBeVisible();
    expect(submissions).toBe(1);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Keep practising", exact: true }),
    ).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});

test("failed quiz submission preserves answers and retries safely after a lost acknowledgement", async ({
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
    for (const question of await page.locator(".portal-question").all()) {
      await question.getByLabel("Second", { exact: true }).check();
      await expect(page.getByRole("status")).toContainText("Answers saved");
    }
    await page.route("**/rest/v1/rpc/portal_submit_quiz", (route) =>
      route.fulfill({
        status: 503,
        json: { message: "Synthetic submission failure" },
      }),
    );
    const submit = page.getByRole("button", {
      name: "Submit quiz",
      exact: true,
    });
    await submit.click();
    await expect(page.getByRole("status")).toContainText(
      "not been confirmed as submitted",
    );
    await expect(page.locator(".portal-question input:checked")).toHaveCount(5);
    await expect(submit).toBeEnabled();
    expect(
      (
        await fixture.db.query(
          "select state from learning_private.portal_attempts where title_id=$1",
          [fixture.title],
        )
      ).rows[0].state,
    ).toBe("open");
    await page.unroute("**/rest/v1/rpc/portal_submit_quiz");
    await page.route("**/rest/v1/rpc/portal_submit_quiz", async (route) => {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      await route.abort("failed");
    });
    await submit.click();
    await expect(page.getByRole("status")).toContainText(
      "not been confirmed as submitted",
    );
    expect(
      (
        await fixture.db.query(
          "select state from learning_private.portal_attempts where title_id=$1",
          [fixture.title],
        )
      ).rows[0].state,
    ).toBe("submitted");
    await page.unroute("**/rest/v1/rpc/portal_submit_quiz");
    await submit.click();
    await expect(
      page.getByRole("heading", { name: "Keep practising", exact: true }),
    ).toBeVisible();
    expect(
      (
        await fixture.db.query(
          "select count(*)::int n from learning_private.portal_attempts where title_id=$1",
          [fixture.title],
        )
      ).rows[0].n,
    ).toBe(1);
  } finally {
    await fixture.cleanup();
  }
});

test("a stalled quiz save times out and permits submission with retained selections", async ({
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
    const questions = await page.locator(".portal-question").all();
    for (const question of questions.slice(0, -1)) {
      await question.getByLabel("Second", { exact: true }).check();
      await expect(page.getByRole("status")).toContainText("Answers saved");
    }
    await page.clock.install();
    await page.route("**/rest/v1/rpc/portal_save_answers", () => {});
    const saving = page.waitForRequest("**/rest/v1/rpc/portal_save_answers");
    await questions.at(-1)!.getByLabel("Second", { exact: true }).check();
    await saving;
    await page.clock.fastForward(12001);
    await expect(page.getByRole("main").getByRole("alert")).toContainText(
      "took too long",
    );
    await expect(
      page.getByRole("button", { name: "Retry saving answers", exact: true }),
    ).toBeEnabled();
    await expect(page.locator(".portal-question input:checked")).toHaveCount(5);
    await page
      .getByRole("button", { name: "Submit quiz", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Keep practising", exact: true }),
    ).toBeVisible();
  } finally {
    await fixture.cleanup();
  }
});
