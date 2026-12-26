"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { learningClient, rpc } from "@/lib/learning/client";
export function usePortalResource<T>(
  name: string,
  args: Record<string, unknown>,
  publicRead = false,
) {
  const parameters = JSON.stringify(args);
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false);
  const sequence = useRef(0),
    pending = useRef(false),
    controller = useRef<AbortController | null>(null);
  const invalidate = useCallback(() => {
    sequence.current++;
    controller.current?.abort();
  }, []);
  const load = useCallback(async () => {
    const epoch = ++sequence.current;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setData(null);
    setError("");
    setLoading(true);
    const deadline = setTimeout(() => {
      if (epoch === sequence.current) {
        sequence.current++;
        request.abort();
        setData(null);
        setError("Loading took too long. Check your connection and try again.");
        setLoading(false);
      }
    }, 12000);
    try {
      const payload = JSON.parse(parameters) as Record<string, unknown>;
      if (
        Object.values(payload).some(
          (value) =>
            typeof value === "string" &&
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
              value,
            ),
        )
      )
        throw new Error("Choose a valid learning item from Courses.");
      const fresh = await rpc<T>(name, payload, request.signal);
      if (epoch === sequence.current) setData(fresh);
    } catch (e) {
      if (epoch === sequence.current)
        setError(
          e instanceof Error
            ? e.message
            : "Unable to load learning. Try again.",
        );
    } finally {
      clearTimeout(deadline);
      if (epoch === sequence.current) setLoading(false);
    }
  }, [name, parameters]);
  useEffect(() => {
    void Promise.resolve().then(load);
    let userId: string | null = null;
    const subscription = learningClient()?.auth.onAuthStateChange(
      (event, session) => {
        if (event === "INITIAL_SESSION") userId = session?.user.id ?? null;
        if (event === "SIGNED_IN" && session?.user.id === userId) return;
        if (event === "SIGNED_OUT" || event === "SIGNED_IN") {
          userId = session?.user.id ?? null;
          sequence.current++;
          controller.current?.abort();
          setData(null);
          pending.current = false;
          setBusy(false);
          if (event === "SIGNED_OUT" && !publicRead) {
            setError("Your session has ended. Sign in again to continue.");
            setLoading(false);
          } else void load();
        }
      },
    );
    return () => {
      invalidate();
      subscription?.data.subscription.unsubscribe();
    };
  }, [load, publicRead, invalidate]);
  const action = async <R,>(
    operation: string,
    payload: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<R | undefined> => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    const epoch = sequence.current;
    const request = timeoutMs ? new AbortController() : undefined;
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      const operationResult = rpc<R>(operation, payload, request?.signal);
      const result = timeoutMs
        ? await Promise.race([
            operationResult,
            new Promise<never>((_, reject) => {
              deadline = setTimeout(() => {
                reject(
                  new Error(
                    "This request took too long. Try again to confirm your saved progress.",
                  ),
                );
                request?.abort();
              }, timeoutMs);
            }),
          ])
        : await operationResult;
      if (epoch === sequence.current) return result;
    } catch (e) {
      if (epoch === sequence.current)
        setError(
          e instanceof Error
            ? e.message
            : "Unable to save. Your changes have been kept.",
        );
    } finally {
      clearTimeout(deadline);
      if (epoch === sequence.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  };
  return { data, error, loading, busy, load, action, replace: setData };
}
export function PortalFrame({
  error,
  loading,
  retry,
  children,
}: {
  error: string;
  loading: boolean;
  retry: () => unknown;
  children: ReactNode;
}) {
  const path = usePathname(),
    query = useSearchParams().toString();
  const accountHref = `/account/?returnTo=${encodeURIComponent(path + (query ? "?" + query : ""))}`;
  return (
    <div className="portal-workspace">
      {error && (
        <div className="learning-panel">
          <p role="alert">{error}</p>
          <div className="learning-actions">
            <button
              className="button button-secondary"
              onClick={() => void retry()}
            >
              Try again
            </button>
            <Link href={accountHref}>Sign in / account</Link>
            <Link href="/learn/">Courses</Link>
          </div>
        </div>
      )}
      {loading ? <p role="status">Loading learning…</p> : children}
    </div>
  );
}
