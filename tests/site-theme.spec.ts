import { test, expect } from "@playwright/test";

const publicRoutes = [
  "/",
  "/learn/",
  "/challenges/",
  "/blog/",
  "/videos/",
  "/projects/",
  "/about/",
  "/contact/",
  "/privacy/",
  "/business/",
  "/solutions/",
  "/results-as-a-service/",
  "/demonstrations/enquiry-workflow/",
];

test("Clear Blue is consistent across public routes", async ({ page }) => {
  for (const route of publicRoutes) {
    await page.goto(route);
    await expect(page.locator(".clear-blue-site")).toHaveCount(1);
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );
    await expect(page.locator("body")).toHaveCSS("color", "rgb(17, 27, 53)");
    await expect(page.locator(".nav-wrap")).toHaveCSS("height", "88px");
    if (await page.locator(".page-intro").count()) {
      await expect(page.locator(".page-intro")).toHaveCSS(
        "background-color",
        "rgb(239, 245, 255)",
      );
      await expect(page.locator(".page-intro .eyebrow")).toHaveCount(0);
      await expect(page.locator(".page-intro > h1")).toBeVisible();
    }
  }
});

test("admin keeps its original theme after client navigation and browser history", async ({
  page,
}) => {
  await page.goto("/admin/");
  await expect(page.locator(".admin-theme")).toHaveCount(1);
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(250, 250, 247)",
  );
  await page
    .getByRole("link", { name: "BuildWithIkram home", exact: true })
    .click();
  await expect(page.locator(".clear-blue-site")).toHaveCount(1);
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await page.goBack();
  await expect(page.locator(".admin-theme")).toHaveCount(1);
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(250, 250, 247)",
  );
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toHaveCSS("background-color", "rgb(38, 86, 187)");
});

test("public and admin themes are present in exported HTML without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: "http://127.0.0.1:3002",
  });
  try {
    const page = await context.newPage();
    await page.goto("/about/");
    await expect(page.locator(".clear-blue-site")).toHaveCount(1);
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(255, 255, 255)",
    );
    await page.goto("/admin/");
    await expect(page.locator(".admin-theme")).toHaveCount(1);
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      "rgb(250, 250, 247)",
    );
  } finally {
    await context.close();
  }
});
