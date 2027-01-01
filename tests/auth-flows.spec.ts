import { test, expect, type APIRequestContext } from "@playwright/test";

async function emailLink(request: APIRequestContext, email: string) {
  let id = "";
  await expect
    .poll(
      async () => {
        const result = await request.get(
          "http://127.0.0.1:54324/api/v1/messages",
        );
        const inbox = await result.json();
        const message = inbox.messages.find(
          (m: { To: { Address: string }[] }) =>
            m.To.some((t) => t.Address === email),
        );
        id = message?.ID ?? "";
        return id;
      },
      { timeout: 20000 },
    )
    .not.toBe("");
  const message = await (
    await request.get(`http://127.0.0.1:54324/api/v1/message/${id}`)
  ).json();
  const link = String(message.Text).match(
    /https?:\/\/[^\s<>]+\/auth\/v1\/verify\?[^\s<>]+/,
  )?.[0];
  expect(link).toBeTruthy();
  return link!;
}

test("registration verifies via local email and password recovery changes the password", async ({
  page,
  request,
}) => {
  const email = `registration-${Date.now()}@example.test`;
  await page.goto("/account/");
  await expect(
    page.getByRole("button", { name: "Create an account", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Local-register-123!");
  await page.getByRole("button", { name: "Register", exact: true }).click();
  await expect(
    page.getByText(
      "Check your email to verify your account before signing in.",
    ),
  ).toBeVisible();
  const confirmationLink = await emailLink(request, email);
  const callback = new URL("/account/", page.url()).href;
  expect(new URL(confirmationLink).searchParams.get("redirect_to")).toBe(
    callback,
  );
  await page.goto(confirmationLink);
  await expect(page).toHaveURL(
    (url) => `${url.origin}${url.pathname}` === callback,
  );
  await expect(page.getByText(`Signed in as ${email}.`)).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  // Remove captured verification email so recovery lookup cannot select it.
  await request.delete("http://127.0.0.1:54324/api/v1/messages");
  await page
    .getByRole("button", { name: "Forgot password?", exact: true })
    .click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByRole("button", { name: "Send recovery email" }).click();
  await expect(
    page.getByText("If an account exists, a recovery email will arrive."),
  ).toBeVisible();
  const recoveryLink = await emailLink(request, email);
  expect(new URL(recoveryLink).searchParams.get("redirect_to")).toBe(callback);
  await page.goto(recoveryLink);
  await expect(page).toHaveURL(
    (url) => `${url.origin}${url.pathname}` === callback,
  );
  await expect(
    page.getByRole("heading", { name: "Set a new password" }),
  ).toBeVisible();
  await page
    .getByLabel("Password", { exact: true })
    .fill("Local-recovered-123!");
  await page
    .getByRole("button", { name: "Show password", exact: true })
    .click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page
    .getByRole("button", { name: "Hide password", exact: true })
    .click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "password",
  );
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByText("Password updated.")).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("Local-recovered-123!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText(`Signed in as ${email}.`)).toBeVisible();
});
