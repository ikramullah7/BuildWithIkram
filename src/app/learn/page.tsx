import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { Learner } from "@/components/learning/learner";
import { metadata as meta } from "@/lib/seo";
export const metadata = meta(
  "Learn by doing",
  "Follow practical lessons, confirm your activities and check your understanding with saved progress and quiz feedback.",
  "/learn/",
);
export default function Page() {
  return (
    <>
      <PageIntro label="Learn" title={"Learn by doing"}>
        <p>
          Watch, practise and check your understanding. Save your progress as
          you go.
        </p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading learning…</p>}>
          <Learner view="catalogue" />
        </Suspense>
      </section>
    </>
  );
}
