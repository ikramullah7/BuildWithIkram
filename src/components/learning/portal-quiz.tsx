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
              state.action<PortalAttempt>(
                "portal_submit_quiz",
                {
                  attempt: id,
                  selected,
                },
                12000,
              )
            }
            onResult={state.replace}
            save={(selected) =>
              state.action<boolean>(
                "portal_save_answers",
                {
                  attempt: id,
                  selected,
                },
                12000,
              )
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
    () => Object.fromEntries(attempt.questions.map((q) => [q.id, []])),
  );
  const [message, setMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unanswered, setUnanswered] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const submitting = useRef(false);
  const pendingSave = useRef<Promise<void> | null>(null);
  const [formError, setFormError] = useState("");
  const { setDirty, busyRef, begin } = useAdminGuard(
    useCallback(() => {
      unsavedQuizDrafts.delete(attempt.id);
    }, [attempt.id]),
  );
  const saving = useRef(false);
  useEffect(() => {
    return () => {
      unsavedQuizDrafts.delete(attempt.id);
    };
  }, [attempt.id]);
  useEffect(() => {
    if (unanswered && !busy)
      form.current
        ?.querySelector<HTMLInputElement>(`input[name="${unanswered}"]`)
        ?.focus();
  }, [unanswered, busy]);
  function persist(next: Record<string, string[]>) {
    const request = saveAnswers(next);
    pendingSave.current = request;
    return request;
  }
  async function saveAnswers(next: Record<string, string[]>) {
    if (saving.current || submitting.current || !begin()) return;
    saving.current = true;
    unsavedQuizDrafts.set(attempt.id, next);
    setAnswers(next);
    setDirty(true);
    setMessage("Saving answers…");
    try {
      if (await save(next)) {
        unsavedQuizDrafts.delete(attempt.id);
        setDirty(false);
        setSaveFailed(false);
        setMessage("Answers saved. Submit quiz to record your result.");
      } else {
        setSaveFailed(true);
        setMessage(
          "Answers have not been saved. Retry saving, or submit the quiz when you have answered every question.",
        );
      }
    } finally {
      saving.current = false;
      busyRef.current = false;
    }
  }
  async function finish() {
    if (submitting.current) return;
    submitting.current = true;
    setIsSubmitting(true);
    setFormError("");
    let began = false;
    try {
      if (saving.current) {
        setMessage("Waiting for your answers to save…");
        await pendingSave.current;
      }
      const missing = attempt.questions.find((q) => !answers[q.id]?.length);
      if (missing) {
        setUnanswered(missing.id);
        setFormError("Answer every question before submitting.");
        setMessage("");
        // Focus again when the same unanswered question is submitted twice.
        form.current
          ?.querySelector<HTMLInputElement>(`input[name="${missing.id}"]`)
          ?.focus();
        return;
      }
      if (!begin()) return;
      began = true;
      saving.current = true;
      setUnanswered("");
      setMessage("Submitting quiz…");
      const result = await submit(answers);
      if (result) {
        unsavedQuizDrafts.delete(attempt.id);
        setDirty(false);
        onResult(result);
      } else {
        setMessage(
          "Your quiz has not been confirmed as submitted. Your selections are kept here. Try Submit quiz again.",
        );
      }
    } finally {
      if (began) {
        saving.current = false;
        busyRef.current = false;
      }
      submitting.current = false;
      setIsSubmitting(false);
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
      <p>
        Refreshing this page or leaving the quiz clears unfinished selections.
        Submit quiz marks your answers and saves your result.
      </p>
      <form
        ref={form}
        className="portal-quiz"
        onSubmit={(e) => {
          e.preventDefault();
          void finish();
        }}
      >
        <fieldset disabled={busy || isSubmitting || attempt.state !== "open"}>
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
              {unanswered === q.id && (
                <p id={`missing-${q.id}`} className="learning-notice">
                  Choose an answer for this question.
                </p>
              )}
              {q.options.map((o) => (
                <label className="portal-option" key={o.id}>
                  <input
                    type={q.multiple ? "checkbox" : "radio"}
                    name={q.id}
                    value={o.id}
                    aria-describedby={
                      unanswered === q.id ? `missing-${q.id}` : undefined
                    }
                    checked={(answers[q.id] ?? []).includes(o.id)}
                    onChange={(e) => {
                      if (saving.current || submitting.current) return;
                      setUnanswered("");
                      setFormError("");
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
        </fieldset>
        <p role="status">{message}</p>
        {formError && <p role="alert">{formError}</p>}
        <div className="learning-actions">
          {saveFailed && (
            <button
              className="button button-secondary"
              type="button"
              disabled={busy || isSubmitting}
              onClick={() => void persist(answers)}
            >
              Retry saving answers
            </button>
          )}
          <button
            className="button"
            type="submit"
            disabled={isSubmitting || attempt.state !== "open"}
          >
            {isSubmitting ? "Submitting quiz…" : "Submit quiz"}
          </button>
        </div>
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
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "start" });
  }, [attempt.id]);
  return (
    <>
      <nav className="learning-actions" aria-label="Learning navigation">
        <Link href={`/learn/title/?id=${attempt.title_id}`}>Back to title</Link>
        <Link href="/dashboard/">Your dashboard</Link>
      </nav>
      <h2>{attempt.title_name}: results</h2>
      <section className="learning-panel" aria-labelledby="quiz-result-heading">
        <h3 id="quiz-result-heading" ref={heading} tabIndex={-1}>
          {attempt.passed ? "Quiz passed" : "Keep practising"}
        </h3>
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
        <div className="learning-actions">
          <button
            className="button"
            disabled={busy}
            onClick={() => void retry()}
          >
            Retry Quiz
          </button>
        </div>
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
    </>
  );
}
