"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Learner } from "./learner";
import { PortalFrame, usePortalResource } from "./portal-resource";
import type {
  PortalPracticeData,
  PortalAttempt,
} from "@/lib/learning/portal-types";
import type {
  PortalCourseData,
  PortalTitleData,
  PortalProgress,
} from "@/lib/learning/portal-types";
export function TitleProgress({ progress }: { progress: PortalProgress }) {
  return (
    <section className="learning-panel" aria-label="Title progress">
      <h3>Your progress</h3>
      <dl className="portal-statistics">
        <div>
          <dt>Quiz</dt>
          <dd>
            {progress.quiz_completed
              ? "Passed"
              : progress.attempts_count
                ? "In progress"
                : "Not started"}
          </dd>
        </div>
        <div>
          <dt>Best score</dt>
          <dd>
            {progress.best_score === null
              ? "No submitted quiz"
              : `${progress.best_score}%`}
          </dd>
        </div>
        <div>
          <dt>Practical challenges</dt>
          <dd>
            {progress.completed_challenges} of {progress.challenge_count}{" "}
            assigned completed ({progress.practical_percentage}%)
          </dd>
        </div>
        <div>
          <dt>Title</dt>
          <dd>{progress.title_completed ? "Complete" : "In progress"}</dd>
        </div>
      </dl>
    </section>
  );
}
export function PortalCourse() {
  const id = useSearchParams().get("id") ?? "";
  const state = usePortalResource<PortalCourseData>(
    "portal_course",
    { course: id },
    true,
  );
  if (state.data?.mode === "legacy") return <Learner view="course" />;
  return (
    <PortalFrame {...state} retry={state.load}>
      {state.data && (
        <>
          <nav className="learning-actions" aria-label="Learning navigation">
            <Link href="/learn/">All courses</Link>
            <Link href="/dashboard/">Your dashboard</Link>
          </nav>
          <h2>{state.data.course.title}</h2>
          <p>{state.data.course.description}</p>
          <ol className="portal-title-list">
            {state.data.titles.map((t) => (
              <li key={t.id}>
                <h3>
                  <Link href={`/learn/title/?id=${t.id}`}>{t.title}</Link>
                </h3>
                <p>
                  {t.progress?.title_completed
                    ? "Complete"
                    : t.progress?.attempts_count
                      ? "In progress"
                      : "Not started"}
                </p>
              </li>
            ))}
          </ol>
          {state.data.titles.length === 0 && (
            <p>No titles are available in this course yet.</p>
          )}
        </>
      )}
    </PortalFrame>
  );
}
export function PortalTitle() {
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const state = usePortalResource<PortalTitleData>("portal_title", {
    target: id,
  });
  const [video, setVideo] = useState<string | null>(null);
  return (
    <PortalFrame {...state} retry={state.load}>
      {state.data && (
        <>
          <nav className="learning-actions" aria-label="Learning navigation">
            <Link href={`/learn/course/?id=${state.data.course_id}`}>
              {state.data.course_title}
            </Link>
            <Link href="/dashboard/">Your dashboard</Link>
          </nav>
          <h2>{state.data.title}</h2>
          <section className="learning-panel">
            <h3>Lesson video</h3>
            {video === state.data.id ? (
              <iframe
                title={`${state.data.title} — lesson video`}
                src={`https://www.youtube-nocookie.com/embed/${state.data.video_id}`}
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <>
                <p>
                  Load the YouTube video when you are ready to watch. This
                  connects to YouTube.
                </p>
                <button
                  className="button button-secondary"
                  onClick={() => setVideo(state.data!.id)}
                >
                  Load lesson video
                </button>
              </>
            )}
          </section>
          <div className="learning-actions">
            <button
              className="button"
              disabled={state.busy || !state.data.question_count}
              onClick={async () => {
                const attempt = await state.action<PortalAttempt>(
                  "portal_start_quiz",
                  { target: id, retry: false },
                );
                if (attempt) router.push(`/learn/assessment/?id=${attempt.id}`);
              }}
            >
              Take the Quiz
            </button>
            <button
              className="button button-secondary"
              disabled={state.busy || !state.data.challenge_count}
              onClick={async () => {
                const assignment = await state.action<PortalPracticeData>(
                  "portal_start_practice",
                  { target: id },
                );
                if (assignment)
                  router.push(`/learn/practice/?id=${assignment.id}`);
              }}
            >
              Take the Practical Challenge
            </button>
          </div>
          <TitleProgress progress={state.data.progress} />
        </>
      )}
    </PortalFrame>
  );
}
