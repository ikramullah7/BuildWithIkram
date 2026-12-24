import { test, expect } from "@playwright/test";
import { signIn } from "./helpers/local";
import { portalFixture } from "./helpers/portal";
test("practical selection persists and solution is fetched only after completion and explicit reveal", async ({
  page,
}) => {
  const fixture = await portalFixture();
  try {
    await signIn(page, "learner-a@example.test");
    await page.goto(`/learn/title/?id=${fixture.title}`);
    await page
      .getByRole("button", {
        name: "Take the Practical Challenge",
        exact: true,
      })
      .click();
    const links = page.locator(".portal-title-list h3 a");
    await expect(links.first()).toBeVisible();
    const assigned = await links.allTextContents();
    expect([3, 4]).toContain(assigned.length);
    const assignmentUrl = page.url();
    await page.reload();
    await expect(page.locator(".portal-title-list h3 a")).toHaveText(assigned);
    await page.locator(".portal-title-list h3 a").first().click();
    await expect(
      page.getByRole("button", { name: "Reveal Solution", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("region", { name: "Challenge solution" }),
    ).toHaveCount(0);
    const completeResponse = page.waitForResponse((r) =>
      r.url().endsWith("/rpc/portal_complete_challenge"),
    );
    await page
      .getByLabel("I have completed this challenge", { exact: true })
      .check();
    await expect(
      page.getByRole("button", { name: "Reveal Solution", exact: true }),
    ).toBeEnabled();
    const result = await (await completeResponse).json();
    for (const c of result.challenges) expect(c).not.toHaveProperty("solution");
    await expect(
      page.getByRole("region", { name: "Challenge solution" }),
    ).toHaveCount(0);
    await page
      .getByRole("button", { name: "Reveal Solution", exact: true })
      .click();
    await expect(
      page.getByRole("region", { name: "Challenge solution" }),
    ).toContainText("Solution");
    const detailUrl = page.url();
    await page.reload();
    await expect(
      page.getByLabel("I have completed this challenge", { exact: true }),
    ).toBeChecked();
    await expect(
      page.getByRole("region", { name: "Challenge solution" }),
    ).toHaveCount(0);
    await page.goto(assignmentUrl);
    await expect(page.locator(".portal-title-list h3 a")).toHaveText(assigned);
    await page.goto(detailUrl);
    await page
      .getByLabel("I have completed this challenge", { exact: true })
      .uncheck();
    await expect(
      page.getByRole("button", { name: "Reveal Solution", exact: true }),
    ).toBeDisabled();
  } finally {
    await fixture.cleanup();
  }
});
