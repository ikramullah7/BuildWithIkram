"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

// Resolve the theme during prerender and navigation, without an effect or
// global class mutation that could briefly restyle the administration area.
export function SiteTheme({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const admin = pathname === "/admin" || pathname.startsWith("/admin/");
  const learner =
    pathname === "/learn" ||
    pathname.startsWith("/learn/") ||
    pathname === "/dashboard" ||
    pathname === "/dashboard/" ||
    pathname === "/account" ||
    pathname === "/account/";
  const account = pathname === "/account" || pathname === "/account/";
  const dashboard = pathname === "/dashboard" || pathname === "/dashboard/";
  return (
    <div
      className={
        admin
          ? "admin-theme"
          : [
              "clear-blue-site",
              learner && "learner-site",
              account && "account-site",
              dashboard && "dashboard-site",
            ]
              .filter(Boolean)
              .join(" ")
      }
    >
      {children}
    </div>
  );
}
