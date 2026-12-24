"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AdminActions } from "./admin";
import type { AdminTitleDetail } from "@/lib/learning/admin-types";
import { rpc } from "@/lib/learning/client";
import { adminUrl } from "@/lib/learning/admin-navigation";
import {
  parseQuestions,
  parseChallenges,
  formatQuestions,
  formatChallenges,
  youtubeUrl,
} from "@/lib/learning/title-content";

export function TitleRecord({
  id,
  courseId,
  children,
}: {
  id: string;
  courseId: string;
  children: (title: AdminTitleDetail) => ReactNode;
}) {
  const [title, setTitle] = useState<AdminTitleDetail | null>(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const deadline = setTimeout(() => {
      if (active) {
        active = false;
        controller.abort();
        setError("Loading this title took too long. Try again.");
      }
    }, 12000);
    rpc<AdminTitleDetail>(
      "admin_title_detail",
      { target: id },
      controller.signal,
    )
      .then((record) => {
        if (active) {
          if (record.course_id !== courseId)
            throw new Error("Title unavailable in this course.");
          setTitle(record);
        }
      })
      .catch((e) => {
        if (active)
          setError(e instanceof Error ? e.message : "Unable to load title.");
      })
      .finally(() => clearTimeout(deadline));
    return () => {
      active = false;
      clearTimeout(deadline);
      controller.abort();
    };
  }, [id, courseId, retry]);
  if (error)
    return (
      <section className="admin-panel">
        <p role="alert">{error}</p>
        <button
          type="button"
          className="button"
          onClick={() => {
            setError("");
            setTitle(null);
            setRetry((n) => n + 1);
          }}
        >
          Try again
        </button>
      </section>
    );
  if (!title) return <p role="status">Loading title…</p>;
  return children(title);
}
type Fields = {
  title: string;
  youtube: string;
  questions: string;
  challenges: string;
};
export function TitleEditor({
  actions,
  courseId,
  record,
}: {
  actions: AdminActions;
  courseId: string;
  record?: AdminTitleDetail;
}) {
  const key = `title-${record?.id ?? courseId}`;
  const [fields, setFields] = useState<Fields>(
    () =>
      (actions.drafts[key] as Fields | undefined) ?? {
        title: record?.title ?? "",
        youtube: record?.youtube_url ?? "",
        questions: record ? formatQuestions(record.questions) : "",
        challenges: record ? formatChallenges(record.challenges) : "",
      },
  );
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>(
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  const update = (field: keyof Fields, value: string) => {
    const next = { ...fields, [field]: value };
    setFields(next);
    actions.remember(key, next);
    actions.setDirty(true);
  };
  return (
    <section className="admin-panel">
      <h2>{record ? "Edit title content" : "Title content"}</h2>
      <p>
        Create and edit use the same JSON format. Paste your question bank and
        challenges below. Saving validates and replaces the complete content of
        this title.
      </p>
      <form
        className="learning-form"
        ref={formRef}
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (actions.busy) return;
          const next: Partial<Record<keyof Fields, string>> = {};
          if (!fields.title.trim() || fields.title.trim().length > 200)
            next.title = "Enter a title of 1 to 200 characters.";
          let video = "",
            questions,
            challenges;
          try {
            video = youtubeUrl(fields.youtube);
          } catch (e) {
            next.youtube = (e as Error).message;
          }
          try {
            questions = parseQuestions(fields.questions);
          } catch (e) {
            next.questions = (e as Error).message;
          }
          try {
            challenges = parseChallenges(fields.challenges);
          } catch (e) {
            next.challenges = (e as Error).message;
          }
          setErrors(next);
          if (Object.keys(next).length) {
            requestAnimationFrame(() =>
              formRef.current
                ?.querySelector<HTMLElement>('[aria-invalid="true"]')
                ?.focus(),
            );
            return;
          }
          const saved = await actions.mutate<string>(
            "admin_title_save",
            {
              payload: {
                id: record?.id,
                revision: record?.revision,
                course_id: courseId,
                title: fields.title.trim(),
                youtube_url: video,
                questions,
                challenges,
              },
            },
            "Title saved.",
          );
          if (saved) actions.savedGo(adminUrl("course", { course: courseId }));
        }}
      >
        <fieldset className="admin-fields" disabled={actions.busy}>
          <legend className="sr-only">Title content</legend>
          {Object.keys(errors).length > 0 && (
            <p className="admin-alert" role="alert">
              Check the highlighted fields. Nothing has been saved.
            </p>
          )}
          <div>
            <label htmlFor="title-name">Title</label>
            <input
              id="title-name"
              required
              maxLength={200}
              value={fields.title}
              onChange={(e) => update("title", e.target.value)}
              aria-invalid={!!errors.title}
              aria-describedby={errors.title ? "title-name-error" : undefined}
            />
            {errors.title && (
              <p id="title-name-error" className="admin-field-error">
                {errors.title}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="title-youtube">YouTube URL</label>
            <input
              id="title-youtube"
              type="url"
              required
              value={fields.youtube}
              onChange={(e) => update("youtube", e.target.value)}
              aria-invalid={!!errors.youtube}
              aria-describedby={
                errors.youtube ? "title-youtube-error" : undefined
              }
            />
            {errors.youtube && (
              <p id="title-youtube-error" className="admin-field-error">
                {errors.youtube}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="title-questions">Quiz Questions</label>
            <p id="question-help" className="admin-field-help">
              Paste a JSON array using the example below. correct_index is
              zero-based (0 is the first option). Use correct_indices for
              multiple correct answers. Your previous numbered question and
              answer-table format is also accepted.
            </p>
            <details className="admin-format-guide">
              <summary>View question paste format</summary>
              <pre>
                {formatQuestions([
                  {
                    prompt: "Your question here",
                    options: ["First option", "Second option"],
                    correct_index: 0,
                    explanation: "Why the first option is correct.",
                  },
                  {
                    prompt: "Select all that apply.",
                    options: ["First option", "Second option", "Third option"],
                    correct_index: 0,
                    correct_indices: [0, 2],
                    explanation: "Why both options are correct.",
                  },
                ])}
              </pre>
            </details>
            <textarea
              id="title-questions"
              rows={16}
              required
              value={fields.questions}
              onChange={(e) => update("questions", e.target.value)}
              aria-invalid={!!errors.questions}
              aria-describedby={`question-help${errors.questions ? " title-questions-error" : ""}`}
            />
            {errors.questions && (
              <p id="title-questions-error" className="admin-field-error">
                {errors.questions}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="title-challenges">Practical Challenges</label>
            <p id="challenge-help" className="admin-field-help">
              Paste a JSON array with a title, learner-visible instructions and
              a solution for each challenge. expected_outcomes is optional. Use
              \n inside JSON strings for line breaks. Your previous numbered
              challenge format is also accepted.
            </p>
            <details className="admin-format-guide">
              <summary>View challenge paste format</summary>
              <pre>
                {formatChallenges([
                  {
                    title: "Your challenge title",
                    instructions: "Your scenario and requirements.",
                    expected_outcomes: "What the learner should achieve.",
                    solution: "Your solution goes here.",
                  },
                ])}
              </pre>
            </details>
            <textarea
              id="title-challenges"
              rows={16}
              required
              value={fields.challenges}
              onChange={(e) => update("challenges", e.target.value)}
              aria-invalid={!!errors.challenges}
              aria-describedby={`challenge-help${errors.challenges ? " title-challenges-error" : ""}`}
            />
            {errors.challenges && (
              <p id="title-challenges-error" className="admin-field-error">
                {errors.challenges}
              </p>
            )}
          </div>
          <div className="admin-savebar">
            <span>
              {actions.dirty
                ? "Unsaved changes"
                : "Changes are saved together."}
            </span>
            <div className="learning-actions">
              <button type="submit" className="button">
                {actions.busy ? "Saving…" : "Save"}
              </button>
              <button
                type="button"
                onClick={() =>
                  actions.go(adminUrl("course", { course: courseId }))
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
