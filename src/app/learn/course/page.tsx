import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { PortalCourse } from "@/components/learning/portal-navigation";
export const metadata = {
  title: "Your course",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <>
      <PageIntro label="Learn" title={"Your course"}>
        <p>Choose a title and continue your saved learning.</p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading learning…</p>}>
          <PortalCourse />
        </Suspense>
      </section>
    </>
  );
}
