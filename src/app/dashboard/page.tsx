import { Suspense } from "react";
import { PortalDashboard } from "@/components/learning/portal-dashboard";
export const metadata = {
  title: "Learning dashboard",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <Suspense fallback={<p role="status">Checking your session…</p>}>
      <PortalDashboard />
    </Suspense>
  );
}
