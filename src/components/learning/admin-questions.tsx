"use client";
import { useState } from "react";
import type { AdminActions } from "./admin";
import { Status } from "./admin";
import { AdminLink } from "./admin-curriculum";
import { adminUrl } from "@/lib/learning/admin-navigation";
import type { Bank, Question } from "@/lib/learning/admin-types";
const url = (course: string, bank?: string) =>
  adminUrl("questions", { course, bank });
export function QuestionLibrary({
  actions,
  courseId,
  bankId,
}: {
  actions: AdminActions;
  courseId: string;
  bankId: string;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const bank = actions.data.banks.find(
    (b) => b.id === bankId && (!courseId || b.course_id === courseId),
  );
  const latest = actions.data.questions.filter(
    (q) =>
      q.bank_id === bank?.id &&
      !actions.data.questions.some(
        (v) => v.question_id === q.question_id && v.version > q.version,
      ),
  );
  const shown = latest.filter(
    (q) =>
      (!status || q.status === status) &&
      `${q.prompt} ${q.topic}`.toLowerCase().includes(search.toLowerCase()),
  );
  const banks = actions.data.banks.filter(
    (b) =>
      (!courseId || b.course_id === courseId) &&
      b.title.toLowerCase().includes(search.toLowerCase()),
  );
  const link = (href: string, label: string) => (
    <AdminLink actions={actions} href={href}>
      {label}
    </AdminLink>
  );
  if (bankId && !bank)
    return (
      <p>
        That question bank is unavailable. Choose a bank from Questions &amp;
        quizzes.
      </p>
    );
  return (
    <>
      <div className="admin-toolbar">
        <div>
          <h2>{bank?.title ?? "Question banks"}</h2>
          <p>
            {bank
              ? "Edit one question at a time. Published versions supply future attempts."
              : "Create reusable question pools for each course, then connect them to lesson quizzes."}
          </p>
        </div>
        {link(
          bank
            ? adminUrl("question", { course: bank.course_id, bank: bank.id })
            : adminUrl("bank", { course: courseId }),
          bank ? "Add question" : "Create question bank",
        )}
      </div>
      {bank && (
        <div className="learning-actions">
          {link(
            adminUrl("questions", { course: courseId }),
            "All question banks",
          )}
          {link(
            adminUrl("bank", { course: bank.course_id, bank: bank.id }),
            "Rename bank",
          )}
        </div>
      )}
      <label className="admin-search">
        {bank ? "Search questions" : "Search question banks"}
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {!bank && (
        <label className="admin-search">
          Filter by course
          <select
            value={courseId}
            onChange={(e) => actions.go(url(e.target.value))}
          >
            <option value="">All courses</option>
            {actions.data.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {bank ? (
        <>
          <p>
            {latest.length} questions ·{" "}
            {
              actions.data.questions.filter(
                (q) => q.bank_id === bank.id && q.status === "published",
              ).length
            }{" "}
            published versions available to quizzes.
          </p>
          <label className="admin-search">
            Latest version status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {["draft", "published", "retired"].map((s) => (
                <option key={s} value={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
          </label>
          <div className="admin-list">
            {shown.map((q) => (
              <article className="admin-list-row" key={q.id}>
                <div>
                  <h3>
                    {link(
                      adminUrl("question", {
                        course: bank.course_id,
                        bank: bank.id,
                        question: q.id,
                      }),
                      q.prompt,
                    )}
                  </h3>
                  <p>
                    {q.topic} · Version {q.version}
                    {actions.data.questions.some(
                      (v) =>
                        v.question_id === q.question_id &&
                        v.status === "published" &&
                        v.id !== q.id,
                    ) && " · Earlier published version still in use"}
                  </p>
                </div>
                <Status status={q.status} />
              </article>
            ))}
            {!shown.length && (
              <p>
                {search || status
                  ? "No questions match these filters."
                  : "Add your first question, then publish it when ready."}
              </p>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="admin-list">
            {banks.map((b) => (
              <article className="admin-list-row" key={b.id}>
                <div>
                  <h3>{link(url(b.course_id, b.id), b.title)}</h3>
                  <p>
                    {
                      actions.data.courses.find((c) => c.id === b.course_id)
                        ?.title
                    }{" "}
                    ·{" "}
                    {
                      actions.data.questions.filter(
                        (q) => q.bank_id === b.id && q.status === "published",
                      ).length
                    }{" "}
                    published questions
                  </p>
                </div>
                {link(url(b.course_id, b.id), `Open bank: ${b.title}`)}
              </article>
            ))}
            {!banks.length && (
              <p>
                No question banks found. Create a bank to start adding
                questions.
              </p>
            )}
          </div>
          <section className="admin-panel">
            <h2>Lesson quizzes</h2>
            <p>
              Configure each quiz inside its lesson. Published questions
              determine the available pool.
            </p>
            <div className="admin-list">
              {actions.data.lessons
                .filter(
                  (l) =>
                    (!courseId || l.course_id === courseId) && l.quiz_required,
                )
                .map((l) => {
                  const c = actions.data.quizzes.find(
                    (q) => q.lesson_id === l.id,
                  );
                  return (
                    <article className="admin-list-row" key={l.id}>
                      <div>
                        <h3>
                          {link(
                            adminUrl("lesson", {
                              course: l.course_id,
                              lesson: l.id,
                              tab: "quiz",
                            }),
                            l.title,
                          )}
                        </h3>
                        <p>
                          {c
                            ? `${c.question_count} questions · ${c.required_correct} correct to pass · ${actions.data.banks.find((b) => b.id === c.bank_id)?.title ?? "Unavailable bank"}`
                            : "Quiz setup needed"}
                        </p>
                      </div>
                      <Status status={l.status} />
                    </article>
                  );
                })}
            </div>
          </section>
        </>
      )}
    </>
  );
}
export function BankEditor({
  actions,
  courseId,
  bank,
}: {
  actions: AdminActions;
  courseId: string;
  bank?: Bank;
}) {
  const key = `bank-${bank?.id ?? "new"}`;
  const cached = actions.drafts[key] as
    { title: string; course: string } | undefined;
  const [draft, setDraft] = useState(
    cached ?? { title: bank?.title ?? "", course: bank?.course_id ?? courseId },
  );
  function edit(patch: Partial<typeof draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    actions.remember(key, next);
    actions.setDirty(true);
  }
  return (
    <section className="admin-panel">
      <h2>{bank ? "Rename question bank" : "Create question bank"}</h2>
      <form
        className="learning-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await actions.mutate<string>(
            "admin_save_bank",
            {
              payload: {
                id: bank?.id,
                course_id: draft.course,
                title: draft.title,
              },
            },
            "Question bank saved.",
          );
          if (result) actions.savedGo(url(draft.course, result.value));
        }}
      >
        <fieldset className="admin-fields" disabled={actions.busy}>
          <legend className="sr-only">Question bank details</legend>
          <label>
            Course for this bank
            <select
              required
              disabled={!!bank}
              value={draft.course}
              onChange={(e) => edit({ course: e.target.value })}
            >
              <option value="">Choose a course</option>
              {actions.data.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Bank title
            <input
              required
              maxLength={200}
              value={draft.title}
              onChange={(e) => edit({ title: e.target.value })}
            />
          </label>
          <div className="admin-savebar">
            <span>{actions.dirty ? "Unsaved changes" : "Bank details"}</span>
            <button className="button">Save bank</button>
          </div>
        </fieldset>
      </form>
      <AdminLink actions={actions} href={url(courseId, bank?.id)}>
        Cancel
      </AdminLink>
    </section>
  );
}
export function QuestionWorkspace({
  actions,
  bank,
  question,
}: {
  actions: AdminActions;
  bank: Bank;
  question?: Question;
}) {
  const key = `question-${question?.id ?? bank.id}`;
  const [draft, setDraft] = useState(
    () =>
      (actions.drafts[key] as
        | {
            prompt: string;
            topic: string;
            explanation: string;
            options: { label: string; correct: boolean }[];
          }
        | undefined) ?? {
        prompt: question?.prompt ?? "",
        topic: question?.topic ?? "",
        explanation: question?.explanation ?? "",
        options:
          question?.options ??
          Array.from({ length: 4 }, () => ({ label: "", correct: false })),
      },
  );
  const [error, setError] = useState("");
  function edit(patch: Partial<typeof draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    actions.remember(key, next);
    actions.setDirty(true);
  }
  const versions = actions.data.questions
    .filter((q) => q.question_id === question?.question_id)
    .sort((a, b) => b.version - a.version);
  return (
    <>
      <AdminLink actions={actions} href={url(bank.course_id, bank.id)}>
        Back to {bank.title}
      </AdminLink>
      <section className="admin-panel">
        <div className="admin-toolbar">
          <h2>
            {question
              ? `Question · version ${question.version}`
              : "New question"}
          </h2>
          {question && <Status status={question.status} />}
        </div>
        <p>
          Saving creates a new draft version. Publish it separately. Previous
          attempts keep their original questions and feedback.
        </p>
        <form
          className="learning-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (draft.options.filter((o) => o.correct).length !== 1) {
              setError("Choose exactly one correct answer.");
              return;
            }
            setError("");
            const result = await actions.mutate<string>(
              "admin_save_question",
              {
                payload: {
                  ...draft,
                  bank_id: bank.id,
                  question_id: question?.question_id,
                },
              },
              "Draft question version saved.",
            );
            if (result)
              actions.savedGo(
                adminUrl("question", {
                  course: bank.course_id,
                  bank: bank.id,
                  question: result.value,
                }),
              );
          }}
        >
          <fieldset className="admin-fields" disabled={actions.busy}>
            <legend className="sr-only">Question content</legend>
            <label>
              Question prompt
              <textarea
                required
                maxLength={5000}
                value={draft.prompt}
                onChange={(e) => edit({ prompt: e.target.value })}
              />
            </label>
            <label>
              Topic tag
              <input
                required
                maxLength={100}
                value={draft.topic}
                onChange={(e) => edit({ topic: e.target.value })}
              />
            </label>
            <fieldset>
              <legend>Answer options</legend>
              <p>Select the correct answer beside its text.</p>
              {draft.options.map((o, i) => (
                <div className="admin-answer-row" key={i}>
                  <label>
                    Answer option {i + 1}
                    <input
                      required
                      maxLength={2000}
                      value={o.label}
                      onChange={(e) =>
                        edit({
                          options: draft.options.map((x, j) =>
                            j === i ? { ...x, label: e.target.value } : x,
                          ),
                        })
                      }
                    />
                  </label>
                  <label className="learning-check">
                    <input
                      type="radio"
                      name="correct"
                      checked={o.correct}
                      onChange={() =>
                        edit({
                          options: draft.options.map((x, j) => ({
                            ...x,
                            correct: j === i,
                          })),
                        })
                      }
                    />
                    Correct answer {i + 1}
                  </label>
                  <button
                    type="button"
                    disabled={draft.options.length <= 2}
                    onClick={() =>
                      edit({ options: draft.options.filter((_, j) => j !== i) })
                    }
                  >
                    Remove option {i + 1}
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="button button-secondary"
                disabled={draft.options.length >= 8}
                onClick={() =>
                  edit({
                    options: [...draft.options, { label: "", correct: false }],
                  })
                }
              >
                Add answer option
              </button>
            </fieldset>
            <label>
              Answer explanation
              <textarea
                required
                maxLength={10000}
                value={draft.explanation}
                onChange={(e) => edit({ explanation: e.target.value })}
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <div className="admin-savebar">
              <span>{actions.dirty ? "Unsaved changes" : "Changes saved"}</span>
              <button className="button">Save draft question version</button>
            </div>
          </fieldset>
        </form>
        {question && (
          <div className="learning-actions">
            <button
              className="button"
              disabled={
                actions.busy || actions.dirty || question.status === "published"
              }
              onClick={() =>
                void actions.mutate(
                  "admin_question_status",
                  { target_version: question.id, new_status: "published" },
                  "Question version published.",
                )
              }
            >
              Publish question version
            </button>
            <button
              className="button button-secondary"
              disabled={
                actions.busy || actions.dirty || question.status === "retired"
              }
              onClick={() =>
                void actions.mutate(
                  "admin_question_status",
                  { target_version: question.id, new_status: "retired" },
                  "Question version retired.",
                )
              }
            >
              Retire question version
            </button>
          </div>
        )}
      </section>
      {question && (
        <details className="admin-panel">
          <summary>Version history ({versions.length})</summary>
          <ul>
            {versions.map((v) => (
              <li key={v.id}>
                <AdminLink
                  actions={actions}
                  href={adminUrl("question", {
                    course: bank.course_id,
                    bank: bank.id,
                    question: v.id,
                  })}
                >
                  Version {v.version}: {v.prompt}
                </AdminLink>{" "}
                · {v.status}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
