import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { PortalQuiz } from "@/components/learning/portal-quiz";
export const metadata = {
  title: "Your title quiz",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <>
      <PageIntro label="Learn" title="Check your understanding">
        <p>Answer the selected questions and review your progress.</p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading quiz…</p>}>
          <PortalQuiz />
        </Suspense>
      </section>
    </>
  );
}
