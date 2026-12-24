import Link from "next/link";
import { PageIntro, Button } from "@/components/ui";
import { Arrow } from "@/components/icons";
import { challenges } from "@/lib/challenges";
import { metadata as meta } from "@/lib/seo";
export const metadata = meta(
  "Practical challenge previews",
  "Explore ten planned practical challenges in Linux, Git, containers, troubleshooting and automation. Full challenge briefs are coming soon.",
  "/challenges/",
);
export default function Challenges() {
  return (
    <>
      <PageIntro
        label="Put it into practice"
        title="Build confidence with a small challenge."
      >
        <p>
          Choose a topic to work towards after a lesson. These are planned
          challenge previews; they are not available to start yet.
        </p>
      </PageIntro>
      <section
        className="container section-bottom"
        aria-label="Planned challenges"
      >
        <ol className="challenge-directory">
          {challenges.map((challenge, index) => (
            <li id={challenge.slug} key={challenge.slug}>
              <span className="learning-challenge-number" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div>
                <p className="learning-challenge-topic">{challenge.topic}</p>
                <h2>{challenge.title}</h2>
                <p>{challenge.goal}</p>
                <span className="learning-coming-soon">Coming soon</span>
              </div>
            </li>
          ))}
        </ol>
        <div className="learning-challenge-note">
          <h2>Learn while the challenges take shape.</h2>
          <p>
            The learning catalogue is the place to find available lessons and
            practical activities.
          </p>
          <Button href="/learn/">
            Explore learning
            <Arrow />
          </Button>
          <Link className="text-link" href="/">
            Back to the homepage
          </Link>
        </div>
      </section>
    </>
  );
}
