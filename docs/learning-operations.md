# Learning operations and owner-managed setup

## Status and boundaries

The platform has been implemented and exercised against local services. No external service account, deployment, remote push, production infrastructure change, paid plan or paid add-on has been activated. The target is zero additional monthly service cost within provider free allowances; no unlimited-use or zero-cost guarantee is made. The owner must separately approve deployment.

## Local startup and complete verification

Use Node.js 24 and a Docker-compatible engine. On this Mac the existing engine can be started with `colima start`; other systems should start their existing Docker engine.

```sh
npm ci
npm run db:start
npm run db:reset
npm run learning:setup
npm run dev
```

Open http://127.0.0.1:3000. Local captured email is http://127.0.0.1:54324 and local Supabase Studio is http://127.0.0.1:54323. No real email is delivered. Synthetic identities `learner-a@example.test`, `learner-b@example.test`, `history@example.test` and `admin@example.test` use `Local-demo-123!`. These identities and credentials are local-only and must never be seeded into production.

`npm run learning:setup` writes only the public local URL and anonymous key to ignored `.env.local`. Public pages render without Supabase configuration; account/application screens explain that learning is not configured.

```sh
npm run check:full
```

This workflow starts the local stack, resets it twice to verify repeatability, configures local public settings, runs lint/types, unit and real database/API tests, verifies a backup restore, builds the static export, scans it for actual local secrets, runs browser tests, tests local editorial preview and rebuilds production in a `finally` block. It **erases local development data**. Run it only against disposable local data. It does not link a hosted project. CI uses the same command. Do not run another backend-dependent suite or visual mutation while a reset is running.

Individual commands: `npm run check`, `npm run build`, `npm test`, `npm run test:unit`, `npm run test:db`, `npm run test:integration`, `npm run test:restore`, `npm run test:secrets`. `npm run db:stop` stops local services. Observed results and manual limits are in [testing](testing.md).

## Owner-managed production setup

These are instructions for a later approved setup, not actions performed by the agent.

1. Choose a Supabase Free organisation/project and an acceptable data region. Confirm current allowances and policies in the [billing documentation](https://supabase.com/docs/guides/platform/billing-on-supabase). Do not enable paid plans, larger compute, add-ons or automatic upgrades. Keep public registration closed until email, privacy and content are ready.
2. Apply **only tracked migrations**, in order, using the owner-controlled privileged migration connection and the installed CLI's documented hosted workflow. Do not apply `seed.sql`; it deliberately creates synthetic published demonstrations, known passwords and a local admin. Migration SQL is independent of application builds. Confirm RLS, function grants and administrator bootstrap using the security test cases against an isolated staging project before opening a live service.
3. Configure Auth with the real HTTPS site origin, exact `/account/` verification/recovery callback URLs, email verification enabled, an eight-character minimum password and conservative rate limits. Keep anonymous sign-in, phone and social providers disabled unless separately implemented. The initial admin is assigned only through the [operator bootstrap procedure](learning-admin.md).
4. Choose an SMTP-compatible transactional provider with an acceptable free allowance. Configure sender/domain authentication, disable link rewriting and test with owner-controlled accounts after permission. The default Supabase sender is intended for development and has recipient/rate restrictions; see [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp). No provider account or final sender address is invented here.
5. Keep SMTP secrets in the Auth runtime/provider environment, never the static site's public build variables. A Supabase configuration excerpt for an owner-managed environment is below. Supply the chosen provider values through environment settings and validate with the installed CLI before applying it. Port 587 is an example SMTP submission port; use the provider's required port.
6. Set only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in the future static build, together with the confirmed site origin. Neither is a privileged credential. Never include service-role, secret API, SMTP or signing keys in `NEXT_PUBLIC_*`. No Next.js runtime adapter is needed. Publish database learning content through the admin workflow; no static route rebuild is required for new lessons.
7. Approve actual lesson content and video references, replace local demonstrations with reviewed courses, finalise privacy information and establish backups. Check the actual static host's security headers and callback handling. No live delivery or infrastructure verification has been performed in this task.

```jsonc
// Relevant part of owner-managed Supabase configuration, not local test config.
{
  "auth": {
    "email": {
      "smtp": {
        "enabled": true,
        "host": "env(SMTP_HOST)",
        "port": 587,
        "user": "env(SMTP_USER)",
        "pass": "env(SMTP_PASSWORD)",
        "admin_email": "env(SMTP_SENDER_EMAIL)",
        "sender_name": "BuildWithIkram"
      }
    }
  }
}
```

## Backup and restore

Free-tier projects should maintain owner-managed exports rather than assume paid recovery features are available; see [Supabase backups](https://supabase.com/docs/guides/platform/backups). Agree recovery-point and recovery-time targets, frequency, encryption, storage location, restore access and expiry with the owner. A backup is not verified until restored.

`npm run test:restore` creates `artifacts/learning-local.dump` using the local container's PostgreSQL tools. It includes `auth`, `public`, `learning_private` and migration history, retaining ownership and ACLs. It restores into a randomly named temporary local database using the local bootstrap administrator, compares identity/content counts and historical snapshots, verifies profile isolation and answer-key denial, then drops **only that temporary database**. The active database is not reset. On a new empty PostgreSQL database, the pre-existing empty `public` schema must be removed before archive restoration. Managed Auth default privileges require a suitably privileged restore role; the local test uses `supabase_admin`.

The dump contains password hashes, session material, progress and answers. Keep it private, encrypted when stored or copied, and out of Git and browser/CI report uploads. The test artifact is ignored and disposable. This local drill does not establish hosted disaster-recovery permissions, provider availability or a full restoration of external settings.

For a later production recovery, stop writes, take a fresh safety export, provision a compatible isolated recovery target through the owner, restore with provider-supported privileged tooling, compare counts/snapshots and rerun isolation tests before changing any application configuration. Auth signing secrets, SMTP credentials, callback settings, provider configuration, DNS and static site settings are **not** recovered from this schema archive. Auth sessions may need revoking or users may need to sign in again. Verify ownership, grants, Auth login and email in that isolated environment. Do not blindly apply a local `supabase_admin` command to hosted infrastructure. Restore testing must not send real email without approval.

## Monitoring and abuse response

Review database size, active users, Auth email volume, API egress, connections and provider email allowances in the project usage dashboards. Review usage at least weekly initially and before opening registration or publishing a course. Choose operational alert thresholds below the actual free allowances; limits can change. If usage approaches the budget, pause new registrations or content intake and reduce avoidable polling before considering any paid option. This application performs user-triggered fetches rather than background learner polling.

Local Auth rate limits and verified-email registration are configured in `supabase/config.jsonc`; copy equivalent conservative settings to the owner-managed project. Assessment creation permits one open attempt per lesson and ten new attempts per learner per minute. Submitted attempts are immutable through the application. Unlimited retries remain available over time. Rate limits do not eliminate distributed abuse; assess CAPTCHA and additional controls with the owner before increasing public registration volume. No custom Edge Functions are used, so there is no application-owned CORS handler. Supabase Data API public browser access relies on JWT validation, grants and RLS; CORS is not used as an authorisation boundary. Exact Auth redirect URLs are restricted separately.

On suspected compromise, the owner should disable affected access, revoke sessions/admin membership, preserve an appropriate audit record, rotate compromised operator secrets and inspect grants and usage. Any production infrastructure change remains separately authorised.

## Decisions still required

- Approved course copy, real video references and publication ownership. The installation demonstration is based on the [Microsoft WSL guide](https://learn.microsoft.com/windows/wsl/install); no Windows installation was executed or independently verified here.
- Provider accounts, region, sender identity/domain, email allowance and production quota thresholds.
- Legal identity, lawful basis, retention for learning records/audits, deletion response process, backup expiry and final privacy text. The site's notice remains under review.
- Initial administrator identity and operator access ownership.
- Backup location, encryption/access, recovery targets and a hosted restore rehearsal.
- Public registration readiness, acceptable abuse controls, physical-device and screen-reader checks.
- Explicit permission for any deployment, remote push, real email test or paid change.
