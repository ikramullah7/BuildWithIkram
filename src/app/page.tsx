import Link from "next/link";
import { Arrow } from "@/components/icons";
import { Button } from "@/components/ui";
import { PublishedChallenges } from "@/components/learning/published-challenges";
import { HomeCourses } from "@/components/learning/home-courses";
import { site } from "@/config/site";
import { metadata as meta } from "@/lib/seo";
import styles from "./home.module.css";

export const metadata = meta(
  "Learn, practise and build",
  site.description,
  "/",
);

function LearningIcon({ kind }: { kind: "watch" | "practise" | "check" }) {
  return (
    <svg
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === "watch" ? (
        <>
          <rect x="5" y="7" width="30" height="23" rx="4" />
          <path d="m17 13 9 6-9 6Z M3 34h34" />
        </>
      ) : kind === "practise" ? (
        <>
          <path d="m13 12-8 8 8 8m14-16 8 8-8 8M23 7l-6 26" />
        </>
      ) : (
        <>
          <rect x="8" y="7" width="25" height="29" rx="4" />
          <rect
            x="15"
            y="3"
            width="11"
            height="7"
            rx="3"
            fill="currentColor"
            stroke="none"
          />
          <path d="m14 19 3 3 7-8m-10 15h12" />
        </>
      )}
    </svg>
  );
}

export default function Home() {
  return (
    <div className={styles.home}>
      <div className={styles.opening}>
        <section className={styles.hero} aria-labelledby="home-heading">
          <div className={styles.heroCopy}>
            <p className={styles.eyebrow}>Practical learning with Ikram</p>
            <h1 id="home-heading">
              Build practical skills, one course at a time.
            </h1>
            <p className={styles.intro}>
              Follow my video lessons, put what you learn into practice, and
              check your understanding with quizzes and practical challenges.
            </p>
            <div className={`hero-actions ${styles.heroActions}`}>
              <Button href="/learn/">
                Explore courses
                <Arrow />
              </Button>
            </div>
          </div>
          <section className={styles.process} aria-label="How learning works">
            <ol>
              {(
                [
                  ["watch", "Watch", "Follow my video lessons on YouTube."],
                  [
                    "practise",
                    "Practise",
                    "Apply what you learn with practical activities.",
                  ],
                  [
                    "check",
                    "Check your understanding",
                    "Use quizzes to check what you have learnt.",
                  ],
                ] as const
              ).map(([kind, title, text]) => (
                <li key={kind}>
                  <LearningIcon kind={kind} />
                  <div>
                    <h2>{title}</h2>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </section>
      </div>

      <section
        className={styles.section}
        aria-labelledby="home-courses-heading"
      >
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>Choose your next step</p>
            <h2 id="home-courses-heading">Find your starting point</h2>
          </div>
          <Link href="/learn/" className={styles.sectionLink}>
            View all courses
            <Arrow />
          </Link>
        </div>
        <HomeCourses />
      </section>

      <section
        className={`${styles.section} ${styles.practice}`}
        aria-labelledby="home-practice-heading"
      >
        <div className={styles.sectionHeading}>
          <div>
            <p className={styles.eyebrow}>Build your confidence</p>
            <h2 id="home-practice-heading">Put it into practice</h2>
          </div>
          <Link href="/challenges/" className={styles.sectionLink}>
            View all challenges
            <Arrow />
          </Link>
        </div>
        <p className={styles.sectionIntro}>
          Explore practical challenges from published courses. Start with the
          first entry, or find a course to guide your practice.
        </p>
        <PublishedChallenges limit={10} />
        <p className={styles.practiceNote}>
          Practical activities are self-assessed. Quizzes check your
          understanding.
        </p>
      </section>

      <section className={styles.nextStep} aria-labelledby="home-next-heading">
        <div>
          <p className={styles.eyebrow}>A little progress, at your pace</p>
          <h2 id="home-next-heading">Start with one course.</h2>
          <p>Watch, try it yourself and build on what you learn.</p>
        </div>
        <Button href="/learn/">
          Find a course
          <Arrow />
        </Button>
      </section>
    </div>
  );
}
