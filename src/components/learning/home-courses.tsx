"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Arrow } from "@/components/icons";
import { learningClient } from "@/lib/learning/client";
import styles from "@/app/home.module.css";

type HomeCourse = {
  id: string;
  title: string;
  description: string;
  demonstration: boolean;
};

function TerminalIllustration() {
  return (
    <div className={styles.courseArt} aria-hidden="true">
      <div className={styles.terminal}>
        <div className={styles.terminalBar}>
          <i />
          <i />
          <i />
          <span>your learning workspace</span>
        </div>
        <div className={styles.terminalBody}>
          <span>&gt;_</span>
          <div className={styles.terminalLines}>
            <i />
            <i />
            <i />
          </div>
          <div className={styles.terminalPrompt}>
            <span>$</span>
            <i />
          </div>
        </div>
      </div>
      <span className={styles.artCaption}>Watch. Practise. Understand.</span>
    </div>
  );
}

export function HomeCourses() {
  const [courses, setCourses] = useState<HomeCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const region = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  useEffect(() => {
    if (!loading && restoreFocus.current) {
      region.current?.focus();
      restoreFocus.current = false;
    }
  }, [loading]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 12000);
    void (async () => {
      setLoading(true);
      setError(false);
      setCourses([]);
      try {
        const client = learningClient();
        if (!client) throw new Error("Learning services are unavailable.");
        const result = await client
          .from("courses")
          .select("id,title,description,demonstration")
          .eq("status", "published")
          .order("created_at")
          .order("id")
          .limit(3)
          .abortSignal(controller.signal);
        if (result.error) throw result.error;
        if (active) setCourses(result.data ?? []);
      } catch {
        if (active) setError(true);
      } finally {
        clearTimeout(timer);
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [revision]);

  return (
    <div
      ref={region}
      role="region"
      aria-label="Published courses"
      tabIndex={-1}
    >
      {loading ? (
        <p role="status" className={styles.feedState}>
          Loading published courses…
        </p>
      ) : error ? (
        <div className={styles.feedState}>
          <p role="alert">Courses could not be loaded. Please try again.</p>
          <button
            className="button button-secondary"
            onClick={() => {
              restoreFocus.current = true;
              setRevision((value) => value + 1);
            }}
          >
            Retry loading courses
          </button>
        </div>
      ) : !courses.length ? (
        <p role="status" className={styles.feedState}>
          No courses have been published yet.
        </p>
      ) : (
        <div className={styles.courseList}>
          {courses.map((course) => (
            <article key={course.id} className={styles.course}>
              <div className={styles.courseCopy}>
                <p className={styles.courseTag}>
                  {course.demonstration
                    ? "Local demonstration material"
                    : "Practical course"}
                </p>
                <h3>{course.title}</h3>
                {course.description && (
                  <p className={styles.courseDescription}>
                    {course.description}
                  </p>
                )}
                <Link
                  href={`/learn/course/?id=${course.id}`}
                  className="button"
                  aria-label={`View course: ${course.title}`}
                >
                  View course
                  <Arrow />
                </Link>
              </div>
              <TerminalIllustration />
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
