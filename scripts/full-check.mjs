import { execFileSync } from "node:child_process";
const run = (script, env = {}) =>
  execFileSync("npm", ["run", script], {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
// Local stack only. Resets erase local development data; documented in learning-local.md.
run("db:start");
run("db:reset");
run("db:reset"); // Clean migration/seed repeatability is part of the gate.
run("learning:setup");
run("check");
run("test:unit");
run("test:db");
run("test:integration");
run("test:restore");
run("test:dev");
run("build", { CONTENT_PREVIEW: "false" });
run("test:secrets");
try {
  run("test", { CONTENT_PREVIEW: "false" });
  run("build:preview");
  run("test:preview");
} finally {
  // Never leave an editorial-preview export behind after a failed preview check.
  run("build", { CONTENT_PREVIEW: "false" });
}
