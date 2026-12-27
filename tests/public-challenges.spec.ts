import { test, expect } from "@playwright/test";
import { portalFixture } from "./helpers/portal";

test("anonymous discovery follows real admin publication without exposing solutions", async ({
  page,
}) => {
  const fixture = await portalFixture();
  const entry = page.locator(
    `.home-challenge-list a[href="/learn/title/?id=${fixture.title}"]`,
  );
  const publish = async (fn: string, published: boolean) => {
    await fixture.db.query("begin");
    try {
      await fixture.db.query(
        "select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000003',true)",
      );
      await fixture.db.query(`select public.${fn}($1,$2)`, [
        fn === "admin_title_publish" ? fixture.title : fixture.course,
        published,
      ]);
      await fixture.db.query("commit");
    } catch (error) {
      await fixture.db.query("rollback");
      throw error;
    }
  };
  const reload = async (expected: number, coursePublished = true) => {
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/rpc/published_challenges"),
    );
    const courseResponse = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/rest/v1/courses",
    );
    await page.reload();
    const courseResult = await courseResponse;
    expect(courseResult.ok()).toBe(true);
    const courseData = await courseResult.json();
    expect(
      courseData.some((c: { id: string }) => c.id === fixture.course),
    ).toBe(coursePublished);
    const result = await response;
    expect(result.ok()).toBe(true);
    const data = await result.json();
    expect(
      data.filter((c: { title_id: string }) => c.title_id === fixture.title),
    ).toHaveLength(expected);
    await expect(entry).toHaveCount(expected ? 1 : 0);
  };
  try {
    // Order only this temporary synthetic course first; never alter owner content.
    await fixture.db.query(
      "update public.courses set created_at='1900-01-01' where id=$1",
      [fixture.course],
    );
    const response = page.waitForResponse((r) =>
      r.url().endsWith("/rpc/published_challenges"),
    );
    await page.goto("/");
    const payload = await (await response).json();
    expect(
      payload.filter((c: { title_id: string }) => c.title_id === fixture.title),
    ).toHaveLength(4);
    for (const challenge of payload) {
      expect(challenge).not.toHaveProperty("solution");
      expect(challenge).not.toHaveProperty("instructions");
      expect(challenge).not.toHaveProperty("expected_outcomes");
    }
    await expect(entry).toHaveCount(1);
    const courseLink = page.locator(
      `a[href="/learn/course/?id=${fixture.course}"]`,
    );
    await expect(courseLink).toBeVisible();
    await publish("admin_title_publish", false);
    await reload(0);
    await publish("admin_title_publish", true);
    await reload(4);
    await publish("admin_portal_publish", false);
    await reload(0, false);
    await expect(
      page
        .getByRole("region", { name: "Published courses" })
        .getByText("Loading published courses…"),
    ).toHaveCount(0);
    await expect(courseLink).toHaveCount(0);
  } finally {
    await fixture.cleanup();
  }
});
