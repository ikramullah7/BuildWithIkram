import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { signIn, operator, database } from "./helpers/local";

for (const width of [375, 768, 1280, 1440])
  test(`learning screens are accessible and fit ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn(page, "admin@example.test");
    for (const route of [
      "/learn/",
      "/learn/course/?id=20000000-0000-0000-0000-000000000001",
      "/learn/lesson/?id=40000000-0000-0000-0000-000000000001",
      "/dashboard/",
      "/account/",
      "/admin/",
    ]) {
      await page.goto(route);
      await expect(page.locator("main h1")).toBeVisible();
      if (route === "/admin/")
        await expect(
          page.getByRole("heading", { name: "Courses", exact: true }),
        ).toBeVisible();
      if (route.includes("/lesson/"))
        await expect(
          page.getByRole("heading", {
            name: "Installing Linux on Windows",
            exact: true,
          }),
        ).toBeVisible();
      if (route.includes("/course/"))
        await expect(
          page.getByRole("button", { name: "Enrol in this course" }),
        ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        route,
      ).toBe(true);
      expect(
        (
          await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
            .analyze()
        ).violations,
        route,
      ).toEqual([]);
    }
  });

test("safe Markdown, automatic mocked video loading and mobile keyboard practical journey", async ({
  page,
}) => {
  const email = `keyboard-${Date.now()}@example.test`;
  const user = await operator.auth.admin.createUser({
    email,
    password: "Local-demo-123!",
    email_confirm: true,
  });
  expect(user.error).toBeNull();
  const uid = user.data.user!.id;
  const db = database();
  await db.connect();
  let course = "",
    lesson = "";
  try {
    course = (
      await db.query(
        "insert into public.courses(title,description,status,demonstration) values('Local safety fixture','Synthetic browser-only fixture','published',true) returning id",
      )
    ).rows[0].id;
    const moduleId = (
      await db.query(
        "insert into public.modules(course_id,title) values($1,'Local keyboard module') returning id",
        [course],
      )
    ).rows[0].id;
    const body =
      '## Safe instructions\n\n<script>window.unsafeLearningScript = true</script>\n\n[Unsafe link](javascript:alert(1))\n\n[Reference](https://example.test/reference)\n\n<img src="https://example.test/track" onerror="alert(1)">\n\n```sh\npwd\n```';
    lesson = (
      await db.query(
        "insert into public.lessons(module_id,course_id,title,body,objectives,video_id,quiz_required,status) values($1,$2,'Local keyboard lesson',$3,'Test safe rendering','abcdefghijk',false,'published') returning id",
        [moduleId, course, body],
      )
    ).rows[0].id;
    await db.query(
      "insert into public.checklist_items(lesson_id,label) values($1,'I completed the keyboard practice.')",
      [lesson],
    );
    await db.query(
      "insert into public.enrolments(user_id,course_id) values($1,$2)",
      [uid, course],
    );
    await page.setViewportSize({ width: 375, height: 900 });
    await page.goto("/account/");
    await page.getByLabel("Email", { exact: true }).focus();
    await page.keyboard.type(email);
    await page.keyboard.press("Tab");
    await page.keyboard.type("Local-demo-123!");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Show password", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByText(`Signed in as ${email}.`)).toBeVisible();
    let videoRequests = 0;
    await page.route("https://www.youtube-nocookie.com/**", (route) => {
      videoRequests++;
      return route.fulfill({
        contentType: "text/html",
        body: "<p>Mocked video playback</p>",
      });
    });
    await page.goto(`/learn/lesson/?id=${lesson}`);
    await expect(
      page.getByRole("heading", { name: "Safe instructions" }),
    ).toBeVisible();
    await expect.poll(() => videoRequests).toBe(1);
    await expect(
      page.locator(".learning-markdown script,.learning-markdown img"),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() =>
        Object.prototype.hasOwnProperty.call(window, "unsafeLearningScript"),
      ),
    ).toBe(false);
    await expect(
      page.getByText("Unsafe link", { exact: true }),
    ).not.toHaveAttribute("href", /^javascript:/);
    await expect(
      page.getByRole("link", { name: "Reference", exact: true }),
    ).toHaveAttribute("rel", "noopener noreferrer");
    await expect(page.locator("iframe")).toBeVisible();
    await expect.poll(() => videoRequests).toBe(1);
    await page.getByLabel("I completed the keyboard practice.").focus();
    await page.keyboard.press("Space");
    await expect(
      page.getByText("Lesson completed.", { exact: false }),
    ).toBeVisible();
    await page.goto("/dashboard/");
    await expect(
      page.getByText("1 of 1 required lessons complete (100%)."),
    ).toBeVisible();
    await expect(
      page.getByText("Local keyboard module: Complete"),
    ).toBeVisible();
  } finally {
    await operator.auth.admin.deleteUser(uid);
    if (course)
      await db.query("delete from public.courses where id=$1", [course]);
    await db.end();
  }
});
