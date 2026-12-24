import { test, expect } from "@playwright/test";
import { signIn } from "./helpers/local";

test("activity reset requires confirmation, retains history on failure and clears all filters on success", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  const event = {
    id: "90000000-0000-0000-0000-000000000001",
    action: "save_course",
    target_id: "20000000-0000-0000-0000-000000000001",
    created_at: "2026-12-21T00:00:00Z",
    details: {},
  };
  let cleared = false,
    calls = 0,
    fail = true;
  await page.route("**/rest/v1/rpc/admin_state", async (route) => {
    const response = await route.fetch();
    const state = await response.json();
    await route.fulfill({
      response,
      json: { ...state, audit: cleared ? [] : [event] },
    });
  });
  await page.route("**/rest/v1/rpc/admin_reset_activity", async (route) => {
    calls++;
    expect(route.request().postDataJSON()).toEqual({ confirmed: true });
    if (fail)
      return route.fulfill({
        status: 503,
        json: { message: "Synthetic reset failure" },
      });
    cleared = true;
    return route.fulfill({ json: 205 });
  });
  await page.goto("/admin/?view=activity");
  await expect(
    page.getByRole("heading", { name: "save course", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Account deletion requests",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.getByLabel("Search activity", { exact: true }).fill("not-visible");
  page.once("dialog", (d) => d.dismiss());
  await page
    .getByRole("button", { name: "Reset activity", exact: true })
    .click();
  expect(calls).toBe(0);
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Reset activity", exact: true })
    .click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Synthetic reset failure",
  );
  await page.getByLabel("Search activity", { exact: true }).fill("");
  await expect(
    page.getByRole("heading", { name: "save course", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Search activity", { exact: true }).fill("hidden");
  await page
    .getByLabel("Activity type", { exact: true })
    .selectOption("save_course");
  fail = false;
  page.once("dialog", (d) => d.accept());
  await page
    .getByRole("button", { name: "Reset activity", exact: true })
    .click();
  await expect(
    page.getByText("All activity has been cleared.", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "No activity yet. New administrator changes will appear here.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByLabel("Search activity", { exact: true })).toHaveValue(
    "",
  );
  await expect(page.getByLabel("Activity type", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    page.getByRole("button", { name: "Reset activity", exact: true }),
  ).toBeDisabled();
  expect(calls).toBe(2);
});
