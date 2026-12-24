"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { learningClient, rpc } from "@/lib/learning/client";
import type { AdminState } from "@/lib/learning/admin-types";
import type { Course } from "@/lib/learning/types";
import { adminUrl } from "@/lib/learning/admin-navigation";
import { useAdminGuard } from "./admin-guard";
import { Activity, LearnerList, LearnerWorkspace } from "./admin-people";
import {
  ManagedCourses,
  ManagedCourseForm,
  ManagedTitles,
} from "./admin-courses";
import { TitleReview } from "./admin-title-review";
import { TitleEditor, TitleRecord } from "./admin-title-editor";
import { Curriculum } from "./admin-curriculum";
import { LessonWorkspace } from "./admin-lesson";
import {
  QuestionLibrary,
  BankEditor,
  QuestionWorkspace,
} from "./admin-questions";

export type AdminActions = {
  dirty: boolean;
  drafts: Record<string, unknown>;
  remember: (key: string, value: unknown) => void;
  data: AdminState;
  busy: boolean;
  go: (href: string) => void;
  setDirty: (value: boolean) => void;
  savedGo: (href: string) => void;
  mutate: <T>(
    name: string,
    args: Record<string, unknown>,
    message: string,
  ) => Promise<{ value: T } | null>;
};
export function Status({ status }: { status: string }) {
  return (
    <span
      className={`admin-badge ${status === "published" ? "is-published" : ""}`}
    >
      {status === "published"
        ? "Published"
        : status === "retired"
          ? "Retired"
          : "Draft"}
    </span>
  );
}
export function AdminWorkspace({
  onRequireSignIn,
}: {
  onRequireSignIn: () => void;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const view = params.get("view") ?? "courses",
    courseId = params.get("course") ?? "";
  const [data, setData] = useState<AdminState | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, unknown>>({});
  const [draftRevision, setDraftRevision] = useState(0);
  const clearDrafts = useCallback(() => {
    setDrafts({});
    setDraftRevision((v) => v + 1);
  }, []);
  const { dirty, setDirty, busyRef, allow, begin } = useAdminGuard(clearDrafts);
  const epoch = useRef(0);
  const accessRequest = useRef<{ cancel: () => void } | null>(null);
  const invalidate = useCallback(() => {
    epoch.current += 1;
    accessRequest.current?.cancel();
    accessRequest.current = null;
  }, []);
  const load = useCallback(async () => {
    const current = ++epoch.current;
    accessRequest.current?.cancel();
    const controller = new AbortController();
    setError("");
    const deadline = setTimeout(() => {
      if (current !== epoch.current) return;
      epoch.current += 1;
      controller.abort();
      setData(null);
      setError(
        "The administrator access check took too long. Try again, or open your account to check your sign-in.",
      );
    }, 12_000);
    const operation = {
      cancel: () => {
        clearTimeout(deadline);
        controller.abort();
      },
    };
    accessRequest.current = operation;
    try {
      const fresh = await rpc<AdminState>("admin_state", {}, controller.signal);
      if (current === epoch.current) {
        setData(fresh);
        setError("");
      }
    } catch (e) {
      if (current === epoch.current) {
        setData(null);
        if (
          e instanceof Error &&
          (e.message === "Sign in to continue learning." ||
            e.message ===
              "Your session has expired. Sign in again to continue.")
        ) {
          onRequireSignIn();
        } else
          setError(
            e instanceof Error
              ? e.message
              : "Unable to load administration. Try again.",
          );
      }
    } finally {
      clearTimeout(deadline);
      if (accessRequest.current === operation) accessRequest.current = null;
    }
  }, [onRequireSignIn]);
  useEffect(() => {
    void Promise.resolve().then(load);
    const subscription = learningClient()?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        invalidate();
        setData(null);
        clearDrafts();
        busyRef.current = false;
        setBusy(false);
        setDirty(false);
        setError("Your session has ended. Sign in again to continue.");
      }
    });
    return () => {
      invalidate();
      subscription?.data.subscription.unsubscribe();
    };
  }, [load, invalidate, busyRef, setDirty, clearDrafts]);
  function go(href: string) {
    if (!allow()) return;
    setMessage("");
    setError("");

    router.push(href);
  }
  async function mutate<T>(
    name: string,
    args: Record<string, unknown>,
    success: string,
  ): Promise<{ value: T } | null> {
    if (!begin()) return null;
    const current = epoch.current;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const value = await rpc<T>(name, args);
      const fresh = await rpc<AdminState>("admin_state");
      if (current !== epoch.current) return null;
      setData(fresh);
      setDirty(false);
      clearDrafts();
      setMessage(success);
      return { value };
    } catch (e) {
      if (current === epoch.current)
        setError(
          e instanceof Error
            ? e.message
            : "Unable to save. Your changes have been kept.",
        );
      return null;
    } finally {
      if (current === epoch.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }
  const link = (href: string, label: ReactNode, active = false) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={(event) => {
        event.preventDefault();
        go(href);
      }}
    >
      {label}
    </Link>
  );
  if (!data) {
    const denied = error === "Administrator permission required";
    return (
      <section className="container admin-entry">
        <div className="admin-entry-intro">
          <p className="eyebrow">Learning administration</p>
          <h1>
            {denied
              ? "Administrator access required"
              : error
                ? "Unable to open administration"
                : "Opening administration"}
          </h1>
        </div>
        <div className="admin-entry-panel">
          {denied ? (
            <>
              <p role="alert">
                This account does not have administrator access.
              </p>
              <p>
                Use an administrator account to manage courses, lessons and
                questions.
              </p>
              <div className="learning-actions">
                <button
                  className="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const result = await learningClient()!.auth.signOut({
                        scope: "local",
                      });
                      if (result.error) throw result.error;
                      onRequireSignIn();
                    } catch {
                      setError(
                        "Unable to sign out. Open your account and try again.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Use another account
                </button>
                <Link className="text-link" href="/dashboard/">
                  Learner dashboard
                </Link>
              </div>
            </>
          ) : error ? (
            <>
              <p role="alert">{error}</p>
              <div className="learning-actions">
                <button className="button" onClick={() => void load()}>
                  Try again
                </button>
                <Link className="text-link" href="/account/">
                  Open your account
                </Link>
              </div>
            </>
          ) : (
            <p role="status">Checking administrator access…</p>
          )}
        </div>
      </section>
    );
  }
  const course = data.courses.find((c) => c.id === courseId);
  const tab = params.get("tab") ?? "curriculum";
  const actions: AdminActions = {
    dirty,
    drafts,
    remember: (key, value) =>
      setDrafts((previous) => ({ ...previous, [key]: value })),
    data,
    busy,
    go,
    setDirty,
    savedGo: (href) => {
      setDirty(false);
      router.push(href);
    },
    mutate,
  };
  const section = [
    "course",
    "new-course",
    "edit-course",
    "title",
    "new-title",
    "edit-title",
    "lesson",
  ].includes(view)
    ? "courses"
    : ["bank", "question"].includes(view)
      ? "questions"
      : view === "learner"
        ? "learners"
        : view;
  const bank = data.banks.find(
    (b) =>
      b.id === params.get("bank") && (!courseId || b.course_id === courseId),
  );
  const question = data.questions.find(
    (q) => q.id === params.get("question") && q.bank_id === bank?.id,
  );
  return (
    <div className="container admin-shell">
      <aside className="admin-sidebar">
        <p className="eyebrow">Administration</p>
        <nav aria-label="Administration sections">
          {link(adminUrl("courses"), "Courses", section === "courses")}
          {link(adminUrl("activity"), "Activity", section === "activity")}
        </nav>
        <div className="admin-sidebar-footer">
          <details
            className="admin-account-menu"
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary>Account</summary>
            <nav aria-label="Administrator account">
              {link("/account/", "Account settings")}
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (!allow() || !begin()) return;
                  const current = epoch.current;
                  setBusy(true);
                  setError("");
                  try {
                    const result = await learningClient()!.auth.signOut({
                      scope: "local",
                    });
                    if (result.error) throw result.error;
                    onRequireSignIn();
                  } catch {
                    if (current === epoch.current)
                      setError(
                        "Unable to sign out. Check your connection and try again.",
                      );
                  } finally {
                    if (current === epoch.current) {
                      busyRef.current = false;
                      setBusy(false);
                    }
                  }
                }}
              >
                {busy ? "Please wait…" : "Sign out"}
              </button>
            </nav>
          </details>
        </div>
      </aside>
      <div className="admin-main" aria-busy={busy}>
        <header className="admin-heading">
          <div>
            <p className="admin-breadcrumb">
              {link(adminUrl("courses"), "Administration")}{" "}
              {course && <> / {course.title}</>}
            </p>
            <h1>
              {view === "courses"
                ? "Courses"
                : view === "new-course"
                  ? "Create a course"
                  : view === "edit-course"
                    ? "Edit course"
                    : ["new-title", "edit-title", "title"].includes(view)
                      ? view === "new-title"
                        ? "Create New Title"
                        : view === "edit-title"
                          ? "Edit title"
                          : (data.titles.find(
                              (t) =>
                                t.id === params.get("title") &&
                                t.course_id === courseId,
                            )?.title ?? "Title unavailable")
                      : view === "course"
                        ? (course?.title ?? "Course unavailable")
                        : view === "lesson"
                          ? "Lesson editor"
                          : ["questions", "bank", "question"].includes(view)
                            ? "Questions & quizzes"
                            : ["learners", "learner"].includes(view)
                              ? "Learners"
                              : view === "activity"
                                ? "Activity"
                                : "Workspace unavailable"}
            </h1>
          </div>
          {course && <Status status={course.status} />}
        </header>
        {error && (
          <p className="admin-alert" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="admin-feedback" role="status">
            {message}
          </p>
        )}
        {view === "courses" && <ManagedCourses actions={actions} />}
        {view === "new-course" && (
          <ManagedCourseForm key={`new-${draftRevision}`} actions={actions} />
        )}
        {view === "edit-course" &&
          (course ? (
            <ManagedCourseForm
              key={`${course.id}-${draftRevision}`}
              course={course}
              actions={actions}
            />
          ) : (
            <p>Course unavailable.</p>
          ))}
        {view === "title" &&
          (course &&
          data.titles.some(
            (t) => t.id === params.get("title") && t.course_id === course.id,
          ) ? (
            <TitleRecord
              key={`${params.get("title")}-${draftRevision}`}
              id={params.get("title")!}
              courseId={course.id}
            >
              {(record) => (
                <TitleReview
                  actions={actions}
                  record={record}
                  tab={params.get("tab") ?? "quiz"}
                />
              )}
            </TitleRecord>
          ) : (
            <p>Title unavailable in this course.</p>
          ))}
        {view === "new-title" &&
          (course ? (
            <TitleEditor
              key={`new-title-${course.id}-${draftRevision}`}
              actions={actions}
              courseId={course.id}
            />
          ) : (
            <p>Course unavailable.</p>
          ))}
        {view === "edit-title" &&
          (course &&
          data.titles.some(
            (t) => t.id === params.get("title") && t.course_id === course.id,
          ) ? (
            <TitleRecord
              key={`${params.get("title")}-${draftRevision}`}
              id={params.get("title")!}
              courseId={course.id}
            >
              {(record) => (
                <TitleEditor
                  actions={actions}
                  courseId={course.id}
                  record={record}
                />
              )}
            </TitleRecord>
          ) : (
            <p>Title unavailable in this course.</p>
          ))}
        {view === "course" &&
          !params.get("tab") &&
          (course ? (
            <ManagedTitles course={course} actions={actions} />
          ) : (
            <p>Course unavailable.</p>
          ))}
        {view === "course" &&
          params.get("tab") &&
          (course ? (
            <>
              <nav className="admin-tabs" aria-label="Course sections">
                {["details", "curriculum", "publishing"].map((t) => (
                  <span key={t}>
                    {link(
                      adminUrl("course", { course: course.id, tab: t }),
                      t[0].toUpperCase() + t.slice(1),
                      tab === t,
                    )}
                  </span>
                ))}
              </nav>
              {tab === "details" ? (
                <CourseDetails
                  key={`${course.id}-${draftRevision}`}
                  course={course}
                  actions={actions}
                />
              ) : tab === "publishing" ? (
                <CoursePublishing course={course} actions={actions} />
              ) : (
                <Curriculum
                  key={draftRevision}
                  course={course}
                  editModule={params.get("editModule") ?? ""}
                  actions={actions}
                />
              )}
            </>
          ) : (
            <p>
              That course is unavailable. Return to Courses and choose an
              existing course.
            </p>
          ))}
        {view === "lesson" &&
          (course &&
          (!params.get("lesson") ||
            data.lessons.some(
              (l) => l.id === params.get("lesson") && l.course_id === courseId,
            )) ? (
            <LessonWorkspace
              key={`${params.get("lesson") ?? params.get("module") ?? "new"}-${params.get("tab") ?? "content"}-${draftRevision}`}
              actions={actions}
              courseId={courseId}
              moduleId={
                data.lessons.find((l) => l.id === params.get("lesson"))
                  ?.module_id ??
                params.get("module") ??
                ""
              }
              lesson={data.lessons.find(
                (l) =>
                  l.id === params.get("lesson") && l.course_id === courseId,
              )}
              tab={params.get("tab") ?? "content"}
            />
          ) : (
            <p>
              That lesson is unavailable. Return to Courses to choose a lesson.
            </p>
          ))}
        {view === "questions" && (
          <QuestionLibrary
            key={`${params.get("bank") ?? courseId}-${draftRevision}`}
            actions={actions}
            courseId={courseId}
            bankId={params.get("bank") ?? ""}
          />
        )}
        {view === "bank" &&
          (!params.get("bank") || bank ? (
            <BankEditor
              key={`${bank?.id ?? "new"}-${draftRevision}`}
              actions={actions}
              courseId={courseId}
              bank={bank}
            />
          ) : (
            <p>That bank is unavailable.</p>
          ))}
        {view === "question" &&
          (bank && (!params.get("question") || question) ? (
            <QuestionWorkspace
              key={`${question?.id ?? bank.id}-${draftRevision}`}
              actions={actions}
              bank={bank}
              question={question}
            />
          ) : (
            <p>
              That question is unavailable. Choose a bank from Questions &amp;
              quizzes.
            </p>
          ))}
        {view === "learners" && <LearnerList actions={actions} />}
        {view === "learner" &&
          (data.learners.some((l) => l.id === params.get("learner")) ? (
            <LearnerWorkspace
              key={`${params.get("learner")}-${tab}-${draftRevision}`}
              actions={actions}
              learner={data.learners.find(
                (l) => l.id === params.get("learner"),
              )!}
              tab={params.get("tab") ?? "progress"}
              attemptId={params.get("attempt") ?? ""}
            />
          ) : (
            <p>
              That learner is unavailable. Return to Learners to select an
              account.
            </p>
          ))}
        {view === "activity" && <Activity actions={actions} />}
        {![
          "courses",
          "course",
          "new-course",
          "edit-course",
          "title",
          "new-title",
          "edit-title",
          "lesson",
          "questions",
          "bank",
          "question",
          "learners",
          "learner",
          "activity",
        ].includes(view) && (
          <p>
            This workspace is unavailable. Choose a section from Administration.
          </p>
        )}
      </div>
    </div>
  );
}
function CourseDetails({
  course,
  actions,
}: {
  course?: Course;
  actions: AdminActions;
}) {
  const draftKey = `course-${course?.id ?? "new"}`;
  const draft = actions.drafts[draftKey] as
    { title: string; description: string; demonstration: boolean } | undefined;
  return (
    <section className="admin-panel">
      <h2>{course ? "Course details" : "Start with the basics"}</h2>
      <p>You can add modules and lessons after saving these details.</p>
      <form
        className="learning-form"
        onChange={(event) => {
          const form = new FormData(event.currentTarget);
          actions.remember(draftKey, {
            title: String(form.get("title") ?? ""),
            description: String(form.get("description") ?? ""),
            demonstration: form.has("demonstration"),
          });
          actions.setDirty(true);
        }}
        onSubmit={async (event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const saved = await actions.mutate<string>(
            "admin_save_course",
            {
              payload: {
                id: course?.id,
                title: String(form.get("title")),
                description: String(form.get("description")),
                demonstration: form.has("demonstration"),
              },
            },
            "Course details saved.",
          );
          if (saved && !course)
            actions.savedGo(
              adminUrl("course", { course: saved.value, tab: "curriculum" }),
            );
        }}
      >
        <fieldset disabled={actions.busy} className="admin-fields">
          <legend className="sr-only">Course introduction</legend>
          <label>
            Course title
            <input
              name="title"
              required
              maxLength={200}
              defaultValue={draft?.title ?? course?.title}
            />
          </label>
          <label>
            Course description
            <textarea
              name="description"
              required
              defaultValue={draft?.description ?? course?.description}
            />
          </label>
          <label className="learning-check">
            <input
              name="demonstration"
              type="checkbox"
              defaultChecked={
                draft?.demonstration ?? course?.demonstration ?? false
              }
            />
            Demonstration material
          </label>
          <div className="admin-savebar">
            <span>
              {actions.dirty
                ? "Unsaved changes"
                : course
                  ? "Changes saved"
                  : "New courses start as drafts."}
            </span>
            <button className="button" disabled={actions.busy}>
              {actions.busy
                ? "Saving…"
                : course
                  ? "Save course details"
                  : "Save and build curriculum"}
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}
function CoursePublishing({
  course,
  actions,
}: {
  course: Course;
  actions: AdminActions;
}) {
  const lessons = actions.data.lessons.filter((l) => l.course_id === course.id);
  const published = lessons.filter((l) => l.status === "published");
  return (
    <section className="admin-panel">
      <h2>Course publishing</h2>
      <p>
        {published.length} of {lessons.length} lessons published.
      </p>
      <p>
        A course needs a description and at least one published lesson before
        learners can enrol.
      </p>
      <div className="learning-actions">
        <Link
          href={`/learn/course/?id=${course.id}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Preview syllabus
        </Link>
        <button
          className="button"
          disabled={
            actions.busy ||
            (course.status !== "published" &&
              (!course.description.trim() || published.length === 0))
          }
          onClick={() =>
            void actions.mutate(
              "admin_publish",
              {
                kind: "course",
                target: course.id,
                published: course.status !== "published",
              },
              course.status === "published"
                ? "Course unpublished."
                : "Course published.",
            )
          }
        >
          {course.status === "published"
            ? "Unpublish course"
            : "Publish course"}
        </button>
      </div>
      {published.length === 0 && (
        <p className="admin-hint">
          Publish a lesson from the curriculum to make this course ready.
        </p>
      )}
    </section>
  );
}
