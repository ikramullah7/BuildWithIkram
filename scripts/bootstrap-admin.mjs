import { createClient } from "@supabase/supabase-js";
import pg from "pg";

// Node loads the private configuration through --env-file; never print its values.
async function main() {
  const names = [
    "ADMIN_EMAIL",
    "ADMIN_PASSWORD",
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "SUPABASE_DB_URL",
    "SUPABASE_PROJECT_REF",
  ];
  for (const name of names)
    if (!process.env[name]?.trim())
      throw new Error(`Fill ${name} in the private configuration.`);
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const ref = process.env.SUPABASE_PROJECT_REF.trim();
  if (!/^[a-z]{20}$/.test(ref))
    throw new Error("Invalid hosted project reference.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith(".test"))
    throw new Error("Use a real administrator email address.");
  if (password.length < 16)
    throw new Error("Choose a password of at least 16 characters.");
  const api = new URL(process.env.SUPABASE_URL);
  const database = new URL(process.env.SUPABASE_DB_URL);
  if (
    api.protocol !== "https:" ||
    api.host !== `${ref}.supabase.co` ||
    api.pathname !== "/"
  )
    throw new Error("Supabase URL must match the expected hosted project.");
  if (
    !["postgres:", "postgresql:"].includes(database.protocol) ||
    !(
      database.hostname === `db.${ref}.supabase.co` ||
      (database.hostname.endsWith(".pooler.supabase.com") &&
        decodeURIComponent(database.username) === `postgres.${ref}`)
    )
  )
    throw new Error(
      "Database connection must match the expected hosted project.",
    );
  console.log(`Target project: ${ref}`);
  if (!process.argv.includes("--apply")) {
    console.log(
      "Configuration validated. No connection or changes made. Add --apply only when ready.",
    );
    return;
  }
  const db = new pg.Client({
    connectionString: database.href,
    ssl: { rejectUnauthorized: true },
  });
  const client = createClient(
    api.origin,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  try {
    await db.connect();
    await db.query("begin");
    await db.query("select pg_advisory_xact_lock(781240)");
    // Check that migrations exist before creating any Auth identity.
    await db.query("select user_id from learning_private.admins limit 0");
    const found = await db.query(
      "select id,email_confirmed_at from auth.users where lower(email)=$1",
      [email],
    );
    if (found.rows.length > 1)
      throw new Error("Multiple matching identities require manual review.");
    let id;
    if (found.rows.length) {
      if (!found.rows[0].email_confirmed_at)
        throw new Error(
          "Verify the existing account email before granting administrator access.",
        );
      id = found.rows[0].id;
      console.log(
        "Using existing verified account; its password is unchanged.",
      );
    } else {
      // Operator-controlled bootstrap, never a public registration endpoint.
      const { data, error } = await client.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error || !data.user)
        throw new Error(
          "Account creation failed. Check the hosted Auth dashboard privately.",
        );
      id = data.user.id;
      console.log("Created the owner-configured account.");
    }
    await db.query(
      "insert into learning_private.admins(user_id) values($1) on conflict(user_id) do nothing",
      [id],
    );
    await db.query("commit");
    console.log(
      "Administrator membership verified. Sign in using this account.",
    );
  } catch (error) {
    await db.query("rollback").catch(() => {});
    // Auth and database changes cannot share a transaction; never delete an account on failure.
    console.error(
      "Bootstrap did not complete. If an account was created, it is retained; rerun after correcting the issue.",
    );
    if (
      error.message.startsWith("Verify the existing") ||
      error.message.startsWith("Multiple matching")
    )
      console.error(error.message);
    throw new Error(
      "Check the target configuration and hosted migrations. Credentials have not been logged.",
    );
  } finally {
    await db.end();
  }
}
main().catch((error) => {
  console.error(
    error instanceof TypeError ? "Invalid configuration value." : error.message,
  );
  process.exitCode = 1;
});
