import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { PortalPractice } from "@/components/learning/portal-practice";
export const metadata = {
  title: "Your practical challenges",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <>
      <PageIntro label="Learn" title="Put it into practice">
        <p>Attempt your assigned challenges, then record your progress.</p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading challenges…</p>}>
          <PortalPractice />
        </Suspense>
      </section>
    </>
  );
}
