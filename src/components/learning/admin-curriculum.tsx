"use client";
import type { AdminActions } from "./admin";
import { Status } from "./admin";
import { adminUrl } from "@/lib/learning/admin-navigation";
import type { Course } from "@/lib/learning/types";
import type { AdminModule } from "@/lib/learning/admin-types";
import Link from "next/link";
export function AdminLink({
  actions,
  href,
  children,
  className,
  current,
}: {
  actions: AdminActions;
  href: string;
  children: React.ReactNode;
  className?: string;
  current?: boolean;
}) {
  return (
    <Link
      href={href}
      className={className}
      aria-current={current ? "page" : undefined}
      onClick={(e) => {
        e.preventDefault();
        actions.go(href);
      }}
    >
      {children}
    </Link>
  );
}
export function Curriculum({
  course,
  editModule,
  actions,
}: {
  course: Course;
  editModule: string;
  actions: AdminActions;
}) {
  const modules = actions.data.modules
    .filter((m) => m.course_id === course.id)
    .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
  const selected = modules.find((m) => m.id === editModule);
  const link = (href: string, label: string) => (
    <AdminLink actions={actions} href={href}>
      {label}
    </AdminLink>
  );
  async function move(
    kind: string,
    parent: string,
    ids: string[],
    index: number,
    offset: number,
  ) {
    const next = [...ids];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    await actions.mutate(
      "admin_reorder",
      { kind, parent, ordered: next },
      "Curriculum order saved.",
    );
  }
  return (
    <>
      <div className="admin-toolbar">
        <div>
          <h2>Curriculum</h2>
          <p>Organise modules and open a lesson to edit its content.</p>
        </div>
        {link(
          adminUrl("course", {
            course: course.id,
            tab: "curriculum",
            editModule: "new",
          }),
          "Add module",
        )}
      </div>
      {editModule && (selected || editModule === "new") && (
        <ModuleForm
          key={editModule}
          course={course}
          record={selected}
          actions={actions}
          count={modules.length}
        />
      )}
      {modules.length === 0 && !editModule && (
        <section className="admin-panel">
          <h3>Build your first module</h3>
          <p>A module groups related lessons into a clear milestone.</p>
          {link(
            adminUrl("course", {
              course: course.id,
              tab: "curriculum",
              editModule: "new",
            }),
            "Add your first module",
          )}
        </section>
      )}
      {modules.map((m, index) => {
        const lessons = actions.data.lessons
          .filter((l) => l.module_id === m.id)
          .sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
        return (
          <section
            key={m.id}
            className="admin-module"
            aria-label={`Module: ${m.title}`}
          >
            <details open>
              <summary>
                <span className="admin-module-number">{index + 1}</span>
                <strong>{m.title}</strong>
                <span>{lessons.length} lessons</span>
              </summary>
              <div className="admin-module-tools">
                {link(
                  adminUrl("course", {
                    course: course.id,
                    tab: "curriculum",
                    editModule: m.id,
                  }),
                  "Rename module",
                )}
                <button
                  type="button"
                  disabled={actions.busy || actions.dirty || index === 0}
                  aria-label={`Move up module ${m.title}`}
                  onClick={() =>
                    void move(
                      "modules",
                      course.id,
                      modules.map((x) => x.id),
                      index,
                      -1,
                    )
                  }
                >
                  Move up
                </button>
                <button
                  type="button"
                  disabled={
                    actions.busy ||
                    actions.dirty ||
                    index === modules.length - 1
                  }
                  aria-label={`Move down module ${m.title}`}
                  onClick={() =>
                    void move(
                      "modules",
                      course.id,
                      modules.map((x) => x.id),
                      index,
                      1,
                    )
                  }
                >
                  Move down
                </button>
              </div>
              {lessons.length ? (
                <ol className="admin-lesson-list">
                  {lessons.map((l, i) => (
                    <li key={l.id}>
                      <div>
                        <AdminLink
                          actions={actions}
                          href={adminUrl("lesson", {
                            course: course.id,
                            module: m.id,
                            lesson: l.id,
                            tab: "content",
                          })}
                        >
                          {l.title}
                        </AdminLink>
                        <p>
                          {l.required ? "Required" : "Optional"} ·{" "}
                          {l.quiz_required
                            ? "Quiz required"
                            : "Practical confirmation only"}
                        </p>
                      </div>
                      <Status status={l.status} />
                      <div className="admin-order">
                        <button
                          disabled={actions.busy || actions.dirty || i === 0}
                          aria-label={`Move lesson ${l.title} up`}
                          onClick={() =>
                            void move(
                              "lessons",
                              m.id,
                              lessons.map((x) => x.id),
                              i,
                              -1,
                            )
                          }
                        >
                          ↑
                        </button>
                        <button
                          disabled={
                            actions.busy ||
                            actions.dirty ||
                            i === lessons.length - 1
                          }
                          aria-label={`Move lesson ${l.title} down`}
                          onClick={() =>
                            void move(
                              "lessons",
                              m.id,
                              lessons.map((x) => x.id),
                              i,
                              1,
                            )
                          }
                        >
                          ↓
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="admin-empty">
                  No lessons yet. Add the first lesson to this module.
                </p>
              )}
              <div className="admin-module-footer">
                {link(
                  adminUrl("lesson", {
                    course: course.id,
                    module: m.id,
                    tab: "content",
                  }),
                  `Add lesson to ${m.title}`,
                )}
              </div>
            </details>
          </section>
        );
      })}
    </>
  );
}
function ModuleForm({
  course,
  record,
  actions,
  count,
}: {
  course: Course;
  record?: AdminModule;
  actions: AdminActions;
  count: number;
}) {
  const key = `module-${record?.id ?? course.id}`;
  const draft = actions.drafts[key] as string | undefined;
  return (
    <section className="admin-panel admin-module-form">
      <h3>{record ? "Rename module" : "New module"}</h3>
      <form
        className="learning-form"
        onChange={(e) => {
          actions.remember(
            key,
            String(new FormData(e.currentTarget).get("title") ?? ""),
          );
          actions.setDirty(true);
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          const title = String(new FormData(e.currentTarget).get("title"));
          const result = await actions.mutate(
            "admin_save_module",
            {
              payload: {
                id: record?.id,
                course_id: course.id,
                title,
                position:
                  record?.position ??
                  Math.max(
                    count,
                    ...actions.data.modules
                      .filter((m) => m.course_id === course.id)
                      .map((m) => m.position + 1),
                  ),
              },
            },
            "Module saved.",
          );
          if (result)
            actions.savedGo(
              adminUrl("course", { course: course.id, tab: "curriculum" }),
            );
        }}
      >
        <fieldset disabled={actions.busy} className="admin-fields">
          <legend className="sr-only">Module details</legend>
          <label>
            Module title
            <input
              name="title"
              required
              maxLength={200}
              defaultValue={draft ?? record?.title}
            />
          </label>
          <div className="learning-actions">
            <button className="button">Save module</button>
            <AdminLink
              actions={actions}
              href={adminUrl("course", {
                course: course.id,
                tab: "curriculum",
              })}
            >
              Cancel
            </AdminLink>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
