"use client";
import { useEffect, useState } from "react";
import type { AdminActions } from "./admin";
import { AdminLink } from "./admin-curriculum";
import { adminUrl } from "@/lib/learning/admin-navigation";
import type { AdminAttempt, AdminState } from "@/lib/learning/admin-types";
import { rpc } from "@/lib/learning/client";
const date = (value: string) => new Date(value).toLocaleString("en-GB");
export function LearnerList({ actions }: { actions: AdminActions }) {
  const [search, setSearch] = useState(""),
    [course, setCourse] = useState("");
  const learners = actions.data.learners.filter(
    (l) =>
      l.id.toLowerCase().includes(search.trim().toLowerCase()) &&
      (!course || l.enrolments.some((e) => e.course_id === course)),
  );
  return (
    <>
      <p>
        Find an account to review its learning progress and quiz history.
        Accounts use their verified Auth UUID.
      </p>
      <div className="admin-filter-row">
        <label className="admin-search">
          Search learner account ID
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="admin-search">
          Enrolled course
          <select value={course} onChange={(e) => setCourse(e.target.value)}>
            <option value="">All courses</option>
            {actions.data.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>{learners.length} accounts</p>
      <div className="admin-list">
        {learners.map((l) => (
          <article className="admin-list-row" key={l.id}>
            <div>
              <h2>
                <AdminLink
                  actions={actions}
                  href={adminUrl("learner", { learner: l.id })}
                >
                  Account {l.id}
                </AdminLink>
              </h2>
              <p>
                {l.enrolments.length} courses · {l.completions.length} recorded
                completions · {l.attempts.length} attempts
              </p>
            </div>
          </article>
        ))}
        {!learners.length && <p>No learner accounts match these filters.</p>}
      </div>
    </>
  );
}
export function LearnerWorkspace({
  actions,
  learner,
  tab,
  attemptId,
}: {
  actions: AdminActions;
  learner: AdminState["learners"][number];
  tab: string;
  attemptId: string;
}) {
  const active = ["progress", "history", "reset"].includes(tab)
    ? tab
    : "progress";
  const selected = learner.attempts.find((a) => a.id === attemptId);
  return (
    <>
      <AdminLink actions={actions} href={adminUrl("learners")}>
        Back to learners
      </AdminLink>
      <h2 className="admin-account-title">Account {learner.id}</h2>
      <p>
        Joined {date(learner.created_at)}. Practical confirmations are
        self-reported.
      </p>
      <nav className="admin-tabs" aria-label="Learner sections">
        {["progress", "history", "reset"].map((t) => (
          <AdminLink
            key={t}
            actions={actions}
            href={adminUrl("learner", { learner: learner.id, tab: t })}
          >
            <span aria-current={active === t ? "page" : undefined}>
              {t === "reset"
                ? "Reset progress"
                : t === "history"
                  ? "Quiz history"
                  : "Progress"}
            </span>
          </AdminLink>
        ))}
      </nav>
      {active === "progress" && (
        <>
          <h3>Enrolled courses</h3>
          {learner.enrolments.map((e) => {
            const course = actions.data.courses.find(
              (c) => c.id === e.course_id,
            );
            const lessons = actions.data.lessons.filter(
              (l) => l.course_id === e.course_id,
            );
            const required = lessons.filter(
              (l) => l.required && l.status === "published",
            );
            const complete = required.filter((l) =>
              learner.completions.some((c) => c.lesson_id === l.id),
            );
            return (
              <section className="admin-panel" key={e.course_id}>
                <h3>{course?.title ?? e.course_id}</h3>
                <p>
                  {complete.length} of {required.length} published required
                  lessons complete.
                </p>
                <ul className="admin-progress-list">
                  {lessons.map((l) => (
                    <li key={l.id}>
                      {l.title} ·{" "}
                      {learner.completions.some((c) => c.lesson_id === l.id)
                        ? "Complete"
                        : "Not complete"}{" "}
                      · {l.status}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          {!learner.enrolments.length && (
            <p>This account has no course enrolments.</p>
          )}
        </>
      )}
      {active === "history" && (
        <>
          <h3>Quiz history</h3>
          <div className="admin-list">
            {learner.attempts.map((a) => (
              <article key={a.id} className="admin-list-row">
                <div>
                  <h4>
                    <AdminLink
                      actions={actions}
                      href={adminUrl("learner", {
                        learner: learner.id,
                        tab: "history",
                        attempt: a.id,
                      })}
                    >
                      {actions.data.lessons.find((l) => l.id === a.lesson_id)
                        ?.title ?? "Unavailable lesson"}
                      :{" "}
                      {a.state === "submitted"
                        ? `${a.passed ? "Passed" : "Not passed"} ${a.score}/${a.question_count}`
                        : a.state}
                    </AdminLink>
                  </h4>
                  <p>
                    {date(a.created_at)}
                    {a.invalidated_at && " · Reset: retained as history"}
                  </p>
                </div>
              </article>
            ))}
            {!learner.attempts.length && <p>No quiz attempts recorded.</p>}
          </div>
          {attemptId &&
            (selected ? (
              <AttemptFeedback key={selected.id} id={selected.id} />
            ) : (
              <p>This attempt is unavailable for this learner.</p>
            ))}
        </>
      )}
      {active === "reset" && (
        <ResetProgress key={learner.id} actions={actions} learner={learner} />
      )}
    </>
  );
}
function AttemptFeedback({ id }: { id: string }) {
  const [result, setResult] = useState<AdminAttempt | null>(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    void rpc<AdminAttempt>("admin_attempt_detail", { attempt: id })
      .then((r) => {
        if (current) setResult(r);
      })
      .catch((e) => {
        if (current)
          setError(
            e instanceof Error ? e.message : "Unable to read this attempt.",
          );
      });
    return () => {
      current = false;
    };
  }, [id, retry]);
  return (
    <section className="admin-panel" aria-label="Selected attempt history">
      <h3>Attempt feedback</h3>
      {error ? (
        <>
          <p role="alert">{error}</p>
          <button
            className="button button-secondary"
            onClick={() => {
              setError("");
              setRetry((n) => n + 1);
            }}
          >
            Try again
          </button>
        </>
      ) : !result ? (
        <p role="status">Loading attempt…</p>
      ) : (
        <>
          <p>
            {result.state}: {result.score ?? "Not submitted"}/
            {result.question_count}; pass threshold {result.required_correct}.
          </p>
          {result.invalidated_at && (
            <p>
              Reset result: retained for history and no longer counts towards
              completion.
            </p>
          )}
          {result.questions.map((q) => (
            <section className="learning-row" key={q.id}>
              <h4>{q.prompt}</h4>
              <p>
                Selected:{" "}
                {q.options.find((o) => o.id === q.answer?.option_id)?.label ??
                  "No answer"}
              </p>
              <p>
                Correct:{" "}
                {q.options.find((o) => o.id === q.correct_option)?.label}
              </p>
              <p>{q.explanation}</p>
            </section>
          ))}
        </>
      )}
    </section>
  );
}
function ResetProgress({
  actions,
  learner,
}: {
  actions: AdminActions;
  learner: AdminState["learners"][number];
}) {
  const key = `reset-${learner.id}`;
  const [draft, setDraft] = useState(
    () =>
      (actions.drafts[key] as
        { lesson: string; reason: string; confirmed: boolean } | undefined) ?? {
        lesson: "",
        reason: "",
        confirmed: false,
      },
  );
  const lessons = actions.data.lessons.filter((l) =>
    learner.enrolments.some((e) => e.course_id === l.course_id),
  );
  const affected = new Set(draft.lesson ? [draft.lesson] : []);
  let changed = true;
  while (changed) {
    changed = false;
    for (const l of actions.data.lessons)
      if (
        !affected.has(l.id) &&
        l.prerequisites.some((id) => affected.has(id))
      ) {
        affected.add(l.id);
        changed = true;
      }
  }
  function edit(patch: Partial<typeof draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    actions.remember(key, next);
    actions.setDirty(true);
  }
  return (
    <section className="admin-panel admin-danger">
      <h3>Reset learner progress</h3>
      <p>
        This clears practical confirmations and completions for the selected
        lesson and its dependants. Open attempts are cancelled. Submitted
        results remain as reset history.
      </p>
      <form
        className="learning-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const result = await actions.mutate(
            "admin_reset_progress",
            {
              learner: learner.id,
              lesson: draft.lesson,
              reason: draft.reason,
              confirmed: draft.confirmed,
            },
            "Progress reset. Submitted feedback has been retained.",
          );
          if (result) setDraft({ lesson: "", reason: "", confirmed: false });
        }}
      >
        <fieldset className="admin-fields" disabled={actions.busy}>
          <legend className="sr-only">Reset confirmation</legend>
          <label>
            Lesson to reset
            <select
              required
              value={draft.lesson}
              onChange={(e) =>
                edit({ lesson: e.target.value, confirmed: false })
              }
            >
              <option value="">Choose a lesson</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {
                    actions.data.courses.find((c) => c.id === l.course_id)
                      ?.title
                  }{" "}
                  / {l.title}
                </option>
              ))}
            </select>
          </label>
          {draft.lesson && (
            <div className="admin-hint">
              <h4>Affected lessons ({affected.size})</h4>
              <ul>
                {[...affected].map((id) => (
                  <li key={id}>
                    {actions.data.lessons.find((l) => l.id === id)?.title ?? id}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <label>
            Reason for reset
            <textarea
              required
              minLength={5}
              maxLength={1000}
              value={draft.reason}
              onChange={(e) => edit({ reason: e.target.value })}
            />
          </label>
          <label className="learning-check">
            <input
              type="checkbox"
              required
              checked={draft.confirmed}
              onChange={(e) => edit({ confirmed: e.target.checked })}
            />
            I confirm resetting these {affected.size} lessons for account{" "}
            {learner.id}.
          </label>
          <button
            className="button button-secondary"
            disabled={!draft.lesson || !draft.confirmed}
          >
            Reset selected progress
          </button>
        </fieldset>
      </form>
    </section>
  );
}
export function Activity({ actions }: { actions: AdminActions }) {
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState("");
  const title = (id: string) =>
    actions.data.courses.find((c) => c.id === id)?.title ??
    actions.data.lessons.find((l) => l.id === id)?.title ??
    actions.data.modules.find((m) => m.id === id)?.title ??
    actions.data.banks.find((b) => b.id === id)?.title ??
    actions.data.questions.find((q) => q.id === id)?.prompt ??
    id;
  const events = actions.data.audit.filter(
    (a) =>
      (!filter || a.action === filter) &&
      `${a.action} ${title(a.target_id)} ${a.details.reason ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="admin-toolbar">
        <p>
          History of administrator changes. Reset clears all recorded activity.
        </p>
        <button
          type="button"
          className="button button-secondary"
          disabled={actions.busy || actions.data.audit.length === 0}
          onClick={async () => {
            if (
              !window.confirm(
                "Reset all activity for all administrators? This permanently deletes the entire activity history, including entries hidden by filters. Courses, titles, accounts and learner progress will be kept.",
              )
            )
              return;
            const result = await actions.mutate<number>(
              "admin_reset_activity",
              { confirmed: true },
              "All activity has been cleared.",
            );
            if (result) {
              setSearch("");
              setFilter("");
            }
          }}
        >
          Reset activity
        </button>
      </div>
      <div className="admin-filter-row">
        <label className="admin-search">
          Search activity
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="admin-search">
          <label htmlFor="activity-type">Activity type</label>
          <select
            id="activity-type"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">All activity</option>
            {[...new Set(actions.data.audit.map((a) => a.action))]
              .sort()
              .map((a) => (
                <option key={a} value={a}>
                  {a.replaceAll("_", " ")}
                </option>
              ))}
          </select>
        </div>
      </div>
      <p>
        Showing {events.length} of the latest {actions.data.audit.length} events
        (up to 100).
      </p>
      <ol className="admin-activity-list">
        {events.map((a) => (
          <li key={a.id}>
            <h2>{a.action.replaceAll("_", " ")}</h2>
            <p>{title(a.target_id)}</p>
            <time dateTime={a.created_at}>{date(a.created_at)}</time>
            {a.details.reason && <p>Reason: {a.details.reason}</p>}
            {a.details.affected_lessons && (
              <details>
                <summary>
                  Affected lessons ({a.details.affected_lessons.length})
                </summary>
                <ul>
                  {a.details.affected_lessons.map((id) => (
                    <li key={id}>{title(id)}</li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ol>
      {!events.length && (
        <p>
          {actions.data.audit.length
            ? "No activity matches these filters."
            : "No activity yet. New administrator changes will appear here."}
        </p>
      )}
    </>
  );
}
