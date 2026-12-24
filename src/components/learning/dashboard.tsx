"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { learningClient, rpc } from "@/lib/learning/client";
import { progress } from "@/lib/learning/rules";
import type { Syllabus, AttemptSummary } from "@/lib/learning/types";
type DashboardData = {
  admin: boolean;
  courses: Syllabus[];
  unavailable_courses: number;
  latest_attempts: (AttemptSummary & { lesson_id: string })[];
};
export function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const result = await rpc<DashboardData>("learner_dashboard");
      if (request === sequence.current) setData(result);
    } catch (e) {
      if (request !== sequence.current) return;
      setData(null);
      setError(
        e instanceof Error
          ? e.message
          : "Unable to load saved progress. Check your connection and try again.",
      );
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(load);
    const subscription = learningClient()?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        sequence.current += 1;
        setData(null);
        setLoading(false);
        setError("Your session has ended. Sign in again to continue.");
      }
    });
    return () => {
      sequence.current += 1;
      subscription?.data.subscription.unsubscribe();
    };
  }, [load]);
  if (loading) return <p role="status">Loading your saved progress…</p>;
  if (error)
    return (
      <div className="learning-panel">
        <p role="alert">{error}</p>
        <div className="learning-actions">
          <Link href="/account/">Sign in</Link>
          <button
            className="button button-secondary"
            onClick={() => void load()}
          >
            Try again
          </button>
        </div>
      </div>
    );
  if (!data) return null;
  return (
    <div className="learning-app">
      <div className="learning-actions">
        <Link href="/learn/">Browse courses</Link>
        <Link href="/account/">Manage account</Link>
        {data.admin && <Link href="/admin/">Learning administration</Link>}
      </div>
      <p>
        Progress counts currently published required lessons. Optional lessons
        do not affect the percentage. Practical activities are self-confirmed;
        completion does not independently verify competence or guarantee
        employment.
      </p>
      {data.courses.length === 0 && (
        <div className="learning-panel">
          <h2>Choose your first course</h2>
          <p>You have no available enrolled courses yet.</p>
          <Link className="button" href="/learn/">
            Explore learning
          </Link>
        </div>
      )}
      {data.unavailable_courses > 0 && (
        <p className="learning-notice">
          {data.unavailable_courses} enrolled course(s) are currently
          unavailable. Your saved records have been retained.
        </p>
      )}
      {data.courses.map((s) => {
        const p = progress(s.lessons);
        const ordered = s.modules.flatMap((m) =>
          s.lessons.filter((l) => l.module_id === m.id),
        );
        const next =
          ordered.find((l) => l.available && !l.completed && l.required) ??
          ordered.find((l) => l.available && !l.completed);
        return (
          <section className="learning-row" key={s.course.id}>
            {s.course.demonstration && (
              <p className="eyebrow">Demonstration material</p>
            )}
            <h2>
              <Link href={`/learn/course/?id=${s.course.id}`}>
                {s.course.title}
              </Link>
            </h2>
            <p>
              {p.completed} of {p.total} required lessons complete (
              {p.percentage}%).
            </p>
            <progress
              aria-label={`Required lesson progress for ${s.course.title}`}
              value={p.completed}
              max={Math.max(1, p.total)}
            />
            <h3>Milestones</h3>
            <ul>
              {s.modules.map((m) => {
                const lessons = s.lessons.filter((l) => l.module_id === m.id);
                const milestone = progress(lessons);
                return (
                  <li key={m.id}>
                    {m.title}:{" "}
                    {milestone.total > 0 &&
                    milestone.completed === milestone.total
                      ? "Complete"
                      : milestone.total === 0
                        ? "No required lessons"
                        : `${milestone.completed}/${milestone.total} required lessons`}
                  </li>
                );
              })}
            </ul>
            {next ? (
              <p>
                <Link className="button" href={`/learn/lesson/?id=${next.id}`}>
                  Continue learning: {next.title}
                </Link>
              </p>
            ) : p.total > 0 && p.completed === p.total ? (
              <p>
                All required lessons are complete. Revisit the course whenever
                you need to.
              </p>
            ) : (
              <p>
                No next lesson is available. Check the course syllabus for
                prerequisite requirements.
              </p>
            )}
            <p>
              <Link href={`/learn/course/?id=${s.course.id}`}>
                View syllabus and completed lessons
              </Link>
            </p>
          </section>
        );
      })}
      <section className="learning-row">
        <h2>Latest quiz outcomes</h2>
        {data.latest_attempts.length ? (
          <ul>
            {data.latest_attempts.map((a) => (
              <li key={a.id}>
                {a.state === "cancelled" ? (
                  <span>Cancelled attempt</span>
                ) : (
                  <Link href={`/learn/quiz/?id=${a.id}`}>
                    {a.state === "open"
                      ? "Resume quiz"
                      : `${a.passed ? "Passed" : "Not passed"}: ${a.score}/${a.question_count} (needed ${a.required_correct})`}
                  </Link>
                )}{" "}
                · {new Date(a.created_at).toLocaleDateString("en-GB")}
                {a.invalidated_at && " · reset by administrator"}
              </li>
            ))}
          </ul>
        ) : (
          <p>No quiz attempts yet.</p>
        )}
      </section>
    </div>
  );
}
