"use client";
import type { AdminActions } from "./admin";
import type { AdminTitleDetail } from "@/lib/learning/admin-types";
import { adminUrl } from "@/lib/learning/admin-navigation";
import { AdminLink } from "./admin-curriculum";

export function TitleReview({
  actions,
  record,
  tab,
}: {
  actions: AdminActions;
  record: AdminTitleDetail;
  tab: string;
}) {
  const selected = ["quiz", "challenges", "video"].includes(tab) ? tab : "quiz";
  return (
    <div className="admin-title-review">
      <div className="admin-toolbar">
        <AdminLink
          actions={actions}
          href={adminUrl("course", { course: record.course_id })}
        >
          Back to titles
        </AdminLink>
        <AdminLink
          actions={actions}
          href={adminUrl("edit-title", {
            course: record.course_id,
            title: record.id,
          })}
          className="button"
        >
          Edit title
        </AdminLink>
      </div>
      <nav className="admin-tabs" aria-label="Title sections">
        {[
          ["quiz", "Quiz"],
          ["challenges", "Practical Challenges"],
          ["video", "YouTube Video"],
        ].map(([key, label]) => (
          <AdminLink
            key={key}
            actions={actions}
            href={adminUrl("title", {
              course: record.course_id,
              title: record.id,
              tab: key,
            })}
            current={selected === key}
          >
            {label}
          </AdminLink>
        ))}
      </nav>
      {selected === "quiz" && (
        <section aria-labelledby="title-quiz-heading">
          <h2 id="title-quiz-heading">Quiz</h2>
          <p>
            {record.questions.length} stored questions. Correct answers are
            shown for administrator review.
          </p>
          <ol className="admin-review-list">
            {record.questions.map((q, i) => (
              <li key={i}>
                <h3>{q.prompt}</h3>
                <ol type="A" className="admin-review-options">
                  {q.options.map((option, index) => (
                    <li key={index}>
                      <span>{option}</span>
                      {(q.correct_indices ?? [q.correct_index]).includes(
                        index,
                      ) && (
                        <strong className="admin-correct-answer">
                          Correct answer
                        </strong>
                      )}
                    </li>
                  ))}
                </ol>
                {q.explanation && (
                  <p>
                    <strong>Explanation: </strong>
                    {q.explanation}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      {selected === "challenges" && (
        <section aria-labelledby="title-challenges-heading">
          <h2 id="title-challenges-heading">Practical Challenges</h2>
          <p>{record.challenges.length} stored challenges.</p>
          <ol className="admin-review-list">
            {record.challenges.map((c, i) => (
              <li key={i}>
                <h3>{c.title}</h3>
                {c.instructions && (
                  <pre className="admin-solution">{c.instructions}</pre>
                )}
                {c.expected_outcomes && (
                  <>
                    <h4>Expected outcomes</h4>
                    <pre className="admin-solution">{c.expected_outcomes}</pre>
                  </>
                )}
                <h4>Solution</h4>
                <pre className="admin-solution">{c.solution}</pre>
              </li>
            ))}
          </ol>
        </section>
      )}
      {selected === "video" && (
        <section className="admin-panel" aria-labelledby="title-video-heading">
          <h2 id="title-video-heading">YouTube Video</h2>
          <p>
            <a
              href={record.youtube_url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {record.youtube_url}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </p>
        </section>
      )}
    </div>
  );
}
