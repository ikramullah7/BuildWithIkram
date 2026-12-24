import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { PortalTitle } from "@/components/learning/portal-navigation";
export const metadata = {
  title: "Your learning title",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <>
      <PageIntro label="Learn" title="Your learning">
        <p>Watch the lesson, check your understanding and practise.</p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading learning…</p>}>
          <PortalTitle />
        </Suspense>
      </section>
    </>
  );
}
