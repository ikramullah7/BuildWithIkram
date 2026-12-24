import { test, expect } from "@playwright/test";
import { signIn, database } from "./helpers/local";

test("admin starts with a course list and keeps course details separate", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  await page.goto("/admin/");
  await expect(
    page.getByRole("heading", { name: "Courses", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Course title", { exact: true })).toHaveCount(0);
  await expect(page.getByLabel("Module title", { exact: true })).toHaveCount(0);
  await page
    .getByRole("link", {
      name: "Linux foundations: local demonstration",
      exact: true,
    })
    .click();
  await page
    .getByRole("link", { name: "Edit course details", exact: true })
    .click();
  await expect(page.getByLabel("Course title", { exact: true })).toHaveValue(
    "Linux foundations: local demonstration",
  );
  await expect(page.getByLabel("Module title", { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel("Course title", { exact: true })).toBeVisible();
});

test("creating a course opens its own workspace and protects unsaved details", async ({
  page,
}) => {
  const title = `Workspace course ${Date.now()}`;
  const db = database();
  await db.connect();
  try {
    await signIn(page, "admin@example.test");
    await page.goto("/admin/");
    await page
      .getByRole("link", { name: "Create course", exact: true })
      .click();
    await page.getByLabel("Course title", { exact: true }).fill(title);
    await page
      .getByRole("textbox", { name: "Course description", exact: true })
      .fill("Synthetic workspace test.");
    page.once("dialog", (dialog) => dialog.dismiss());
    await page
      .getByRole("navigation", { name: "Administration sections" })
      .getByRole("link", { name: "Courses", exact: true })
      .click();
    await expect(page.getByLabel("Course title", { exact: true })).toHaveValue(
      title,
    );
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Titles", exact: true }),
    ).toBeVisible();
  } finally {
    await db.query("delete from public.courses where title=$1", [title]);
    await db.end();
  }
});

test("course edits survive cancelled global and browser-back navigation", async ({
  page,
}) => {
  await signIn(page, "admin@example.test");
  await page.goto("/admin/");
  await page
    .getByRole("link", {
      name: "Linux foundations: local demonstration",
      exact: true,
    })
    .click();
  await page
    .getByRole("link", { name: "Edit course details", exact: true })
    .click();
  await page
    .getByLabel("Course title", { exact: true })
    .fill("Unsaved course introduction");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Learn", exact: true })
    .click();
  await expect(page.getByLabel("Course title", { exact: true })).toHaveValue(
    "Unsaved course introduction",
  );
  const editingUrl = page.url();
  const cancelledBack = page
    .waitForEvent("dialog")
    .then((dialog) => dialog.dismiss());
  await page.evaluate(() => history.back());
  await cancelledBack;
  await expect(page).toHaveURL(editingUrl);
  await expect(page.getByLabel("Course title", { exact: true })).toHaveValue(
    "Unsaved course introduction",
  );
});

test("Back during publishing keeps the current workspace until the request finishes", async ({
  page,
}) => {
  const db = database();
  await db.connect();
  const course = (
    await db.query(
      "insert into public.courses(title,description,status,demonstration) values('Pending publication fixture','Local synthetic course','published',true) returning id",
    )
  ).rows[0].id;
  let release = () => {};
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  let received = false;
  try {
    await signIn(page, "admin@example.test");
    await page.goto(`/admin/?view=course&course=${course}&tab=details`);
    await page
      .getByRole("navigation", { name: "Course sections" })
      .getByRole("link", { name: "Publishing", exact: true })
      .click();
    await page.route("**/rest/v1/rpc/admin_publish", async (route) => {
      const response = await route.fetch();
      received = true;
      await blocked;
      await route.fulfill({ response });
    });
    await expect(
      page.getByRole("heading", { name: "Course publishing", exact: true }),
    ).toBeVisible();
    const url = page.url();
    await page
      .getByRole("button", { name: "Unpublish course", exact: true })
      .click();
    await expect.poll(() => received).toBe(true);
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const navigation = (window as Window & { navigation?: EventTarget })
            .navigation;
          if (navigation)
            navigation.addEventListener(
              "navigate",
              () => requestAnimationFrame(() => resolve()),
              { once: true },
            );
          else setTimeout(resolve, 100);
          history.back();
        }),
    );
    await expect(page).toHaveURL(url);
    await expect(
      page.getByRole("heading", { name: "Course publishing", exact: true }),
    ).toBeVisible();
    release();
    await expect(
      page.getByText("Course unpublished.", { exact: true }),
    ).toBeVisible();
  } finally {
    release();
    await db.query("delete from public.courses where id=$1", [course]);
    await db.end();
  }
});

test("course CRUD is separate from its initially empty title list", async ({
  page,
}) => {
  const db = database();
  await db.connect();
  const name = `Course CRUD ${Date.now()}`;
  try {
    await signIn(page, "admin@example.test");
    await page.goto("/admin/?view=new-course");
    await page.getByLabel("Course title", { exact: true }).fill(name);
    await page
      .getByLabel("Course description", { exact: true })
      .fill("Synthetic course management check.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "No titles yet", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Create New Title", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Course sections" }),
    ).toHaveCount(0);
    await page
      .getByRole("link", { name: "Edit course details", exact: true })
      .click();
    await page
      .getByLabel("Course description", { exact: true })
      .fill("Updated course introduction.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      page.getByText("Updated course introduction.", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("navigation", { name: "Administration sections" })
      .getByRole("link", { name: "Courses", exact: true })
      .click();
    page.once("dialog", (d) => d.dismiss());
    await page
      .getByRole("button", { name: `Delete course ${name}`, exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: `Delete course ${name}`, exact: true }),
    ).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", { name: `Delete course ${name}`, exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: `Delete course ${name}`, exact: true }),
    ).toHaveCount(0);
    expect(
      (await db.query("select 1 from public.courses where title=$1", [name]))
        .rowCount,
    ).toBe(0);
  } finally {
    await db.query("delete from public.courses where title=$1", [name]);
    await db.end();
  }
});
