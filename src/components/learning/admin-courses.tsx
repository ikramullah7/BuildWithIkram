"use client";
import { useState } from "react";
import type { AdminActions } from "./admin";
import type { Course } from "@/lib/learning/types";
import { adminUrl } from "@/lib/learning/admin-navigation";
import { AdminLink } from "./admin-curriculum";

function CoursePublication({
  actions,
  course,
  named = false,
}: {
  actions: AdminActions;
  course: Course;
  named?: boolean;
}) {
  const published = course.status === "published";
  return (
    <button
      type="button"
      disabled={actions.busy}
      onClick={async () => {
        if (
          !window.confirm(
            published
              ? `Unpublish course “${course.title}”? Learners will lose access; their history will be retained.`
              : `Publish course “${course.title}”? Only individually published titles will be visible to learners.`,
          )
        )
          return;
        await actions.mutate(
          "admin_publish",
          { kind: "course", target: course.id, published: !published },
          published ? "Course unpublished." : "Course published.",
        );
      }}
    >
      {published ? "Unpublish course" : "Publish course"}
      {named && <span className="sr-only"> {course.title}</span>}
    </button>
  );
}

export function ManagedCourses({ actions }: { actions: AdminActions }) {
  const [search, setSearch] = useState("");
  const courses = actions.data.courses.filter((c) =>
    c.title.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="admin-toolbar">
        <p>Create a course, then add its titles in teaching order.</p>
        <AdminLink
          actions={actions}
          href={adminUrl("new-course")}
          className="button"
        >
          Create course
        </AdminLink>
      </div>
      {actions.data.courses.length > 0 && (
        <label className="admin-search">
          Search courses
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      )}
      <div className="admin-list">
        {courses.map((course) => (
          <article className="admin-list-row" key={course.id}>
            <div>
              <h2>
                <AdminLink
                  actions={actions}
                  href={adminUrl("course", { course: course.id })}
                >
                  {course.title}
                </AdminLink>
              </h2>
              <p>{course.description}</p>
              <p>
                <span
                  className={`admin-badge ${course.status === "published" ? "is-published" : ""}`}
                >
                  {course.status === "published" ? "Published" : "Draft"}
                </span>
              </p>
              <p>
                {
                  actions.data.titles.filter((t) => t.course_id === course.id)
                    .length
                }{" "}
                titles
              </p>
            </div>
            <div className="learning-actions">
              <CoursePublication actions={actions} course={course} named />
              <AdminLink
                actions={actions}
                href={adminUrl("edit-course", { course: course.id })}
              >
                Edit<span className="sr-only"> course {course.title}</span>
              </AdminLink>
              <button
                type="button"
                disabled={actions.busy}
                onClick={async () => {
                  if (
                    !window.confirm(
                      `Delete course “${course.title}” and all its titles and associated course data? This cannot be undone.`,
                    )
                  )
                    return;
                  await actions.mutate(
                    "admin_course_delete",
                    { target: course.id },
                    "Course deleted.",
                  );
                }}
              >
                Delete<span className="sr-only"> course {course.title}</span>
              </button>
            </div>
          </article>
        ))}
      </div>
      {courses.length === 0 && (
        <section className="admin-panel">
          <h2>{search ? "No matching courses" : "No courses yet"}</h2>
          <p>
            {search
              ? "Try another search."
              : "Create your first course to start adding titles, questions and challenges."}
          </p>
        </section>
      )}
    </>
  );
}

export function ManagedCourseForm({
  actions,
  course,
}: {
  actions: AdminActions;
  course?: Course;
}) {
  const key = `managed-course-${course?.id ?? "new"}`;
  const draft = actions.drafts[key] as
    { title: string; description: string } | undefined;
  return (
    <section className="admin-panel">
      <h2>{course ? "Course details" : "Course introduction"}</h2>
      <form
        className="learning-form"
        onChange={(e) => {
          const form = new FormData(e.currentTarget);
          actions.remember(key, {
            title: String(form.get("title")),
            description: String(form.get("description")),
          });
          actions.setDirty(true);
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const result = await actions.mutate<string>(
            "admin_save_course",
            {
              payload: {
                id: course?.id,
                title: String(form.get("title")).trim(),
                description: String(form.get("description")).trim(),
                demonstration: course?.demonstration ?? false,
              },
            },
            "Course saved.",
          );
          if (result)
            actions.savedGo(adminUrl("course", { course: result.value }));
        }}
      >
        <fieldset disabled={actions.busy} className="admin-fields">
          <legend className="sr-only">Course details</legend>
          <label>
            Course title
            <input
              name="title"
              required
              maxLength={200}
              pattern={".*\\S.*"}
              defaultValue={draft?.title ?? course?.title ?? ""}
            />
          </label>
          <div>
            <label htmlFor="managed-course-description">
              Course description
            </label>
            <textarea
              id="managed-course-description"
              name="description"
              required
              maxLength={10000}
              defaultValue={draft?.description ?? course?.description ?? ""}
            />
          </div>
          <div className="admin-savebar">
            <span>
              {actions.dirty
                ? "Unsaved changes"
                : "Manage the course introduction here."}
            </span>
            <div className="learning-actions">
              <button className="button" type="submit">
                {actions.busy ? "Saving…" : "Save"}
              </button>
              <button
                type="button"
                onClick={() =>
                  actions.go(
                    course
                      ? adminUrl("course", { course: course.id })
                      : adminUrl("courses"),
                  )
                }
              >
                Cancel
              </button>
            </div>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

export function ManagedTitles({
  actions,
  course,
}: {
  actions: AdminActions;
  course: Course;
}) {
  const titles = actions.data.titles
    .filter((t) => t.course_id === course.id)
    .sort((a, b) => a.position - b.position);
  return (
    <>
      <div className="admin-toolbar">
        <div>
          <h2>Titles</h2>
          <p>{course.description}</p>
          <p>
            Course: {course.status === "published" ? "Published" : "Draft"}.
            Titles are published individually.
          </p>
        </div>
        <AdminLink
          actions={actions}
          href={adminUrl("new-title", { course: course.id })}
          className="button"
        >
          Create New Title
        </AdminLink>
      </div>
      <div className="learning-actions">
        <CoursePublication actions={actions} course={course} />
      </div>
      <p>
        <AdminLink
          actions={actions}
          href={adminUrl("edit-course", { course: course.id })}
        >
          Edit course details
        </AdminLink>
      </p>
      {titles.length ? (
        <ol className="admin-title-list">
          {titles.map((t) => (
            <li key={t.id}>
              <div>
                <h3>
                  <AdminLink
                    actions={actions}
                    href={adminUrl("title", { course: course.id, title: t.id })}
                  >
                    {t.title}
                  </AdminLink>
                </h3>
                <p>
                  {t.status === "published" ? "Published" : "Draft"} ·{" "}
                  {t.question_count} questions · {t.challenge_count} practical
                  challenges
                </p>
              </div>
              <div className="learning-actions">
                <button
                  type="button"
                  disabled={actions.busy}
                  onClick={async () => {
                    const published = t.status !== "published";
                    if (
                      !window.confirm(
                        published
                          ? `Publish title “${t.title}”? It will be visible when its course is also published.`
                          : `Unpublish title “${t.title}”? Learners will lose access to this title; their history will be retained.`,
                      )
                    )
                      return;
                    await actions.mutate(
                      "admin_title_publish",
                      { target: t.id, published },
                      published ? "Title published." : "Title unpublished.",
                    );
                  }}
                >
                  {t.status === "published"
                    ? "Unpublish title"
                    : "Publish title"}
                  <span className="sr-only"> {t.title}</span>
                </button>
                <AdminLink
                  actions={actions}
                  href={adminUrl("edit-title", {
                    course: course.id,
                    title: t.id,
                  })}
                >
                  Edit<span className="sr-only"> title {t.title}</span>
                </AdminLink>
                <button
                  type="button"
                  disabled={actions.busy}
                  onClick={async () => {
                    if (
                      !window.confirm(
                        `Delete title “${t.title}” and its questions and challenges? This cannot be undone.`,
                      )
                    )
                      return;
                    await actions.mutate(
                      "admin_title_delete",
                      { target: t.id },
                      "Title deleted.",
                    );
                  }}
                >
                  Delete<span className="sr-only"> title {t.title}</span>
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <section className="admin-panel">
          <h3>No titles yet</h3>
          <p>
            Create the first title to add a video, quiz questions and practical
            challenges. New titles appear at the end of this list.
          </p>
        </section>
      )}
    </>
  );
}
