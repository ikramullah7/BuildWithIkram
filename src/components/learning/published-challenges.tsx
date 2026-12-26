"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rpc } from "@/lib/learning/client";

type PublishedChallenge = {
  id: string;
  title: string;
  title_id: string;
  title_name: string;
  course_title: string;
  demonstration: boolean;
};

export function PublishedChallenges({ limit }: { limit?: number }) {
  const pageSize = limit ?? 20;
  const [offset, setOffset] = useState(0);
  const [items, setItems] = useState<PublishedChallenge[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const results = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!loading && restoreFocus.current) {
      results.current?.focus();
      restoreFocus.current = false;
    }
  }, [loading]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void (async () => {
      setLoading(true);
      setError(false);
      setItems([]);
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const data = await rpc<PublishedChallenge[]>(
          "published_challenges",
          { page_size: pageSize + (limit ? 0 : 1), page_offset: offset },
          controller.signal,
        );
        if (active) {
          setItems(data.slice(0, pageSize));
          setHasNext(!limit && data.length > pageSize);
        }
      } catch {
        if (active) setError(true);
      } finally {
        clearTimeout(timeout);
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [limit, offset, pageSize, revision]);

  return (
    <div
      ref={results}
      role="region"
      aria-label="Published challenge results"
      tabIndex={-1}
    >
      {loading ? (
        <p role="status">Loading published challenges…</p>
      ) : error ? (
        <div>
          <p role="alert">Challenges could not be loaded. Please try again.</p>
          <button
            className="button button-secondary"
            onClick={() => {
              restoreFocus.current = true;
              setRevision((value) => value + 1);
            }}
          >
            Retry loading challenges
          </button>
        </div>
      ) : (
        <>
          {!items.length ? (
            <p role="status">No published challenges are available yet.</p>
          ) : (
            <ol
              className={limit ? "home-challenge-list" : "challenge-directory"}
              start={offset + 1}
            >
              {items.map((challenge, index) => (
                <li key={challenge.id}>
                  <span
                    className="learning-challenge-number"
                    aria-hidden="true"
                  >
                    {String(offset + index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="learning-challenge-topic">
                      {challenge.course_title} · {challenge.title_name}
                    </p>
                    {challenge.demonstration && (
                      <p className="eyebrow">Local demonstration material</p>
                    )}
                    {limit ? (
                      <h3>
                        {offset === 0 && index === 0 ? (
                          <Link href={`/learn/title/?id=${challenge.title_id}`}>
                            {challenge.title}
                          </Link>
                        ) : (
                          challenge.title
                        )}
                      </h3>
                    ) : (
                      <h2>
                        {offset === 0 && index === 0 ? (
                          <Link href={`/learn/title/?id=${challenge.title_id}`}>
                            {challenge.title}
                          </Link>
                        ) : (
                          challenge.title
                        )}
                      </h2>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
          {!limit && (
            <nav className="learning-actions" aria-label="Challenge pages">
              <button
                className="button button-secondary"
                disabled={offset === 0}
                onClick={() => {
                  restoreFocus.current = true;
                  setOffset(Math.max(0, offset - pageSize));
                }}
              >
                Previous challenges
              </button>
              <p role="status">Page {offset / pageSize + 1}</p>
              <button
                className="button button-secondary"
                disabled={!hasNext}
                onClick={() => {
                  restoreFocus.current = true;
                  setOffset(offset + pageSize);
                }}
              >
                Next challenges
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
