import { test, expect } from "@playwright/test";
import { signIn } from "./helpers/local";
test("question banks are searchable and quiz drafts survive cancelled navigation", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  await page.goto("/admin/?view=questions");
  await expect(
    page.getByRole("heading", { name: "Question banks", exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Search question banks", { exact: true })
    .fill("no synthetic bank matches");
  await expect(
    page.getByText(
      "No question banks found. Create a bank to start adding questions.",
      { exact: true },
    ),
  ).toBeVisible();
  await page.getByLabel("Search question banks", { exact: true }).fill("");
  await page
    .getByRole("link", {
      name: "Open bank: Linux foundations demonstration bank",
      exact: true,
    })
    .click();
  await page
    .getByLabel("Search questions", { exact: true })
    .fill("no question matches");
  await expect(
    page.getByText("No questions match these filters.", { exact: true }),
  ).toBeVisible();
  await page.goto(
    "/admin/?view=lesson&course=20000000-0000-0000-0000-000000000001&lesson=40000000-0000-0000-0000-000000000001&tab=quiz",
  );
  const count = page.getByLabel("Questions per attempt", { exact: true });
  await expect(count).toHaveValue("10");
  await count.fill("7");
  page.once("dialog", (d) => d.dismiss());
  await page
    .getByRole("navigation", { name: "Administration sections" })
    .getByRole("link", { name: "Courses", exact: true })
    .click();
  await expect(count).toHaveValue("7");
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("navigation", { name: "Lesson sections" })
    .getByRole("link", { name: "1. Content", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Lesson sections" })
    .getByRole("link", { name: "3. Quiz", exact: true })
    .click();
  await expect(count).toHaveValue("10");
});

test("quiz settings retain a configured topic when its published pool is depleted", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  await page.route("**/rest/v1/rpc/admin_state", async (route) => {
    const response = await route.fetch();
    const state = await response.json();
    state.questions = state.questions.filter(
      (q: { topic: string }) => q.topic !== "installation",
    );
    await route.fulfill({ response, json: state });
  });
  await page.goto(
    "/admin/?view=lesson&course=20000000-0000-0000-0000-000000000001&lesson=40000000-0000-0000-0000-000000000001&tab=quiz",
  );
  await expect(
    page.getByRole("spinbutton", {
      name: "Minimum installation questions",
      exact: true,
    }),
  ).toHaveValue("3");
  await expect(
    page.getByText("installation (0 available)", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Save quiz configuration", exact: true })
    .click();
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    "Publish enough questions for the total and each topic minimum.",
  );
});
