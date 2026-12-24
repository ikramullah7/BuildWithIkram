import { Suspense } from "react";
import { Admin } from "@/components/learning/admin-entry";
export const metadata = {
  title: "Learning administration",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <Suspense
      fallback={
        <p className="container" role="status">
          Loading administration…
        </p>
      }
    >
      <Admin />
    </Suspense>
  );
}
