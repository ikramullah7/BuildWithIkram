"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { learningClient } from "@/lib/learning/client";
import { AdminWorkspace } from "./admin";

export function Admin() {
  const [user, setUser] = useState<User | null>(null);
  const requireSignIn = useCallback(() => setUser(null), []);
  useEffect(() => {
    const client = learningClient();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_event, session) =>
      setUser(session?.user ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  return user ? (
    <AdminWorkspace key={user.id} onRequireSignIn={requireSignIn} />
  ) : (
    <AdministratorSignIn />
  );
}
function AdministratorSignIn() {
  const [mode, setMode] = useState<"signin" | "recover">("signin");
  const [timedOut, setTimedOut] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const pending = useRef(false),
    active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const configured = !!learningClient();
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const client = learningClient();
    if (!client) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    pending.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    setTimedOut(false);
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      // A slow Auth request remains active. Keep the form locked until it
      // settles; reloading discards this page and its outstanding request.
      deadline = setTimeout(() => {
        if (!active.current) return;
        setTimedOut(true);
        setError(
          "This is taking longer than expected. You can wait, or reload this page before trying again.",
        );
      }, 15_000);
      const result =
        mode === "recover"
          ? await client.auth.resetPasswordForEmail(email, {
              redirectTo: `${location.origin}/account/`,
            })
          : await client.auth.signInWithPassword({
              email,
              password: String(form.get("password") ?? ""),
            });
      if (result.error) throw result.error;
      if (active.current && mode === "recover")
        setMessage(
          "If an account exists for this email, you’ll receive password recovery instructions.",
        );
    } catch (e) {
      if (active.current)
        setError(
          e instanceof Error
            ? "code" in e && e.code === "invalid_credentials"
              ? "The email or password is incorrect."
              : e.message
            : "Unable to connect. Please try again.",
        );
    } finally {
      if (deadline) clearTimeout(deadline);
      pending.current = false;
      if (active.current) {
        setBusy(false);
        setTimedOut(false);
      }
    }
  }
  return (
    <section className="container admin-entry">
      <div className="admin-entry-intro">
        <p className="eyebrow">Learning administration</p>
        <h1>
          {mode === "recover"
            ? "Reset your password"
            : "Sign in to administration"}
        </h1>
        <p>
          {mode === "recover"
            ? "Enter your administrator email and we’ll send recovery instructions."
            : "Manage your courses, lessons and questions."}
        </p>
      </div>
      <div className="admin-entry-panel">
        {configured ? (
          <>
            <form className="learning-form" method="post" onSubmit={submit}>
              <fieldset className="admin-fields" disabled={busy}>
                <legend className="sr-only">
                  {mode === "recover"
                    ? "Password recovery"
                    : "Administrator sign in"}
                </legend>
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    maxLength={254}
                  />
                </label>
                {mode === "signin" && (
                  <label>
                    Password
                    <input
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      maxLength={128}
                    />
                  </label>
                )}
                {error && (
                  <p className="admin-alert" role="alert">
                    {error}
                  </p>
                )}
                {message && (
                  <p className="admin-feedback" role="status">
                    {message}
                  </p>
                )}
                <button className="button" type="submit">
                  {busy
                    ? mode === "recover"
                      ? "Sending instructions…"
                      : "Signing in…"
                    : mode === "recover"
                      ? "Send recovery email"
                      : "Sign in"}
                </button>
              </fieldset>
            </form>
            {timedOut && (
              <button
                className="button button-secondary admin-entry-recovery"
                onClick={() => window.location.reload()}
              >
                Reload sign-in
              </button>
            )}
            <button
              className="text-link admin-entry-recovery"
              disabled={busy}
              onClick={() => {
                setMode(mode === "signin" ? "recover" : "signin");
                setError("");
                setMessage("");
              }}
            >
              {mode === "signin" ? "Forgot password?" : "Back to sign in"}
            </button>
          </>
        ) : (
          <p role="alert">
            Administration sign-in is unavailable because account services have
            not been configured.
          </p>
        )}
      </div>
      <Link className="text-link" href="/">
        Back to the website
      </Link>
    </section>
  );
}
