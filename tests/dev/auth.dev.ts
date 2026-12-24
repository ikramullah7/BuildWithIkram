import { test, expect } from "@playwright/test";

for (const host of ["127.0.0.1", "localhost"]) {
  test(`development sign-in and admin access work on ${host}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("websocket", (socket) =>
      socket.on("socketerror", (error) => errors.push(String(error))),
    );
    await page.goto(`http://${host}:3000/`);
    await page.getByRole("button", { name: "Account", exact: true }).click();
    await page
      .getByRole("navigation", { name: "Account options" })
      .getByRole("link", { name: "Sign in", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Checking your session…", { exact: true }),
    ).toHaveCount(0);
    await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByText("Signed in as admin@example.test."),
    ).toBeVisible();
    await page
      .getByRole("link", { name: "Open administration", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Courses", exact: true }),
    ).toBeVisible();
    // The owner opens /admin/ directly, with a session restored from storage.
    await page.goto(`http://${host}:3000/admin/`);
    await expect(
      page.getByRole("heading", { name: "Courses", exact: true }),
    ).toBeVisible();
    await page.locator(".admin-account-menu > summary").click();
    await page
      .getByRole("link", { name: "Account settings", exact: true })
      .click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
}

for (const host of ["127.0.0.1", "localhost"])
  test(`direct administrator sign-in opens the workspace on ${host}`, async ({
    page,
  }) => {
    await page.goto(`http://${host}:3000/admin/`);
    await expect(
      page.getByRole("heading", {
        name: "Sign in to administration",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.locator("main").getByRole("alert")).toHaveCount(0);
    await page.getByLabel("Email", { exact: true }).fill("admin@example.test");
    await page.getByLabel("Password", { exact: true }).fill("Local-demo-123!");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Courses", exact: true }),
    ).toBeVisible();
    await expect(page).toHaveURL(`http://${host}:3000/admin/`);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Courses", exact: true }),
    ).toBeVisible();
  });
