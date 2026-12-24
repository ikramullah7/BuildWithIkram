"use client";
import { useState } from "react";
import type { AdminActions } from "./admin";
import type { QuizConfig } from "@/lib/learning/admin-types";
import { validateQuiz } from "@/lib/learning/rules";
import { AdminLink } from "./admin-curriculum";
import { adminUrl } from "@/lib/learning/admin-navigation";
export function QuizSettings({
  actions,
  lessonId,
  courseId,
  config,
}: {
  actions: AdminActions;
  lessonId: string;
  courseId: string;
  config?: QuizConfig;
}) {
  const key = `quiz-${lessonId}`;
  const banks = actions.data.banks.filter((b) => b.course_id === courseId);
  const [draft, setDraft] = useState(
    () =>
      (actions.drafts[key] as QuizConfig | undefined) ??
      config ?? {
        lesson_id: lessonId,
        bank_id: banks[0]?.id ?? "",
        question_count: 10,
        required_correct: 8,
        topics: {},
        shuffle_questions: true,
        shuffle_options: true,
      },
  );
  const [error, setError] = useState("");
  const published = actions.data.questions.filter(
    (q) => q.bank_id === draft.bank_id && q.status === "published",
  );
  const topics = [
    ...new Set([
      ...published.map((q) => q.topic),
      ...Object.keys(draft.topics),
    ]),
  ].sort();
  const minima = Object.fromEntries(
    topics.map((t) => [t, draft.topics[t] ?? 0]),
  );
  function edit(patch: Partial<QuizConfig>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    actions.remember(key, next);
    actions.setDirty(true);
  }
  const issue = validateQuiz(
    draft.question_count,
    draft.required_correct,
    minima,
  );
  const short =
    published.length < draft.question_count ||
    topics.some(
      (t) => published.filter((q) => q.topic === t).length < minima[t],
    );
  return (
    <section className="admin-panel">
      <h3>Quiz configuration</h3>
      <p>
        Draw {draft.question_count} questions from {published.length} published
        questions. Learners need {draft.required_correct} correct answers to
        pass.
      </p>
      <AdminLink
        actions={actions}
        href={adminUrl("questions", { course: courseId, bank: draft.bank_id })}
      >
        Manage this question bank
      </AdminLink>
      {!banks.length ? (
        <p>Create a question bank for this course before configuring a quiz.</p>
      ) : (
        <form
          className="learning-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setError(
              issue ??
                (short
                  ? "Publish enough questions for the total and each topic minimum."
                  : ""),
            );
            if (issue || short) return;
            await actions.mutate(
              "admin_save_quiz",
              { payload: { ...draft, topics: minima } },
              "Quiz configuration saved.",
            );
          }}
        >
          <fieldset className="admin-fields" disabled={actions.busy}>
            <legend className="sr-only">Quiz settings</legend>
            <label>
              Quiz question bank
              <select
                value={draft.bank_id}
                onChange={(e) => edit({ bank_id: e.target.value, topics: {} })}
              >
                {banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Questions per attempt
              <input
                type="number"
                required
                min={1}
                max={50}
                value={draft.question_count}
                onChange={(e) =>
                  edit({ question_count: Number(e.target.value) })
                }
              />
            </label>
            <label>
              Correct answers needed to pass
              <input
                type="number"
                required
                min={1}
                max={50}
                value={draft.required_correct}
                onChange={(e) =>
                  edit({ required_correct: Number(e.target.value) })
                }
              />
            </label>
            <fieldset>
              <legend>Minimum questions per topic</legend>
              {topics.map((t) => (
                <label key={t}>
                  {t} ({published.filter((q) => q.topic === t).length}{" "}
                  available)
                  <input
                    aria-label={`Minimum ${t} questions`}
                    type="number"
                    min={0}
                    max={50}
                    required
                    value={draft.topics[t] ?? 0}
                    onChange={(e) =>
                      edit({
                        topics: {
                          ...draft.topics,
                          [t]: Number(e.target.value),
                        },
                      })
                    }
                  />
                </label>
              ))}
            </fieldset>
            <label className="learning-check">
              <input
                type="checkbox"
                checked={draft.shuffle_questions}
                onChange={(e) => edit({ shuffle_questions: e.target.checked })}
              />
              Shuffle question order
            </label>
            <label className="learning-check">
              <input
                type="checkbox"
                checked={draft.shuffle_options}
                onChange={(e) => edit({ shuffle_options: e.target.checked })}
              />
              Shuffle answer order
            </label>
            {short && (
              <p className="admin-hint">
                The published pool is too small for these settings.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <button className="button">Save quiz configuration</button>
          </fieldset>
        </form>
      )}
    </section>
  );
}
