import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { Learner } from "@/components/learning/learner";
export const metadata = {
  title: "Put learning into practice",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <>
      <PageIntro label="Learn" title={"Put learning into practice"}>
        <p>
          Follow the instructions, confirm your practical steps and check your
          understanding.
        </p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading learning…</p>}>
          <Learner view="lesson" />
        </Suspense>
      </section>
    </>
  );
}
