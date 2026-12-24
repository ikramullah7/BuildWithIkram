import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { Learner } from "@/components/learning/learner";
export const metadata = {
  title: "Check your understanding",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <>
      <PageIntro label="Learn" title={"Check your understanding"}>
        <p>
          Answer each question, receive feedback and retry whenever you need to.
        </p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading learning…</p>}>
          <Learner view="quiz" />
        </Suspense>
      </section>
    </>
  );
}
