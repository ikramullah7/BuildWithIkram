import { test, expect } from "@playwright/test";
import { portalFixture } from "./helpers/portal";
import { signIn } from "./helpers/local";
import { themeTitle, themeId } from "./helpers/theme-fixtures";

test("cross-tab sign-out keeps title video public and ignores late personal progress", async ({
  page,
  context,
}) => {
  await page.route("https://www.youtube-nocookie.com/**", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<title>Synthetic lesson player</title>",
    }),
  );
  const fixture = await portalFixture();
  let release = () => {};
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  let held = false;
  let delivered = false;
  try {
    await signIn(page, "learner-b@example.test");
    const titleUrl = `/learn/title/?id=${fixture.title}`;
    await page.goto(titleUrl);
    await expect(
      page.getByRole("region", { name: "Title progress" }),
    ).toBeVisible();
    const other = await context.newPage();
    await other.goto("/account/");
    await expect(
      other.getByText("Signed in as learner-b@example.test."),
    ).toBeVisible();
    await page.route("**/rest/v1/rpc/portal_title", async (route) => {
      if (held) return route.continue();
      const response = await route.fetch();
      held = true;
      await blocked;
      try {
        await route.fulfill({ response });
      } finally {
        delivered = true;
      }
    });
    await page.reload();
    await expect.poll(() => held).toBe(true);
    await other.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page.locator("iframe")).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Title progress" }),
    ).toHaveCount(0);
    await expect(page).toHaveURL(titleUrl);
    release();
    await expect.poll(() => delivered).toBe(true);
    await expect(
      page.getByRole("region", { name: "Title progress" }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Take the Quiz", exact: true })
      .click();
    await expect(
      page
        .getByRole("region", { name: "Continue learning" })
        .getByRole("status"),
    ).toHaveText("Sign in to continue learning so we can save your progress.");
    await expect(page.locator("iframe")).toBeVisible();
  } finally {
    release();
    await fixture.cleanup();
  }
});

test("sign-in prompt belongs to the current public title response", async ({
  page,
}) => {
  const nextId = "22222222-2222-4222-8222-222222222222";
  await page.route("https://www.youtube-nocookie.com/**", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<title>Synthetic lesson player</title>",
    }),
  );
  await page.route("**/rest/v1/rpc/portal_title", (r) => {
    const target = r.request().postDataJSON().target as string;
    return r.fulfill({
      json: {
        ...themeTitle,
        id: target,
        title:
          target === themeId
            ? "First synthetic title"
            : "Second synthetic title",
        progress: null,
      },
    });
  });
  await page.goto(`/learn/title/?id=${themeId}`);
  await page
    .getByRole("button", { name: "Take the Quiz", exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: "Continue learning" }),
  ).toBeVisible();
  await page.evaluate(
    (url) => window.history.pushState(null, "", url),
    `/learn/title/?id=${nextId}`,
  );
  await expect(
    page.getByRole("heading", { name: "Second synthetic title", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Continue learning" }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Take the Quiz", exact: true })
    .click();
  await expect(
    page.getByRole("link", { name: "Sign in / account", exact: true }),
  ).toHaveAttribute(
    "href",
    `/account/?returnTo=${encodeURIComponent(`/learn/title/?id=${nextId}`)}`,
  );
});
