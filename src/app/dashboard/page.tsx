import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { PortalDashboard } from "@/components/learning/portal-dashboard";
export const metadata = {
  title: "Learning dashboard",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <>
      <PageIntro
        label="Your dashboard"
        title="Keep building your understanding"
      >
        <p>Your courses, practical milestones and saved quiz results.</p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading your saved progress…</p>}>
          <PortalDashboard />
        </Suspense>
      </section>
    </>
  );
}
