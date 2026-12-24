import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { Account } from "@/components/learning/account";
export const metadata = {
  title: "Learning account",
  robots: { index: false, follow: false },
};
export default function AccountPage() {
  return (
    <>
      <PageIntro label="Learning account" title="Your place to keep learning">
        <p>
          Sign in to save your practical steps and quiz results across devices.
        </p>
      </PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading account…</p>}>
          <Account />
        </Suspense>
      </section>
    </>
  );
}
