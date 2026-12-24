"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
let client: SupabaseClient | undefined;
export function learningClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return (client ??= createClient(url, key));
}
export async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<T> {
  const client = learningClient();
  if (!client)
    throw new Error("Learning services are not configured on this site yet.");
  const request = client.rpc(name, args);
  const { data, error } = await (signal
    ? request.abortSignal(signal)
    : request);
  if (error) {
    if (
      error.code === "42501" &&
      error.message.includes("permission denied for function")
    )
      throw new Error("Sign in to continue learning.");
    if (
      error.code === "PGRST301" ||
      error.code === "PGRST302" ||
      /JWT expired/i.test(error.message)
    )
      throw new Error("Your session has expired. Sign in again to continue.");
    throw new Error(error.message);
  }
  return data as T;
}
