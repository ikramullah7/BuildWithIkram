"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type {
  PortalPracticeData,
  PortalChallenge,
} from "@/lib/learning/portal-types";
import { PortalFrame, usePortalResource } from "./portal-resource";
import { TitleProgress } from "./portal-navigation";
export function PortalPractice() {
  const params = useSearchParams();
  const id = params.get("id") ?? "",
    challengeId = params.get("challenge");
  const state = usePortalResource<PortalPracticeData>("portal_practice", {
    assignment: id,
  });
  const selected = state.data?.challenges.find((c) => c.id === challengeId);
  return (
    <PortalFrame {...state} retry={state.load}>
      {state.data && (
        <>
          <nav className="learning-actions" aria-label="Learning navigation">
            <Link href={`/learn/title/?id=${state.data.title_id}`}>
              Back to title
            </Link>
            {challengeId && (
              <Link href={`/learn/practice/?id=${id}`}>
                All assigned challenges
              </Link>
            )}
            <Link href="/dashboard/">Your dashboard</Link>
          </nav>
          <h2>{state.data.title_name}: practical challenges</h2>
          {challengeId ? (
            selected ? (
              <ChallengeDetails
                key={selected.id}
                challenge={selected}
                busy={state.busy}
                complete={async (completed) => {
                  const next = await state.action<PortalPracticeData>(
                    "portal_complete_challenge",
                    { challenge: selected.id, completed },
                  );
                  if (next) state.replace(next);
                }}
                reveal={() =>
                  state.action<string>("portal_reveal_solution", {
                    challenge: selected.id,
                  })
                }
              />
            ) : (
              <p>This challenge is not part of your assignment.</p>
            )
          ) : (
            <>
              <p>
                Your {state.data.challenges.length} assigned challenges stay the
                same when you return. Open each challenge to read its
                instructions and record your completion.
              </p>
              <ol className="portal-title-list">
                {state.data.challenges.map((c) => (
                  <li key={c.id}>
                    <h3>
                      <Link
                        href={`/learn/practice/?id=${id}&challenge=${c.id}`}
                      >
                        {c.title}
                      </Link>
                    </h3>
                    <p>{c.completed ? "Completed" : "Not completed"}</p>
                  </li>
                ))}
              </ol>
            </>
          )}
          <TitleProgress progress={state.data.progress} />
        </>
      )}
    </PortalFrame>
  );
}
function ChallengeDetails({
  challenge,
  busy,
  complete,
  reveal,
}: {
  challenge: PortalChallenge;
  busy: boolean;
  complete: (completed: boolean) => Promise<void>;
  reveal: () => Promise<string | undefined>;
}) {
  const [solution, setSolution] = useState<string | null>(null);
  const [pendingCompletion, setPendingCompletion] = useState<boolean | null>(
    null,
  );
  return (
    <section className="learning-panel">
      <h3>{challenge.title}</h3>
      <h4>Instructions</h4>
      {challenge.instructions ? (
        <pre className="portal-text">{challenge.instructions}</pre>
      ) : (
        <p>No instructions have been provided for this challenge.</p>
      )}
      <h4>Expected outcomes</h4>
      {challenge.expected_outcomes ? (
        <pre className="portal-text">{challenge.expected_outcomes}</pre>
      ) : (
        <p>
          No separate expected outcome has been provided. Read the requirements
          in the instructions.
        </p>
      )}
      <p>
        Completion is self-assessed. Mark this challenge complete when you
        believe you have finished it.
      </p>
      <label className="portal-option">
        <input
          type="checkbox"
          checked={pendingCompletion ?? challenge.completed}
          disabled={busy}
          onChange={(e) => {
            const checked = e.target.checked;
            setSolution(null);
            setPendingCompletion(checked);
            void complete(checked).finally(() => setPendingCompletion(null));
          }}
        />
        <span>I have completed this challenge</span>
      </label>
      <button
        className="button button-secondary"
        disabled={busy || !challenge.completed}
        onClick={async () => {
          const value = await reveal();
          if (value !== undefined) setSolution(value);
        }}
      >
        Reveal Solution
      </button>
      {!challenge.completed && (
        <p>Record completion to enable the solution button.</p>
      )}
      {solution !== null && challenge.completed && (
        <section className="portal-feedback" aria-label="Challenge solution">
          <h4>Solution</h4>
          <pre className="portal-text">{solution}</pre>
        </section>
      )}
    </section>
  );
}
