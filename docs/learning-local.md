# Local learning-platform development

Use Node.js 24, npm and a running Docker-compatible engine. These commands act on local services only; do not link a hosted project.

```sh
npm ci
npm run db:start
npx supabase status
npm run db:reset
```

Copy `.env.example` to `.env.local`, then populate only the two public Supabase settings with the local URL and anonymous key from status. Never copy a service-role key into a public setting. The local email inbox is http://127.0.0.1:54324. Auth redirects allow the local app on port 3000 and exported-site tests on port 3002.

```sh
npm run dev
# Or test the exported site:
npm run check
npm run build
npm test
```

Database reset destroys only this local project's data and reapplies tracked migrations and synthetic account seeds (no courses). Do not use it against a hosted database. Stop with `npm run db:stop`. Supabase may download sizeable container images on first start. Port conflicts, missing Docker or unavailable image registries must be reported as environment blockers.

Database integration tests use `npm run test:db` and `npm run test:integration`; unit tests use `npm run test:unit`. `npm run test:restore` verifies an isolated restore. `npm run test:secrets` scans the export against actual local privileged keys. None is a substitute for the browser regression suite.

`npm run check:full` is the complete verification gate and resets disposable local data twice. See [operations](learning-operations.md) for exact behaviour, owner setup and backup limits. `npm run qa:learning` captures local synthetic learner and admin screens through Microsoft Playwright MCP at all four widths; inspect images in ignored `artifacts/` before making visual claims. It requires the static server and seeded local services and briefly creates then removes an open attempt for the synthetic history account. Run it after verification, without a simultaneous reset.

`node scripts/setup-learning.mjs` can populate `.env.local` automatically from local CLI status. It writes only the public URL and anonymous key and refuses a non-local API URL. Account and learning browser integration tests require this configuration and the local stack; they fail if unavailable. Test-only privileged credentials stay in Node test helpers and are never imported by application code.

For an existing local database, apply new migrations with `npx supabase migration up` rather than resetting your content. The admin redesign migration adds separate practical guidance and an authorised atomic curriculum reorder function. After starting the app, open http://localhost:3000/admin/ and sign in with the synthetic administrator documented in `supabase/README.md`. Development sign-in is covered on both localhost and 127.0.0.1.

## Temporary regression content

The normal local course list starts empty. `supabase/seed.sql` creates only synthetic local Auth accounts and administrator membership. Regression courses live in `supabase/fixtures/legacy-learning.sql`; npm test commands load them temporarily under a fixture lock, run the check and remove the added courses afterwards. They refuse existing fixture course IDs, altered synthetic identities and hosted Supabase URLs. No test wrapper resets owner data. A failed or interrupted run reports cleanup problems rather than broad-deleting courses.

Create real authoring content through `/admin/`; do not run `db:reset` or `check:full` on retained owner content. Use the individual `check`, `build`, `test`, `test:unit` and `test:db` commands for normal verification.
