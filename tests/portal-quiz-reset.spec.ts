import { test, expect } from "@playwright/test";
import type { PortalAttempt } from "../src/lib/learning/portal-types";

const id = "11111111-1111-4111-8111-111111111111";
const quizUrl = `/learn/assessment/?id=${id}`;
type AuthTestWindow = Window & { quizAuthChannels: BroadcastChannel[] };
const attempt: PortalAttempt = {
  id,
  title_id: id,
  title_name: "Synthetic reset quiz",
  course_id: id,
  state: "open",
  created_at: "2026-12-26T00:00:00Z",
  submitted_at: null,
  question_count: 2,
  questions: [
    {
      id: "single",
      prompt: "Single answer",
      multiple: false,
      options: [
        { id: "one", label: "One" },
        { id: "two", label: "Two" },
      ],
      selected: ["two"],
    },
    {
      id: "multiple",
      prompt: "Multiple answers",
      multiple: true,
      options: [
        { id: "three", label: "Three" },
        { id: "four", label: "Four" },
      ],
      selected: ["three", "four"],
    },
  ],
};

test("unfinished radio and checkbox answers reset on refresh and return", async ({
  page,
}) => {
  await page.route("**/rest/v1/rpc/portal_attempt", (route) =>
    route.fulfill({ json: attempt }),
  );
  await page.route("**/rest/v1/rpc/portal_save_answers", (route) =>
    route.fulfill({ json: true }),
  );
  await page.goto(quizUrl);
  await expect(page.locator(".portal-question")).toHaveCount(2);
  await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
  await expect(
    page.getByText(
      "Refreshing this page or leaving the quiz clears unfinished selections.",
      { exact: false },
    ),
  ).toBeVisible();
  await page.getByLabel("Two", { exact: true }).check();
  await expect(page.getByRole("status")).toContainText("Answers saved");
  await page.getByLabel("Three", { exact: true }).check();
  await expect(page.getByRole("status")).toContainText("Answers saved");
  await expect(page.locator(".portal-question input:checked")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".portal-question")).toHaveCount(2);
  await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
  await page.getByRole("button", { name: "Submit quiz", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Answer every question before submitting.",
  );
  await page.getByLabel("One", { exact: true }).check();
  await expect(page.getByRole("status")).toContainText("Answers saved");
  await page.getByRole("link", { name: "Back to title", exact: true }).click();
  await expect(page).toHaveURL(`/learn/title/?id=${id}`);
  await page.goBack();
  await expect(page.locator(".portal-question")).toHaveCount(2);
  await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
});

test("failed save retains selections on the page but discards them after leaving", async ({
  page,
}) => {
  await page.route("**/rest/v1/rpc/portal_attempt", (route) =>
    route.fulfill({ json: attempt }),
  );
  await page.route("**/rest/v1/rpc/portal_save_answers", (route) =>
    route.fulfill({ status: 503, json: { message: "Synthetic save failure" } }),
  );
  await page.goto(quizUrl);
  await page.getByLabel("One", { exact: true }).check();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Synthetic save failure",
  );
  await expect(page.getByLabel("One", { exact: true })).toBeChecked();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("link", { name: "Back to title", exact: true }).click();
  await expect(page).toHaveURL(`/learn/title/?id=${id}`);
  await page.goBack();
  await expect(page.locator(".portal-question")).toHaveCount(2);
  await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
});

test("submitted results and their selected-answer review survive reload", async ({
  page,
}) => {
  const submitted: PortalAttempt = {
    ...attempt,
    state: "submitted",
    submitted_at: "2026-12-26T00:01:00Z",
    correct_count: 0,
    incorrect_count: 2,
    score: 0,
    passed: false,
    questions: attempt.questions.map((question) => ({
      ...question,
      correct: false,
    })),
  };
  await page.route("**/rest/v1/rpc/portal_attempt", (route) =>
    route.fulfill({ json: submitted }),
  );
  await page.goto(quizUrl);
  for (let visit = 0; visit < 2; visit++) {
    if (visit) await page.reload();
    await expect(
      page.getByRole("heading", { name: "Keep practising", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Your selected answer: Two", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Your selected answers: Three, Four", { exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: "Keep practising" })
        .getByRole("button", { name: "Retry Quiz", exact: true }),
    ).toBeEnabled();
  }
});

test("same-user session confirmation keeps current answers while a user change reloads", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const target = window as unknown as AuthTestWindow;
    target.quizAuthChannels = [];
    const OriginalChannel = window.BroadcastChannel;
    window.BroadcastChannel = class extends OriginalChannel {
      constructor(name: string) {
        super(name);
        target.quizAuthChannels.push(this);
      }
    };
  });
  let reads = 0;
  await page.route("**/rest/v1/rpc/portal_attempt", (route) => {
    reads++;
    return route.fulfill({ json: attempt });
  });
  await page.route("**/rest/v1/rpc/portal_save_answers", (route) =>
    route.fulfill({ json: true }),
  );
  await page.goto(quizUrl);
  await expect(page.locator(".portal-question")).toHaveCount(2);
  const confirmSession = (userId: string) =>
    page.evaluate(async (userId) => {
      const receiver = (window as unknown as AuthTestWindow).quizAuthChannels[0];
      const sender = new BroadcastChannel(receiver.name);
      const received = new Promise<void>((resolve) => {
        receiver.addEventListener("message", () => setTimeout(resolve, 0), {
          once: true,
        });
      });
      sender.postMessage({
        event: "SIGNED_IN",
        session: { user: { id: userId, email: "synthetic@example.test" } },
      });
      await received;
      sender.close();
    }, userId);
  await confirmSession(id);
  await expect.poll(() => reads).toBe(2);
  await page.getByLabel("One", { exact: true }).check();
  await expect(page.getByRole("status")).toContainText("Answers saved");
  await confirmSession(id);
  await expect(page.getByLabel("One", { exact: true })).toBeChecked();
  expect(reads).toBe(2);
  await confirmSession("22222222-2222-4222-8222-222222222222");
  await expect.poll(() => reads).toBe(3);
  await expect(page.locator(".portal-question")).toHaveCount(2);
  await expect(page.locator(".portal-question input:checked")).toHaveCount(0);
});
