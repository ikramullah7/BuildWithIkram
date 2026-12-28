"use client";
import { useEffect, useId, useState } from "react";
import type { User } from "@supabase/supabase-js";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { learningClient, rpc } from "@/lib/learning/client";
import styles from "./account.module.css";

type Mode = "signin" | "register" | "recover" | "password";

function PasswordField({ mode }: { mode: Exclude<Mode, "recover"> }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className={styles.passwordField}>
      <label htmlFor={id}>Password</label>
      <div className={styles.passwordControl}>
        <input
          id={id}
          name="password"
          type={visible ? "text" : "password"}
          required
          minLength={8}
          maxLength={128}
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          className={mode === "register" ? styles.passwordInput : undefined}
        />
        {mode === "register" && (
          <button
            type="button"
            className={styles.passwordToggle}
            aria-label={visible ? "Hide password" : "Show password"}
            aria-controls={id}
            onClick={() => setVisible((shown) => !shown)}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
              <circle cx="12" cy="12" r="3" />
              {visible && <path d="m3 3 18 18" />}
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

export function Account({
  view = "account",
}: {
  view?: "account" | "deletion";
}) {
  const returnTo = useSearchParams().get("returnTo");
  const learningReturn =
    returnTo &&
    /^\/learn\/(?:title|course|assessment|practice)\/\?/.test(returnTo) &&
    !returnTo.includes("\\")
      ? returnTo
      : null;
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<Mode>("signin");
  const [ready, setReady] = useState(() => !learningClient());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [role, setRole] = useState<{
    userId: string;
    admin: boolean | null;
  } | null>(null);
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    let active = true;
    const controller = new AbortController();
    const deadline = setTimeout(() => {
      if (!active) return;
      active = false;
      controller.abort();
      setRole({ userId, admin: null });
    }, 12000);
    rpc<boolean>("is_learning_admin", {}, controller.signal)
      .then((admin) => {
        if (active) setRole({ userId, admin });
      })
      .catch(() => {
        if (active) setRole({ userId, admin: null });
      })
      .finally(() => clearTimeout(deadline));
    return () => {
      active = false;
      clearTimeout(deadline);
      controller.abort();
    };
  }, [userId]);
  useEffect(() => {
    const client = learningClient();
    if (!client) return;
    let active = true;
    let authChanges = 0;
    client.auth
      .getUser()
      .then(({ data, error }) => {
        if (!active || authChanges !== 0) return;
        setUser(data.user);
        setReady(true);
        if (error && error.name !== "AuthSessionMissingError")
          setError(
            "Unable to check your session. Check your connection and reload.",
          );
      })
      .catch(() => {
        if (!active || authChanges !== 0) return;
        setError(
          "Unable to check your session. Check your connection and reload.",
        );
        setReady(true);
      });
    const { data } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event !== "INITIAL_SESSION") authChanges += 1;
      setUser(session?.user ?? null);
      setReady(true);
      if (event === "SIGNED_OUT") {
        setRole(null);
        setMode("signin");
        setConfirmDelete(false);
      }
      if (event === "PASSWORD_RECOVERY") setMode("password");
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const client = learningClient();
    if (!client) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const redirect = `${window.location.origin}/account/`;
      const result =
        mode === "register"
          ? await client.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: redirect },
            })
          : mode === "recover"
            ? await client.auth.resetPasswordForEmail(email, {
                redirectTo: redirect,
              })
            : mode === "password"
              ? await client.auth.updateUser({ password })
              : await client.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      setMessage(
        mode === "register"
          ? "Check your email to verify your account before signing in."
          : mode === "recover"
            ? "If an account exists, a recovery email will arrive."
            : mode === "password"
              ? "Password updated."
              : "Signed in. Continue to your dashboard.",
      );
      if (mode === "password") setMode("signin");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to connect. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (!ready) return <p role="status">Checking your session…</p>;
  if (!learningClient())
    return (
      <p role="status">
        Learning accounts are not configured on this site yet. Local setup
        instructions are in the repository.
      </p>
    );
  if (view === "deletion")
    return (
      <div className="learning-panel">
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
        {!user ? (
          <p>Sign in to your account before requesting deletion.</p>
        ) : role?.userId !== user.id ? (
          <p role="status">Checking account options…</p>
        ) : role.admin === null ? (
          <p role="status">
            Unable to load account options. Reload to try again.
          </p>
        ) : role.admin ? (
          <p>Administrator accounts cannot request deletion here.</p>
        ) : (
          <>
            <p>Signed in as {user.email}.</p>
            <p>
              An administrator will review your request and arrange deletion.
              This action does not immediately delete your account.
            </p>
            <label>
              <input
                type="checkbox"
                checked={confirmDelete}
                onChange={(e) => setConfirmDelete(e.target.checked)}
              />{" "}
              I want to request deletion of my account and learning records.
            </label>
            <button
              className="button button-secondary"
              disabled={busy || !confirmDelete}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await rpc("request_account_deletion");
                  setMessage("Your deletion request has been saved.");
                  setConfirmDelete(false);
                } catch (e) {
                  setError(
                    e instanceof Error
                      ? e.message
                      : "Request failed. Try again.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Request deletion
            </button>
          </>
        )}
        <p className="learning-actions">
          <Link className="text-link" href="/account/">
            {user ? "Back to your account" : "Sign in"}
          </Link>
        </p>
      </div>
    );
  return (
    <div className="learning-panel">
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
      {user && mode !== "password" ? (
        <>
          <h2>Your account</h2>
          {learningReturn && (
            <p>
              <Link className="button" href={learningReturn}>
                Continue learning
              </Link>
            </p>
          )}
          <p>Signed in as {user.email}.</p>
          {role?.userId === user.id && role.admin !== null && (
            <p>
              <Link
                className="text-link"
                href={role.admin ? "/admin/" : "/dashboard/"}
              >
                {role.admin ? "Open administration" : "Open dashboard"}
              </Link>
            </p>
          )}
          {role?.userId === user.id && role.admin === null && (
            <p role="status">
              Unable to load account options. Reload to try again.
            </p>
          )}
          <button
            className="button button-secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                const result = await learningClient()!.auth.signOut({
                  scope: "local",
                });
                if (result.error) throw result.error;
                setMessage("Signed out.");
              } catch {
                setError(
                  "Unable to sign out. Check your connection and try again.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            Sign out
          </button>
          {role?.userId === user.id && role.admin === false && (
            <p>
              <Link className="text-link" href="/account/delete/">
                Request account deletion
              </Link>
            </p>
          )}
        </>
      ) : (
        <>
          <h2>
            {mode === "register"
              ? "Create an account"
              : mode === "recover"
                ? "Recover your password"
                : mode === "password"
                  ? "Set a new password"
                  : "Sign in"}
          </h2>
          <form onSubmit={submit} className="learning-form">
            {mode !== "password" && (
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </label>
            )}
            {mode !== "recover" && <PasswordField key={mode} mode={mode} />}
            <button className="button" disabled={busy}>
              {busy
                ? "Please wait…"
                : mode === "register"
                  ? "Register"
                  : mode === "recover"
                    ? "Send recovery email"
                    : mode === "password"
                      ? "Update password"
                      : "Sign in"}
            </button>
          </form>
          <div className="learning-actions">
            {(["signin", "register", "recover"] as Mode[])
              .filter((m) => m !== mode)
              .map((m) => (
                <button
                  key={m}
                  className="text-link"
                  onClick={() => {
                    setMode(m);
                    setError("");
                    setMessage("");
                  }}
                >
                  {m === "signin"
                    ? "Sign in"
                    : m === "register"
                      ? "Create an account"
                      : "Forgot password?"}
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
