"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Markdown from "react-markdown";
import { learningClient, rpc } from "@/lib/learning/client";
import type {
  Course,
  Syllabus,
  LessonDetail,
  Attempt,
} from "@/lib/learning/types";
import { progress } from "@/lib/learning/rules";

type View = "catalogue" | "course" | "lesson" | "quiz";
export function Learner({ view }: { view: View }) {
  const router = useRouter();
  const id = useSearchParams().get("id");
  const [courses, setCourses] = useState<Course[]>([]);
  const [syllabus, setSyllabus] = useState<Syllabus | null>(null);
  const [detail, setDetail] = useState<LessonDetail | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [video, setVideo] = useState(false);
  const sequence = useRef(0);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (signal?.aborted) return;
      const request = ++sequence.current;
      const active = () => !signal?.aborted && sequence.current === request;
      setLoading(true);
      setBusy(false);
      setError("");
      setSyllabus(null);
      setDetail(null);
      setAttempt(null);
      setCourses([]);
      setAnswers({});
      setVideo(false);
      try {
        const client = learningClient();
        if (!client)
          throw new Error(
            "Learning services are not configured on this site yet.",
          );
        if (view === "catalogue") {
          const { data, error } = await client
            .from("courses")
            .select("*")
            .eq("status", "published")
            .order("created_at");
          if (error) throw error;
          if (active()) setCourses(data ?? []);
        } else {
          if (!id)
            throw new Error(
              "Choose a course or lesson from the Learn catalogue.",
            );
          if (view === "course") {
            const data = await rpc<Syllabus>("course_syllabus", { course: id });
            if (active()) setSyllabus(data);
          } else if (view === "lesson") {
            const data = await rpc<LessonDetail>("lesson_detail", {
              lesson: id,
            });
            if (active()) setDetail(data);
          } else {
            const data = await rpc<Attempt>("attempt_detail", { attempt: id });
            if (!active()) return;
            setAttempt(data);
            if (data.state === "open") {
              try {
                const saved = JSON.parse(
                  sessionStorage.getItem(`quiz-${id}`) ?? "{}",
                );
                setAnswers(
                  Object.fromEntries(
                    Object.entries(saved).filter(([qid, oid]) =>
                      data.questions.some(
                        (q) =>
                          q.id === qid && q.options.some((o) => o.id === oid),
                      ),
                    ),
                  ) as Record<string, string>,
                );
              } catch {
                /* Assigned questions remain saved even without browser storage. */
              }
            }
          }
        }
      } catch (e) {
        if (active())
          setError(
            e instanceof Error
              ? e.message
              : "Unable to connect. Check your connection and try again.",
          );
      } finally {
        if (active()) setLoading(false);
      }
    },
    [view, id],
  );
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    const subscription = learningClient()?.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && view !== "catalogue") {
        sequence.current += 1;
        setDetail(null);
        setAttempt(null);
        setSyllabus(null);
        setAnswers({});
        setBusy(false);
        setLoading(false);
        setError("Your session has ended. Sign in again to continue.");
        try {
          for (const key of Object.keys(sessionStorage))
            if (key.startsWith("quiz-")) sessionStorage.removeItem(key);
        } catch {}
      }
    });
    return () => {
      subscription?.data.subscription.unsubscribe();
      controller.abort();
      sequence.current += 1;
    };
  }, [load, view]);
  async function act(action: (current: () => boolean) => Promise<void>) {
    if (busy) return;
    const request = sequence.current;
    const current = () => sequence.current === request;
    setBusy(true);
    setError("");
    try {
      await action(current);
    } catch (e) {
      if (current())
        setError(e instanceof Error ? e.message : "Request failed. Try again.");
    } finally {
      if (current()) setBusy(false);
    }
  }
  async function start(lesson: string) {
    const request = sequence.current;
    const data = await rpc<Attempt>("start_attempt", { lesson });
    if (request !== sequence.current) return;
    router.push(`/learn/quiz/?id=${encodeURIComponent(data.id)}`);
  }
  if (loading) return <p role="status">Loading your learning…</p>;
  return (
    <div className="learning-app">
      {error && (
        <div className="learning-panel">
          <p role="alert">{error}</p>
          <div className="learning-actions">
            <button
              className="button button-secondary"
              disabled={busy}
              onClick={() => void load()}
            >
              Try loading again
            </button>
            <Link href="/account/">Sign in</Link>
            <Link href="/learn/">Learn catalogue</Link>
          </div>
        </div>
      )}
      {view === "catalogue" && !error && (
        <>
          {courses.length === 0 ? (
            <p>No courses have been published yet.</p>
          ) : (
            courses.map((c) => (
              <article className="learning-row" key={c.id}>
                {c.demonstration && (
                  <p className="eyebrow">Local demonstration material</p>
                )}
                <h2>
                  <Link href={`/learn/course/?id=${c.id}`}>{c.title}</Link>
                </h2>
                <p>{c.description}</p>
              </article>
            ))
          )}
        </>
      )}
      {syllabus && (
        <>
          <h2>{syllabus.course.title}</h2>
          {syllabus.course.demonstration && (
            <p className="learning-notice">
              Demonstration material. This course is not owner-approved
              production teaching.
            </p>
          )}
          <p>{syllabus.course.description}</p>
          {!syllabus.enrolled && (
            <button
              className="button"
              disabled={busy}
              onClick={() =>
                void act(async (current) => {
                  await rpc("enrol", { course: syllabus.course.id });
                  if (current()) await load();
                })
              }
            >
              Enrol in this course
            </button>
          )}
          <p>
            {progress(syllabus.lessons).completed} of{" "}
            {progress(syllabus.lessons).total} required lessons complete (
            {progress(syllabus.lessons).percentage}%).
          </p>
          {syllabus.modules.map((m) => (
            <section key={m.id} className="learning-row">
              <h3>{m.title}</h3>
              <ol className="learning-syllabus">
                {syllabus.lessons
                  .filter((l) => l.module_id === m.id)
                  .map((l) => (
                    <li key={l.id}>
                      {l.available ? (
                        <Link href={`/learn/lesson/?id=${l.id}`}>
                          {l.title}
                        </Link>
                      ) : (
                        <span>{l.title}</span>
                      )}
                      <p>
                        {l.completed
                          ? "Completed. Revisit any time."
                          : l.available
                            ? "Available"
                            : !syllabus.enrolled
                              ? "Enrol and sign in to begin."
                              : `Locked. Complete: ${l.missing_prerequisites.join(", ") || "required prerequisites"}.`}
                        {!l.required && " Optional lesson."}
                      </p>
                    </li>
                  ))}
              </ol>
            </section>
          ))}
        </>
      )}
      {detail && (
        <>
          <p>
            <Link href={`/learn/course/?id=${detail.lesson.course_id}`}>
              Back to course
            </Link>
          </p>
          <h2>{detail.lesson.title}</h2>
          {detail.completed && (
            <p role="status">
              Lesson completed. Your practical activities were self-confirmed.
            </p>
          )}
          <section className="learning-row">
            <h3>Learning objectives</h3>
            <p>{detail.lesson.objectives}</p>
            <h3>Prerequisites</h3>
            <p>
              {detail.lesson.prerequisites_text ||
                "No additional prerequisites."}
            </p>
          </section>
          {detail.lesson.video_id && (
            <section className="learning-row">
              <h3>Watch</h3>
              {video ? (
                <iframe
                  title={`Video: ${detail.lesson.title}`}
                  className="learning-video"
                  src={`https://www.youtube-nocookie.com/embed/${detail.lesson.video_id}`}
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <>
                  <p>
                    Loading the video connects to YouTube. Watching is optional
                    and does not confirm practical competence.
                  </p>
                  <button
                    className="button button-secondary"
                    onClick={() => setVideo(true)}
                  >
                    Load lesson video
                  </button>
                </>
              )}
            </section>
          )}
          <div className="learning-markdown">
            <Markdown
              skipHtml
              components={{
                img: () => null,
                a: ({ href, children }) => (
                  <a href={href} rel="noopener noreferrer" target="_blank">
                    {children}
                  </a>
                ),
              }}
            >
              {`${detail.lesson.body}\n\n${detail.lesson.practice_body ?? ""}`}
            </Markdown>
          </div>
          <section className="learning-panel">
            <h3>Confirm your practical steps</h3>
            <p>
              These confirmations are your own report; they are not
              independently verified.
            </p>
            {detail.checklist.map((i) => (
              <label key={i.id}>
                <input
                  type="checkbox"
                  checked={i.confirmed}
                  disabled={busy || detail.completed}
                  onChange={(e) => {
                    const confirmed = e.target.checked;
                    setDetail({
                      ...detail,
                      checklist: detail.checklist.map((item) =>
                        item.id === i.id ? { ...item, confirmed } : item,
                      ),
                    });
                    void act(async (current) => {
                      try {
                        await rpc("confirm_checklist", {
                          item: i.id,
                          confirmed,
                        });
                        const refreshed = await rpc<LessonDetail>(
                          "lesson_detail",
                          { lesson: detail.lesson.id },
                        );
                        if (current()) setDetail(refreshed);
                      } catch (e) {
                        if (current()) setDetail(detail);
                        throw e;
                      }
                    });
                  }}
                />
                {i.label}
                {!i.required && " (optional)"}
              </label>
            ))}
            {detail.lesson.quiz_required ? (
              <button
                className="button"
                disabled={busy}
                onClick={() => void act(() => start(detail.lesson.id))}
              >
                {detail.attempts.some((a) => a.state === "open")
                  ? "Resume quiz"
                  : "Start a quiz"}
              </button>
            ) : (
              <p>
                This lesson deliberately has no quiz. Required practical
                confirmations complete it.
              </p>
            )}
          </section>
          <section className="learning-row">
            <h3>Your quiz history</h3>
            {detail.attempts.length ? (
              <ul>
                {detail.attempts.map((a) => (
                  <li key={a.id}>
                    {a.state === "cancelled" ? (
                      "Cancelled attempt"
                    ) : (
                      <Link href={`/learn/quiz/?id=${a.id}`}>
                        {a.state === "open"
                          ? "Resume open attempt"
                          : `${a.passed ? "Passed" : "Not passed"}: ${a.score}/${a.question_count}`}
                      </Link>
                    )}
                    {a.invalidated_at && " (reset by administrator)"}
                  </li>
                ))}
              </ul>
            ) : (
              <p>No attempts yet.</p>
            )}
          </section>
        </>
      )}
      {attempt && (
        <>
          <p>
            <Link href={`/learn/lesson/?id=${attempt.lesson_id}`}>
              Back to lesson
            </Link>
          </p>
          <h2>
            {attempt.state === "open"
              ? "Check your understanding"
              : attempt.passed
                ? "Quiz passed"
                : "Try again when you are ready"}
          </h2>
          <p>
            Pass threshold: {attempt.required_correct} correct answers out of{" "}
            {attempt.question_count}. Every question needs one answer.
          </p>
          {attempt.state === "submitted" && (
            <p role="status">
              Your score: {attempt.score}/{attempt.question_count}.{" "}
              {attempt.invalidated_at
                ? "This result is historical and was reset by an administrator."
                : "Practical confirmations are also required for lesson completion."}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void act(async (current) => {
                const result = await rpc<Attempt>("submit_attempt", {
                  attempt: attempt.id,
                  answers,
                });
                if (current()) setAttempt(result);
                try {
                  sessionStorage.removeItem(`quiz-${attempt.id}`);
                } catch {}
              });
            }}
          >
            {attempt.questions.map((q, index) => (
              <fieldset className="learning-question" key={q.id}>
                <legend>
                  {index + 1}. {q.prompt}
                </legend>
                {q.options.map((o) => (
                  <label key={o.id}>
                    <input
                      type="radio"
                      name={q.id}
                      value={o.id}
                      required
                      checked={
                        (attempt.state === "submitted"
                          ? q.selected_option
                          : answers[q.id]) === o.id
                      }
                      disabled={busy || attempt.state !== "open"}
                      onChange={() => {
                        const next = { ...answers, [q.id]: o.id };
                        setAnswers(next);
                        try {
                          sessionStorage.setItem(
                            `quiz-${attempt.id}`,
                            JSON.stringify(next),
                          );
                        } catch {}
                      }}
                    />
                    {o.label}
                  </label>
                ))}
                {attempt.state === "submitted" && (
                  <p>
                    <strong>
                      {q.correct
                        ? "Correct."
                        : `Correct answer: ${q.options.find((o) => o.id === q.correct_option)?.label}.`}
                    </strong>{" "}
                    {q.explanation}
                  </p>
                )}
              </fieldset>
            ))}
            {attempt.state === "open" && (
              <button className="button" disabled={busy}>
                {busy ? "Submitting…" : "Submit quiz"}
              </button>
            )}
          </form>
          {attempt.state === "submitted" && (
            <button
              className="button"
              disabled={busy}
              onClick={() => void act(() => start(attempt.lesson_id))}
            >
              Try a new quiz
            </button>
          )}
        </>
      )}
    </div>
  );
}
