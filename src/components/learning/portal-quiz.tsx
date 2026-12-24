"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { learningClient } from "@/lib/learning/client";
import { useAdminGuard } from "./admin-guard";
import { useRouter, useSearchParams } from "next/navigation";
import type { PortalAttempt } from "@/lib/learning/portal-types";
import { PortalFrame, usePortalResource } from "./portal-resource";
const unsavedQuizDrafts = new Map<string, Record<string, string[]>>();
export function PortalQuiz() {
  const id = useSearchParams().get("id") ?? "";
  const router = useRouter();
  useEffect(() => {
    const subscription = learningClient()?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") unsavedQuizDrafts.clear();
    });
    return () => subscription?.data.subscription.unsubscribe();
  }, []);
  const state = usePortalResource<PortalAttempt>("portal_attempt", {
    attempt: id,
  });
  return (
    <PortalFrame
      {...state}
      retry={() => {
        if (
          !unsavedQuizDrafts.has(id) ||
          window.confirm(
            "Reload the saved quiz? Any unsaved selections will be lost.",
          )
        ) {
          unsavedQuizDrafts.delete(id);
          void state.load();
        }
      }}
    >
      {state.data?.state === "submitted" ? (
        <QuizResults
          attempt={state.data}
          busy={state.busy}
          reveal={(question) =>
            state.action<AnswerReveal>("portal_reveal_answer", { question })
          }
          retry={async () => {
            const next = await state.action<PortalAttempt>(
              "portal_start_quiz",
              { target: state.data!.title_id, retry: true },
            );
            if (next) router.push(`/learn/assessment/?id=${next.id}`);
          }}
        />
      ) : (
        state.data && (
          <QuizAnswers
            key={state.data.id}
            attempt={state.data}
            busy={state.busy}
            submit={(selected) =>
              state.action<PortalAttempt>("portal_submit_quiz", {
                attempt: id,
                selected,
              })
            }
            onResult={state.replace}
            save={(selected) =>
              state.action<boolean>("portal_save_answers", {
                attempt: id,
                selected,
              })
            }
          />
        )
      )}
    </PortalFrame>
  );
}
function QuizAnswers({
  attempt,
  busy,
  save,
  submit,
  onResult,
}: {
  attempt: PortalAttempt;
  busy: boolean;
  save: (answers: Record<string, string[]>) => Promise<boolean | undefined>;
  submit: (
    answers: Record<string, string[]>,
  ) => Promise<PortalAttempt | undefined>;
  onResult: (result: PortalAttempt) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, string[]>>(
    () =>
      unsavedQuizDrafts.get(attempt.id) ??
      Object.fromEntries(attempt.questions.map((q) => [q.id, q.selected])),
  );
  const [message, setMessage] = useState("");
  const [formError, setFormError] = useState("");
  const { setDirty, busyRef, begin } = useAdminGuard(
    useCallback(() => {
      unsavedQuizDrafts.delete(attempt.id);
    }, [attempt.id]),
  );
  const saving = useRef(false);
  useEffect(() => {
    if (unsavedQuizDrafts.has(attempt.id))
      void Promise.resolve().then(() => setDirty(true));
  }, [attempt.id, setDirty]);
  async function persist(next: Record<string, string[]>) {
    if (saving.current || !begin()) return;
    saving.current = true;
    unsavedQuizDrafts.set(attempt.id, next);
    setAnswers(next);
    setDirty(true);
    setMessage("Saving answers…");
    try {
      if (await save(next)) {
        unsavedQuizDrafts.delete(attempt.id);
        setDirty(false);
        setMessage("Answers saved. You can return to this attempt later.");
      } else
        setMessage("Answers have not been saved. Use Save answers to retry.");
    } finally {
      saving.current = false;
      busyRef.current = false;
    }
  }
  async function finish() {
    if (saving.current) return;
    if (attempt.questions.some((q) => !answers[q.id]?.length)) {
      setFormError("Answer every question before submitting.");
      return;
    }
    if (!begin()) return;
    saving.current = true;
    setFormError("");
    try {
      const result = await submit(answers);
      if (result) {
        unsavedQuizDrafts.delete(attempt.id);
        setDirty(false);
        onResult(result);
      }
    } finally {
      saving.current = false;
      busyRef.current = false;
    }
  }
  return (
    <>
      <nav className="learning-actions" aria-label="Learning navigation">
        <Link href={`/learn/title/?id=${attempt.title_id}`}>Back to title</Link>
        <Link href="/dashboard/">Your dashboard</Link>
      </nav>
      <h2>{attempt.title_name}: quiz</h2>
      <p>
        {attempt.question_count} questions, presented in their saved difficulty
        order. Answer every question. More than 80% is required to pass.
      </p>
      <p role="status">{message}</p>
      {formError && <p role="alert">{formError}</p>}
      <form
        className="portal-quiz"
        onSubmit={(e) => {
          e.preventDefault();
          void persist(answers);
        }}
      >
        <fieldset disabled={busy || attempt.state !== "open"}>
          <legend className="sr-only">Quiz answers</legend>
          {attempt.questions.map((q, i) => (
            <fieldset key={q.id} className="portal-question">
              <legend>
                {i + 1}. {q.prompt}
              </legend>
              <p>
                {q.multiple
                  ? "Select all correct answers."
                  : "Select one answer."}
              </p>
              {q.options.map((o) => (
                <label className="portal-option" key={o.id}>
                  <input
                    type={q.multiple ? "checkbox" : "radio"}
                    name={q.id}
                    value={o.id}
                    checked={(answers[q.id] ?? []).includes(o.id)}
                    onChange={(e) => {
                      if (saving.current) return;
                      const selected = q.multiple
                        ? e.target.checked
                          ? [...(answers[q.id] ?? []), o.id]
                          : (answers[q.id] ?? []).filter((id) => id !== o.id)
                        : [o.id];
                      void persist({ ...answers, [q.id]: selected });
                    }}
                  />
                  <span>{o.label}</span>
                </label>
              ))}
            </fieldset>
          ))}
          <div className="learning-actions">
            <button className="button button-secondary" type="submit">
              Save answers
            </button>
            <button
              className="button"
              type="button"
              disabled={busy}
              onClick={() => void finish()}
            >
              Submit quiz
            </button>
          </div>
        </fieldset>
      </form>
    </>
  );
}

type AnswerReveal = { correct_option_ids: string[]; explanation: string };
function QuizResults({
  attempt,
  busy,
  reveal,
  retry,
}: {
  attempt: PortalAttempt;
  busy: boolean;
  reveal: (id: string) => Promise<AnswerReveal | undefined>;
  retry: () => Promise<void>;
}) {
  const [reveals, setReveals] = useState<Record<string, AnswerReveal>>({});
  return (
    <>
      <nav className="learning-actions" aria-label="Learning navigation">
        <Link href={`/learn/title/?id=${attempt.title_id}`}>Back to title</Link>
        <Link href="/dashboard/">Your dashboard</Link>
      </nav>
      <h2>{attempt.title_name}: results</h2>
      <section className="learning-panel">
        <h3>{attempt.passed ? "Quiz passed" : "Keep practising"}</h3>
        <dl className="portal-statistics">
          <div>
            <dt>Total questions</dt>
            <dd>{attempt.question_count}</dd>
          </div>
          <div>
            <dt>Correct answers</dt>
            <dd>{attempt.correct_count}</dd>
          </div>
          <div>
            <dt>Incorrect answers</dt>
            <dd>{attempt.incorrect_count}</dd>
          </div>
          <div>
            <dt>Percentage score</dt>
            <dd>{attempt.score}%</dd>
          </div>
        </dl>
        <p>
          More than 80% is required to pass. You can retry as often as needed.
        </p>
      </section>
      <h3>Review incorrect answers</h3>
      {attempt.questions
        .filter((q) => q.correct === false)
        .map((q) => (
          <article className="learning-panel" key={q.id}>
            <h4>
              {attempt.questions.indexOf(q) + 1}. {q.prompt}
            </h4>
            <p>
              Your selected answer{q.selected.length === 1 ? "" : "s"}:{" "}
              {q.options
                .filter((o) => q.selected.includes(o.id))
                .map((o) => o.label)
                .join(", ")}
            </p>
            {reveals[q.id] ? (
              <div className="portal-feedback">
                <p>
                  <strong>
                    Correct answer
                    {reveals[q.id].correct_option_ids.length === 1 ? "" : "s"}
                    :{" "}
                  </strong>
                  {q.options
                    .filter((o) =>
                      reveals[q.id].correct_option_ids.includes(o.id),
                    )
                    .map((o) => o.label)
                    .join(", ")}
                </p>
                {reveals[q.id].explanation && (
                  <p>{reveals[q.id].explanation}</p>
                )}
              </div>
            ) : (
              <button
                className="button button-secondary"
                disabled={busy}
                onClick={async () => {
                  const value = await reveal(q.id);
                  if (value)
                    setReveals((previous) => ({ ...previous, [q.id]: value }));
                }}
              >
                Reveal answer
                <span className="sr-only">
                  {" "}
                  for question {attempt.questions.indexOf(q) + 1}
                </span>
              </button>
            )}
          </article>
        ))}
      {attempt.incorrect_count === 0 && (
        <p>You answered every question correctly.</p>
      )}
      <button className="button" disabled={busy} onClick={() => void retry()}>
        Retry Quiz
      </button>
    </>
  );
}
