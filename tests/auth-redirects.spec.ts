import { test, expect } from "@playwright/test";

test("registration and recovery request the production HTTPS account callback", async ({
  page,
  baseURL,
}) => {
  const origin = "https://buildwithikram.co.uk";
  const callback = `${origin}/account/`;
  // Serve the local export under its production origin without visiting the live site.
  await page.route(`${origin}/**`, async (route) => {
    const requested = new URL(route.request().url());
    const response = await route.fetch({
      url: new URL(requested.pathname + requested.search, baseURL).href,
    });
    await route.fulfill({ response });
  });
  // No accounts are created and no email is delivered by this test.
  await page.route("**/auth/v1/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        headers: {
          "access-control-allow-origin": origin,
          "access-control-allow-headers": "*",
          "access-control-allow-methods": "POST, GET, OPTIONS",
        },
      });
      return;
    }
    await route.fulfill({ json: {} });
  });
  await page.goto(callback);
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Email", { exact: true }).fill("redirect@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Local-register-123!");
  const registration = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/auth/v1/signup",
  );
  await page.getByRole("button", { name: "Register", exact: true }).click();
  expect(
    new URL((await registration).url()).searchParams.get("redirect_to"),
  ).toBe(callback);
  await expect(
    page.getByText(
      "Check your email to verify your account before signing in.",
    ),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Forgot password?", exact: true })
    .click();
  await page.getByLabel("Email", { exact: true }).fill("redirect@example.test");
  const recovery = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/auth/v1/recover",
  );
  await page.getByRole("button", { name: "Send recovery email" }).click();
  expect(new URL((await recovery).url()).searchParams.get("redirect_to")).toBe(
    callback,
  );
  await expect(
    page.getByText("If an account exists, a recovery email will arrive."),
  ).toBeVisible();
});
