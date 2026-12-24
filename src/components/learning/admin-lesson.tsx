"use client";
import { useState } from "react";
import { AdminLink } from "./admin-curriculum";
import type { AdminActions } from "./admin";
import { Status } from "./admin";
import { adminUrl } from "@/lib/learning/admin-navigation";
import { videoId, hasPrerequisiteCycle } from "@/lib/learning/rules";
import type { AdminLesson, Checklist } from "@/lib/learning/admin-types";
import { QuizSettings } from "./admin-quiz";
import Link from "next/link";

type Draft = {
  title: string;
  body: string;
  practice_body: string;
  objectives: string;
  prerequisites_text: string;
  video: string;
  required: boolean;
  quiz_required: boolean;
  checklist: Checklist[];
  prerequisites: string[];
};
const steps = ["content", "practice", "quiz", "publishing"];
export function LessonWorkspace({
  actions,
  courseId,
  moduleId,
  lesson,
  tab,
}: {
  actions: AdminActions;
  courseId: string;
  moduleId: string;
  lesson?: AdminLesson;
  tab: string;
}) {
  const key = `lesson-${lesson?.id ?? moduleId}`;
  const [draft, setDraft] = useState<Draft>(
    () =>
      (actions.drafts[key] as Draft | undefined) ?? {
        title: lesson?.title ?? "",
        body: lesson?.body ?? "",
        practice_body: lesson?.practice_body ?? "",
        objectives: lesson?.objectives ?? "",
        prerequisites_text: lesson?.prerequisites_text ?? "",
        video: lesson?.video_id ?? "",
        required: lesson?.required ?? true,
        quiz_required: lesson?.quiz_required ?? true,
        checklist: lesson?.checklist ?? [],
        prerequisites: lesson?.prerequisites ?? [],
      },
  );
  const [error, setError] = useState("");
  const selectedModule = actions.data.modules.find(
    (m) => m.id === moduleId && m.course_id === courseId,
  );
  const active = steps.includes(tab) ? tab : "content";
  const index = steps.indexOf(active);
  const href = (step: string, id = lesson?.id) =>
    adminUrl("lesson", {
      course: courseId,
      module: moduleId,
      lesson: id,
      tab: step,
    });
  function edit(patch: Partial<Draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    actions.remember(key, next);
    actions.setDirty(true);
  }
  async function save(next?: string) {
    setError("");
    if (!draft.title.trim()) {
      setError("Give this lesson a title before saving.");
      return;
    }
    const video = draft.video ? videoId(draft.video) : null;
    if (draft.video && !video) {
      setError("Enter a valid HTTPS YouTube URL or video ID.");
      return;
    }
    const edges = actions.data.lessons
      .filter((l) => l.course_id === courseId && l.id !== lesson?.id)
      .flatMap((l) =>
        l.prerequisites.map((p) => [l.id, p] as [string, string]),
      );
    if (
      lesson &&
      hasPrerequisiteCycle([
        ...edges,
        ...draft.prerequisites.map((p) => [lesson.id, p] as [string, string]),
      ])
    ) {
      setError("These prerequisites create a cycle.");
      return;
    }
    const result = await actions.mutate<string>(
      "admin_save_lesson",
      {
        payload: {
          id: lesson?.id,
          module_id: moduleId,
          title: draft.title,
          body: draft.body,
          practice_body: draft.practice_body,
          objectives: draft.objectives,
          prerequisites_text: draft.prerequisites_text,
          video_id: video,
          position:
            lesson?.position ??
            Math.max(
              0,
              ...actions.data.lessons
                .filter((l) => l.module_id === moduleId)
                .map((l) => l.position + 1),
            ),
          required: draft.required,
          quiz_required: draft.quiz_required,
          checklist: draft.checklist.filter((i) => i.label.trim()),
          prerequisites: draft.prerequisites,
        },
      },
      "Lesson draft saved.",
    );
    if (result) {
      if (next || !lesson) actions.savedGo(href(next ?? active, result.value));
    }
  }
  if (!selectedModule)
    return <p>The module is unavailable. Return to the course curriculum.</p>;
  const config = actions.data.quizzes.find((q) => q.lesson_id === lesson?.id);
  const blockers = [
    !draft.title.trim() && "Add a title.",
    !draft.body.trim() && "Add lesson instructions in Content.",
    !draft.objectives.trim() && "Add learning objectives in Content.",
    !draft.checklist.some((i) => i.required && i.label.trim()) &&
      "Add a required practical item in Practice.",
    draft.quiz_required && !config && "Configure the quiz in Quiz.",
  ].filter(Boolean);
  return (
    <>
      <p className="admin-context">
        <AdminLink
          actions={actions}
          href={adminUrl("course", { course: courseId, tab: "curriculum" })}
        >
          Back to curriculum
        </AdminLink>{" "}
        / {selectedModule.title}
      </p>
      <div className="admin-lesson-heading">
        <h2>{lesson ? draft.title || "Edit lesson" : "New lesson"}</h2>
        {lesson && <Status status={lesson.status} />}
      </div>
      <nav className="admin-tabs" aria-label="Lesson sections">
        {steps.map((step, i) => (
          <AdminLink key={step} actions={actions} href={href(step)}>
            <span aria-current={active === step ? "step" : undefined}>
              {i + 1}.{" "}
              {step === "publishing"
                ? "Publishing"
                : step[0].toUpperCase() + step.slice(1)}
            </span>
          </AdminLink>
        ))}
      </nav>
      {error && (
        <p role="alert" className="admin-alert">
          {error}
        </p>
      )}
      <section className="admin-panel">
        <form
          className="learning-form"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <fieldset
            disabled={actions.busy || !!actions.drafts[`quiz-${lesson?.id}`]}
            className="admin-fields"
          >
            <legend className="sr-only">Lesson {active}</legend>
            {active === "content" && (
              <>
                <h3>Lesson content</h3>
                <label>
                  Lesson title
                  <input
                    required
                    maxLength={200}
                    value={draft.title}
                    onChange={(e) => edit({ title: e.target.value })}
                  />
                </label>
                <label>
                  Learning objectives
                  <textarea
                    maxLength={10000}
                    value={draft.objectives}
                    onChange={(e) => edit({ objectives: e.target.value })}
                  />
                </label>
                <label>
                  Written prerequisites
                  <textarea
                    value={draft.prerequisites_text}
                    onChange={(e) =>
                      edit({ prerequisites_text: e.target.value })
                    }
                  />
                </label>
                <label>
                  YouTube video URL or ID (optional)
                  <input
                    value={draft.video}
                    onChange={(e) => edit({ video: e.target.value })}
                  />
                </label>
                <label>
                  Lesson instructions (Markdown)
                  <textarea
                    maxLength={100000}
                    className="admin-markdown-input"
                    value={draft.body}
                    onChange={(e) => edit({ body: e.target.value })}
                  />
                </label>
                <p className="admin-help">
                  Use headings, lists and code blocks. Preview the lesson before
                  publishing.
                </p>
                <label className="learning-check">
                  <input
                    type="checkbox"
                    checked={draft.required}
                    onChange={(e) => edit({ required: e.target.checked })}
                  />
                  Required lesson
                </label>
              </>
            )}
            {active === "practice" && (
              <>
                <h3>Practical activities</h3>
                <p>
                  Write steps learners can confirm after trying them on their
                  own computer.
                </p>
                {draft.checklist.map((item, i) => (
                  <div key={item.id} className="admin-practical-row">
                    <label>
                      Practical item {i + 1}
                      <input
                        value={item.label}
                        required
                        maxLength={500}
                        onChange={(e) =>
                          edit({
                            checklist: draft.checklist.map((x, j) =>
                              j === i ? { ...x, label: e.target.value } : x,
                            ),
                          })
                        }
                      />
                    </label>
                    <label className="learning-check">
                      <input
                        type="checkbox"
                        checked={item.required}
                        onChange={(e) =>
                          edit({
                            checklist: draft.checklist.map((x, j) =>
                              j === i
                                ? { ...x, required: e.target.checked }
                                : x,
                            ),
                          })
                        }
                      />
                      Required practical item {i + 1}
                    </label>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() =>
                        edit({
                          checklist: draft.checklist.filter((_, j) => j !== i),
                        })
                      }
                    >
                      Remove practical item {i + 1}
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() =>
                    edit({
                      checklist: [
                        ...draft.checklist,
                        { id: crypto.randomUUID(), label: "", required: true },
                      ],
                    })
                  }
                >
                  Add practical item
                </button>
                <label>
                  Verification, hints and troubleshooting (Markdown)
                  <textarea
                    className="admin-markdown-input"
                    maxLength={100000}
                    value={draft.practice_body}
                    onChange={(e) => edit({ practice_body: e.target.value })}
                  />
                </label>
              </>
            )}
            {active === "quiz" && (
              <>
                <h3>Check understanding</h3>
                <label className="learning-check">
                  <input
                    type="checkbox"
                    checked={draft.quiz_required}
                    onChange={(e) => edit({ quiz_required: e.target.checked })}
                  />
                  Quiz required for completion
                </label>
                <p>
                  {draft.quiz_required
                    ? "A passing result and required practical confirmations complete this lesson."
                    : "This lesson completes from required practical confirmations only."}
                </p>
                {!lesson && <p>Save this lesson to configure its quiz.</p>}
              </>
            )}
            {active === "publishing" && (
              <>
                <h3>Ready to publish?</h3>
                <p>
                  Save your changes, preview the lesson, then publish when it is
                  ready.
                </p>
                <fieldset>
                  <legend>Required previous lessons</legend>
                  {actions.data.lessons
                    .filter(
                      (l) => l.course_id === courseId && l.id !== lesson?.id,
                    )
                    .map((l) => (
                      <label className="learning-check" key={l.id}>
                        <input
                          type="checkbox"
                          checked={draft.prerequisites.includes(l.id)}
                          onChange={(e) =>
                            edit({
                              prerequisites: e.target.checked
                                ? [...draft.prerequisites, l.id]
                                : draft.prerequisites.filter(
                                    (id) => id !== l.id,
                                  ),
                            })
                          }
                        />
                        {l.title} ({l.status})
                      </label>
                    ))}
                </fieldset>
                {blockers.length > 0 ? (
                  <ul className="admin-readiness">
                    {blockers.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="admin-hint">
                    The basic requirements are in place. Publishing also checks
                    quiz pools and prerequisites.
                  </p>
                )}
              </>
            )}
            <div className="admin-savebar">
              <span>
                {actions.dirty ? "Unsaved changes" : "Changes saved"}
                {actions.busy && " · Saving…"}
              </span>
              <div className="learning-actions">
                <button className="button button-secondary">Save draft</button>
                {index < steps.length - 1 && (
                  <button
                    type="button"
                    className="button"
                    onClick={() => void save(steps[index + 1])}
                  >
                    Save and continue
                  </button>
                )}
              </div>
            </div>
          </fieldset>
        </form>
        {active === "quiz" &&
          lesson &&
          draft.quiz_required &&
          (!actions.dirty || !!actions.drafts[`quiz-${lesson.id}`]) && (
            <QuizSettings
              key={lesson.id}
              actions={actions}
              lessonId={lesson.id}
              courseId={courseId}
              config={config}
            />
          )}
        {active === "quiz" &&
          actions.dirty &&
          !actions.drafts[`quiz-${lesson?.id}`] && (
            <p className="admin-hint">
              Save your lesson settings to configure the quiz.
            </p>
          )}
        {active === "publishing" && lesson && (
          <div className="learning-actions">
            <Link
              href={`/learn/lesson/?id=${lesson.id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Preview lesson
            </Link>
            <button
              className="button"
              disabled={
                actions.busy ||
                actions.dirty ||
                (lesson.status !== "published" && blockers.length > 0)
              }
              onClick={() =>
                void actions.mutate(
                  "admin_publish",
                  {
                    kind: "lesson",
                    target: lesson.id,
                    published: lesson.status !== "published",
                  },
                  lesson.status === "published"
                    ? "Lesson unpublished."
                    : "Lesson published.",
                )
              }
            >
              {lesson.status === "published"
                ? "Unpublish lesson"
                : "Publish lesson"}
            </button>
          </div>
        )}
      </section>
    </>
  );
}
