import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
// Read locally generated configuration without logging privileged status values.
const status = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
  }),
);
const url = status.API_URL;
if (!url || !/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url))
  throw new Error("Refusing non-local Supabase configuration");
const path = ".env.local";
let env = existsSync(path) ? readFileSync(path, "utf8") : "";
for (const [name, value] of Object.entries({
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
})) {
  if (!value) throw new Error(`Missing local ${name}`);
  env = env.replace(new RegExp(`^${name}=.*\\n?`, "gm"), "");
  env += `${name}=${value}\n`;
}
writeFileSync(path, env, { mode: 0o600 });
console.log(
  "Updated .env.local with the local public URL and anonymous key only.",
);
