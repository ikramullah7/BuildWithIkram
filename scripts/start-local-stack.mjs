import { execFileSync } from "node:child_process";
try {
  // CLI status includes privileged local keys. Keep stdout out of logs.
  execFileSync("npx", ["supabase", "start"], {
    stdio: ["inherit", "pipe", "inherit"],
  });
  console.log(
    "Local Supabase is ready. Run npm run learning:setup to configure public application settings.",
  );
} catch {
  console.error(
    "Local Supabase startup failed. Check Docker, local ports and image-registry access.",
  );
  process.exitCode = 1;
}
