"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { learningClient } from "@/lib/learning/client";
import { Account } from "./account";
import { PageIntro } from "@/components/ui";
import type { PortalDashboardData } from "@/lib/learning/portal-types";
import { PortalFrame, usePortalResource } from "./portal-resource";
import { Dashboard as LegacyDashboard } from "./dashboard";
const date = (value: string) => new Date(value).toLocaleString("en-GB");
export function PortalDashboard() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => {
    const client = learningClient();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session?.user));
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const signedOut = !learningClient() || signedIn === false;
  return (
    <>
      <PageIntro title="Learning dashboard">
        {signedOut ? (
          <p>Sign in to see your progress and pick up where you left off.</p>
        ) : signedIn ? (
          <p>Your courses, practical milestones and saved quiz results.</p>
        ) : null}
      </PageIntro>
      <section className="container section">
        {signedOut ? (
          <div className="dashboard-signin">
            <Account />
          </div>
        ) : signedIn === null ? (
          <p role="status">Checking your session…</p>
        ) : (
          <SignedInDashboard />
        )}
      </section>
    </>
  );
}
function SignedInDashboard() {
  const state = usePortalResource<PortalDashboardData>("portal_dashboard", {});
  if (state.data?.legacy_courses && state.data.courses_started === 0)
    return <LegacyDashboard />;
  return (
    <PortalFrame {...state} retry={state.load}>
      {state.data && (
        <>
          <nav className="learning-actions" aria-label="Dashboard navigation">
            <Link href="/learn/">Browse courses</Link>
            <Link href="/account/">Manage account</Link>
            {state.data.admin && (
              <Link href="/admin/">Learning administration</Link>
            )}
          </nav>
          <h2>Your learning progress</h2>
          {state.data.unavailable_courses > 0 && (
            <p>
              {state.data.unavailable_courses} previously started course(s) are
              unavailable. Your recorded results have been retained.
            </p>
          )}
          {state.data.courses.length === 0 && (
            <section className="learning-panel">
              <h3>Choose your next course</h3>
              <p>
                Your learning progress will appear here when you start a title.
              </p>
              <Link className="button" href="/learn/">
                Explore learning
              </Link>
            </section>
          )}
          {state.data.courses.map((course) => (
            <section
              className="learning-panel dashboard-course"
              key={course.id}
              aria-label={`Course progress: ${course.title}`}
            >
              <h2>
                <Link href={`/learn/course/?id=${course.id}`}>
                  {course.title}
                </Link>
              </h2>
              <p>
                {course.completed_titles} of {course.title_count} titles
                complete ({course.percentage}%).
              </p>
              <progress
                aria-label={`Title completion for ${course.title}`}
                value={course.completed_titles}
                max={Math.max(1, course.title_count)}
              />
              <ol className="portal-title-list">
                {course.titles.map((t) => (
                  <li key={t.id}>
                    <h3>
                      <Link href={`/learn/title/?id=${t.id}`}>{t.title}</Link>
                    </h3>
                    <p>
                      {t.progress.title_completed
                        ? "Complete"
                        : t.started
                          ? "In progress"
                          : "Not started"}{" "}
                      · Quiz:{" "}
                      {t.progress.quiz_completed
                        ? "Passed"
                        : t.progress.attempts_count
                          ? "In progress"
                          : "Not started"}
                    </p>
                    <p>
                      Best quiz score:{" "}
                      {t.progress.best_score === null
                        ? "No submitted quiz"
                        : `${t.progress.best_score}%`}
                      {t.progress.best_score_at && (
                        <>
                          {" "}
                          ·{" "}
                          <time dateTime={t.progress.best_score_at}>
                            {date(t.progress.best_score_at)}
                          </time>
                        </>
                      )}
                    </p>
                    <p>
                      Practical challenges: {t.progress.completed_challenges} of{" "}
                      {t.progress.challenge_count} assigned completed (
                      {t.progress.practical_percentage}%).
                    </p>
                    <Link
                      className="text-link"
                      href={`/learn/title/?id=${t.id}`}
                    >
                      {t.progress.title_completed
                        ? "Revisit title"
                        : "Continue learning"}
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          <section className="dashboard-summary" aria-label="Learning summary">
            <h2>Learning summary</h2>
            <dl className="portal-statistics learning-panel">
              <div>
                <dt>Courses started</dt>
                <dd>{state.data.courses_started}</dd>
              </div>
              <div>
                <dt>Titles attempted</dt>
                <dd>{state.data.titles_attempted}</dd>
              </div>
              <div>
                <dt>Practical challenges completed</dt>
                <dd>
                  {state.data.practical_completed} of{" "}
                  {state.data.practical_assigned} assigned
                </dd>
              </div>
              <div>
                <dt>Practical completion</dt>
                <dd>{state.data.practical_percentage}%</dd>
              </div>
            </dl>
            <p>
              Title completion requires a quiz score above 80% and completion of
              every assigned practical challenge. Practical work is
              self-assessed.
            </p>
          </section>
          <section className="learning-panel">
            <h2>Recent title quizzes</h2>
            {state.data.latest_attempts.length ? (
              <ul className="portal-history">
                {state.data.latest_attempts.map((a) => (
                  <li key={a.id}>
                    {a.available ? (
                      <Link href={`/learn/assessment/?id=${a.id}`}>
                        {a.title_name}:{" "}
                        {a.state === "submitted"
                          ? `${a.score}% (${a.passed ? "passed" : "not passed"})`
                          : "Resume quiz"}
                      </Link>
                    ) : (
                      <span>
                        {a.title_name}:{" "}
                        {a.state === "submitted"
                          ? `${a.score}%`
                          : "Incomplete attempt"}{" "}
                        · Content unavailable
                      </span>
                    )}
                    <br />
                    <time dateTime={a.submitted_at ?? a.created_at}>
                      {date(a.submitted_at ?? a.created_at)}
                    </time>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No title quizzes attempted yet.</p>
            )}
          </section>
          {state.data.legacy_courses > 0 && (
            <section aria-label="Earlier lesson progress">
              <h2>Earlier lesson progress</h2>
              <p>
                Your title-based progress is shown above; earlier lesson records
                remain below.
              </p>
              <LegacyDashboard />
            </section>
          )}
        </>
      )}
    </PortalFrame>
  );
}
