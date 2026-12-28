import { Suspense } from "react";
import { PageIntro } from "@/components/ui";
import { Account } from "@/components/learning/account";

export const metadata = {
  title: "Request account deletion",
  robots: { index: false, follow: false },
};

export default function AccountDeletionPage() {
  return (
    <>
      <PageIntro title="Request account deletion">{null}</PageIntro>
      <section className="container section">
        <Suspense fallback={<p role="status">Loading account…</p>}>
          <Account view="deletion" />
        </Suspense>
      </section>
    </>
  );
}
