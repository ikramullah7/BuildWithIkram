"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { useEffect, useRef, useState } from "react";
import { Mark } from "./icons";
import { learningClient } from "@/lib/learning/client";
const links = [
  ["/learn/", "Learn"],
  ["/dashboard/", "Dashboard"],
  ["/challenges/", "Challenges"],
  ["/projects/", "Projects"],
  ["/business/", "Business"],
  ["/about/", "About"],
];
export function Navigation() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(() => !learningClient());
  const [accountOpen, setAccountOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [accountError, setAccountError] = useState("");
  const account = useRef<HTMLDivElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  const signOutPending = useRef(false);
  const router = useRouter();
  useEffect(() => {
    const client = learningClient();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
      if (event === "SIGNED_OUT") {
        try {
          for (const key of Object.keys(sessionStorage))
            if (key.startsWith("quiz-")) sessionStorage.removeItem(key);
        } catch {}
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  useEffect(() => {
    if (!accountOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !account.current?.contains(event.target)
      )
        setAccountOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [accountOpen]);
  return (
    <header className="header">
      <div className="container nav-wrap">
        <Link className="brand" href="/" aria-label="BuildWithIkram home">
          <Mark />
          <span>
            BuildWith<span className="brand-accent">Ikram</span>
          </span>
        </Link>
        <button
          ref={button}
          className="menu-toggle"
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="primary-nav"
          onClick={() => {
            setAccountOpen(false);
            setOpen(!open);
          }}
        >
          {open ? "Close ✕" : "Menu ☰"}
        </button>
        <nav
          id="primary-nav"
          className={open ? "navigation is-open" : "navigation"}
          aria-label="Main navigation"
        >
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              aria-current={
                pathname.startsWith(href.slice(0, -1)) ? "page" : undefined
              }
              onClick={() => setOpen(false)}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div
          className="header-account"
          ref={account}
          onKeyDown={(event) => {
            if (event.key === "Escape" && accountOpen) {
              event.preventDefault();
              event.stopPropagation();
              setAccountOpen(false);
              accountButton.current?.focus();
            }
          }}
        >
          <button
            type="button"
            className="account-toggle"
            ref={accountButton}
            aria-expanded={accountOpen}
            aria-controls="header-account-panel"
            onClick={() => {
              setOpen(false);
              setAccountOpen(!accountOpen);
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="3.5" />
              <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
            </svg>
            <span className="account-label">Account</span>
            {user && (
              <span className="account-session-dot" aria-hidden="true" />
            )}
          </button>
          <div
            id="header-account-panel"
            className="account-panel"
            hidden={!accountOpen}
          >
            <p className="account-session" role="status">
              {!ready ? (
                "Checking your session…"
              ) : user ? (
                <>
                  Signed in as <strong>{user.email ?? "your account"}</strong>
                </>
              ) : (
                "You are signed out."
              )}
            </p>
            <nav aria-label="Account options">
              {ready &&
                (user ? (
                  <>
                    <Link
                      href="/dashboard/"
                      onClick={() => setAccountOpen(false)}
                    >
                      Your dashboard
                    </Link>
                    <Link
                      href="/account/"
                      onClick={() => setAccountOpen(false)}
                    >
                      Account settings
                    </Link>
                    <button
                      type="button"
                      disabled={signingOut}
                      onClick={async () => {
                        if (signOutPending.current) return;
                        if (
                          !window.dispatchEvent(
                            new Event("learning:before-sign-out", {
                              cancelable: true,
                            }),
                          )
                        )
                          return;
                        const client = learningClient();
                        if (!client) return;
                        signOutPending.current = true;
                        setSigningOut(true);
                        setAccountError("");
                        try {
                          const result = await client.auth.signOut({
                            scope: "local",
                          });
                          if (result.error) throw result.error;
                          setAccountOpen(false);
                          router.push("/account/");
                        } catch {
                          const local = await client.auth
                            .getSession()
                            .catch(() => null);
                          if (local && !local.error && !local.data.session) {
                            setAccountOpen(false);
                            router.push("/account/");
                          } else
                            setAccountError(
                              "Unable to sign out. Please try again.",
                            );
                        } finally {
                          signOutPending.current = false;
                          setSigningOut(false);
                        }
                      }}
                    >
                      {signingOut ? "Signing out…" : "Sign out"}
                    </button>
                  </>
                ) : (
                  <Link href="/account/" onClick={() => setAccountOpen(false)}>
                    Sign in
                  </Link>
                ))}
            </nav>
            {accountError && <p role="alert">{accountError}</p>}
          </div>
        </div>
      </div>
    </header>
  );
}
