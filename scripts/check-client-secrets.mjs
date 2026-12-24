import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const status = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], {
    encoding: "utf8",
  }),
);
assert.equal(status.API_URL, "http://127.0.0.1:54321");
const secrets = [
  status.SERVICE_ROLE_KEY,
  status.SECRET_KEY,
  status.JWT_SECRET,
  process.env.SMTP_PASSWORD,
].filter(Boolean);
assert.ok(secrets.length >= 3, "Local secret fixtures must be available");
function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) scan(path);
    else {
      const text = readFileSync(path).toString("utf8");
      for (const secret of secrets)
        assert.ok(!text.includes(secret), `Privileged secret found in ${path}`);
    }
  }
}
scan("out");
console.log(
  "Export contains none of the actual local service-role, secret API, JWT signing or configured SMTP secrets.",
);
