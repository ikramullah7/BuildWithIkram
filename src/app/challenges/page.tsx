import Link from "next/link";
import { PageIntro, Button } from "@/components/ui";
import { Arrow } from "@/components/icons";
import { PublishedChallenges } from "@/components/learning/published-challenges";
import { metadata as meta } from "@/lib/seo";
export const metadata = meta(
  "Practical challenges",
  "Explore practical challenges from published courses and open a lesson to practise what you learn.",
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
          Explore challenges from published courses, then open a lesson to watch
          the video and begin your practice. Your assigned activities and
          progress are saved when you sign in.
        </p>
      </PageIntro>
      <section
        className="container section-bottom"
        aria-label="Published challenges"
      >
        <PublishedChallenges />
        <div className="learning-challenge-note">
          <h2>Find a course to practise with.</h2>
          <p>
            The learning catalogue is the place to find available courses and
            practical activities.
          </p>
          <Button href="/learn/">
            Explore courses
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
