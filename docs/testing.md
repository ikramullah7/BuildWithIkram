# Testing

## Required checks

```sh
npm ci
npm run check
npm run build
npm test
```

Playwright serves the actual `out/` export on port 3002. Tests cover public routes, metadata, internal links, image decoding, axe accessibility rules, responsive widths (375, 768, 1280 and 1440), mobile keyboard navigation, contact destinations, unknown routes and draft exclusion.

Contact tests intercept Web3Forms requests, including validation, payload, duplicate protection, success, rejection, explicit retry, network failure, timeout, honeypot and submission without JavaScript. Automated tests do not send email.

The Mac configuration uses installed Google Chrome. Elsewhere, run `npx playwright install chromium`; `PLAYWRIGHT_CHROMIUM_EXECUTABLE` optionally selects another compatible executable. GitHub Actions installs Chromium on its runner.

## Editorial preview

```sh
npm run build:preview
npm run test:preview
npm run build
npm test
```

Both modes write `out/`. Always finish with a production build to remove drafts. Preview is local only and must never be enabled in Cloudflare.

## Visual review

With the static server running, `npm run qa:mcp` connects to the project-configured Microsoft Playwright MCP server and records screenshots and console errors in ignored `artifacts/`. Use `CONTENT_PREVIEW=true npm run qa:mcp` for a local article review. Inspect the images at all four target widths. Generated reports, screenshots and MCP logs are disposable and must not be committed.

## Latest observed results — 19 October 2026

Copy review replaced repeated slogans, vague qualifiers and formal sales wording with task descriptions and first-person explanations. AI and RaaS remain in the opening headline. A source scan found no em or en dashes in application text, content records, draft MDX or SVG illustrations. The privacy page now explains confirmed data flows and remains marked under review; legal identity, lawful basis, retention and provider settings still need confirmation.

Lint, strict TypeScript, preview export and all 33 preview tests passed. The final production export excludes drafts and all 30 production tests passed, with three editorial-only tests skipped. Wording assertions were updated to retain the existing journey and pricing-boundary checks. MCP visual review covers the rewritten pages at four widths, including privacy, article and video pages. Generated reports are cleared after review.

- Brand refinement: applied the owner-selected option 2: a blue-to-indigo AI core with connection pins and a white check mark; removed the wordmark’s trailing full stop in the header, footer and sharing image; updated the SVG favicon. Build, lint, strict TypeScript and all 30 production tests passed again. Desktop/mobile wordmark screenshots were visually reviewed; four-width layout checks recorded no overflow or browser errors.
- Opening-view refinement: the headline names AI, automation and Results as a Service; a direct RaaS link, AI chip icon and outcome target make the positioning visible immediately. The hero workflow is explicitly illustrative, and the separate rules-based demonstration remains accurately labelled.
- Business positioning now focuses on UK businesses, a paid workflow review, a scoped pilot and conditional Results as a Service delivery.
- ESLint, strict TypeScript and production export verification passed.
- Final production browser suite: 30 passed, three editorial-only tests skipped.
- Editorial preview suite: all 33 passed. Production was rebuilt afterwards and draft routes remain excluded.
- All 13 public routes are covered by metadata, link, image and axe checks, plus overflow checks at 375, 768, 1280 and 1440 pixels.
- Business journey tests cover the paid review, contact route, FAQs and outcome-pricing boundaries.
- Interactive demonstration tests cover held exceptions, exact duplicates, explicit approval, duplicate-approval prevention, reset, reload and mobile accessibility. They verify that the demonstration makes no external requests.
- Microsoft Playwright MCP captured the homepage, services, RaaS, examples, demonstration, About and contact pages at all four widths. Document widths matched viewports and no console errors or page exceptions were recorded. Screenshots were visually reviewed, including desktop and mobile approval states. Spacing collisions and an oversized About label found during review were corrected.
- Contact delivery tests remain mocked. No real email, external AI call, deployment, commit or push was made during this implementation.

Screenshots and reports are disposable and were removed after the final cleanup review. Regenerate them with `QA_BASE_URL=http://127.0.0.1:3002 npm run qa:mcp` when the test server is running, or use the default port 3000. No generated evidence files are required for deployment.

Final cleanup removed superseded hero styles and redundant icon visibility overrides. Lint, strict TypeScript, production export verification and all 30 production browser tests passed (three editorial-only tests skipped). Four-width MCP review recorded no horizontal overflow or browser errors; desktop and mobile screenshots were inspected before clearing the generated files.

## Measurement limits

The demonstration uses synthetic records, required-field and exact-duplicate rules, and a template draft. Its counters describe this sample session; they are not customer outcomes or performance benchmarks. No ongoing service, CRM integration or persistent prospect store is implemented by the marketing site.

Earlier local Lighthouse measurements were mobile 98/100/100/100 and desktop 100/100/100/100 using compressed static delivery and a production-origin simulation. These predate the current pages and are not live-site benchmarks. Re-run performance and dependency audits to establish current measurements.

Automated accessibility checks do not establish complete WCAG conformance. Physical-device and screen-reader testing remain manual checks. The owner reports local contact submission works; actual inbox receipt and delivery on the deployed origin still need explicit confirmation. Real delivery tests require permission.

## Learning platform Phase 1 — 16 December 2026

Repository inspection confirmed the static-export architecture, existing Playwright/axe coverage and draft guards. Initial `npm run check` passed. Initial `npm run build` stopped with a Next.js security advisory; its retry passed, followed by `npm test`: 30 passed, three editorial-only tests skipped. `npm audit` found 15 dependency vulnerabilities; `npm audit fix` applied compatible updates and reported zero vulnerabilities. Post-update checks are recorded below when observed.

Docker/Colima was initially stopped. Starting the existing local engine required sandbox escalation. Project-local Supabase CLI initialisation also required access to the CLI cache outside the workspace. No external account was created.

Post-update `npm run check` and `npm run build` passed on Next.js 16.5.2; export verification confirmed draft exclusion. `npm test` initially could not bind localhost under the sandbox, then passed with sandbox escalation: 30 passed, three editorial-only skips. Independent Phase 1 peer review identified unsupported Supabase 3 CLI `--local` flags; both scripts were corrected and verified against installed CLI help. No unit-test pass is claimed at this foundation stage. Local stack startup is downloading container images after registry timeout retries; database checks remain pending.

## Learning platform Phase 2 — in progress

The local Supabase stack started successfully after image-download retries. `npm run db:reset` applied the foundation migration and synthetic seed to a clean local database. `npm run test:db` passed 16 real PostgreSQL permission tests, including anonymous and two-learner isolation, protected lessons, answer-key denial, forged completion denial and admin membership. `npm run check` passed after correcting a React effect lint finding. Account browser checks and independent review are pending.

Phase 2 review: no further blocking schema/RLS finding. Fixed silent browser-test fallbacks so missing backend configuration now fails account journeys rather than reporting a pass. Added actual registration, local captured-email verification, recovery, password update and new-password sign-in; the complete auth journey passed. Aligned configured backend minimum password length to eight characters. A second clean reset and all 16 database permission checks passed. Current seed intentionally receives failed/passed historical attempts in Phase 3, once trusted assessment operations exist. Exactly-one-correct-option publishing checks are required in Phase 4 (the present unique index enforces at most one).

Phase 2 closed: final production browser suite passed 33 tests (three editorial-only skips), including the real local email account journey. Independent review findings were fixed before assessment work.

## Learning platform Phase 3 — in progress

`npm run check` and `npm run build` passed with the four new static learning routes. `npm run test:unit`: four behavioural rule groups passed. The initial tsx CLI runner could not create its IPC socket in the sandbox; switching to Node's test runner with the tsx import removed that unnecessary dependency. `npm run test:db`: 55 real PostgreSQL assertions passed across permission, assessment and selection tests. `npm run test:integration`: the real API test passed concurrent attempt starts, five concurrent submissions, interrupted-request retry, private-schema denial and forged-completion denial. Browser journey and peer review are pending.

Phase 3 review found and fixed published-question eligibility when a newer draft exists, a draft prerequisite-title leak and stale view/mutation responses after query navigation. Regression assertions increased database coverage to 58 passing checks. The first learning browser run exposed an asynchronous controlled-checkbox issue; immediate confirmation UI with rollback and server refresh fixed it. Subsequent full production browser run passed 34 tests (three editorial-only skips), including fail, feedback, refresh/resume, retry, pass, prerequisite unlocking and progress in a separate authenticated browser context. Final mutation-race recheck is pending below.

Phase 3 closed: final lint/typecheck, production export and all 34 production browser checks passed again after all response guards were applied. Three editorial-only tests were skipped in production mode.

## Learning platform Phase 4 — in progress

Admin migrations apply on clean reset. `npm run test:db` passed 85 assertions. `npm run test:integration` passed two real API tests, including an administrator reset racing learner submission with timeout protection and no deadlock. Peer review identified a publication/retirement race, premature selection of newly saved records, whitespace-only required fields and published-course description validation; fixes and regressions are applied. Tests now create a real open attempt and prove reset cancellation, rejected resume/submission, transitive completion clearing and preserved historical feedback. Admin browser journey and final review remain pending.

The first admin browser run failed on an exact label selector for a nested select; the observed accessible combobox name is now used. One retry overlapped a local reset and failed because Auth status keys were temporarily unavailable. This was a test orchestration error; resets and backend-dependent test runs must be sequential. The final course-save/publication lock was applied and all 85 DB assertions plus both real API integration tests passed again. The isolated admin browser retry follows the completed reset.

The admin browser journey reached publication and learner quiz completion, then timed out locating a prefilled textarea by exact nested-label text. Accessible textbox-role selectors now cover that edit. Fixture cleanup also exposed foreign-key ordering between banks and quiz configurations; the test now removes its own quiz configuration before deleting its course and always closes the SQL connection. The next retry runs reset, database tests and browser test sequentially.

Phase 4 closed: final `npm run check`, `npm run build` and production browser suite passed: 35 passed, three editorial-only skips. The admin browser journey creates/publishes a course, module, lesson and bank, verifies immediate learner visibility, completes a quiz, publishes edited questions, verifies old feedback unchanged and denies non-admin direct navigation. Admin axe checks pass. All peer-review fixes are applied, including serialising published-course edits with publication.

## Learning platform Phase 5 — in progress

Added a protected dashboard query, required-lesson progress, module milestones, next-lesson ordering and recent attempts. Home and navigation now lead with learning, with services preserved. Prior security/assessment regression checks remain passing: 85 DB assertions and two real API integration tests. New dashboard checks and browser regressions follow.

Phase 5 gate: lint/typecheck and export passed. A database rerun exposed a test assertion that assumed only one reset audit existed; it now scopes by its target learner, so independently retained integration-test audit events do not contaminate it. Peer review found enrolled-admin dashboards counting draft lessons; dashboard lesson lists now filter published status for every role. `npm run test:db`: 93 passed; `npm run test:unit`: four groups passed; `npm test`: 37 passed, three editorial-only skips. Dashboard axe, denominator, milestones, next action and both latest outcomes passed. Mobile homepage screenshot was inspected without clipping.

Phase 5 peer review confirmed the dashboard draft fix closed with no outstanding findings.

## Learning platform Phase 6 — in progress

Expanded exported-site browser suite passed 45 tests (three editorial-only skips), including four-width axe/overflow checks, a keyboard practical journey, safe Markdown, mocked opt-in YouTube, failed-network answer retention and retry, expired-token UI recovery and cross-tab sign-out. Real API tests separately verified an actually expired signed JWT is denied and user-controlled role metadata cannot grant administration. Database checks now cover 100 assertions.

Restore drill initially failed because a new PostgreSQL database already has an empty `public` schema, then because the ordinary `postgres` operator cannot restore managed Auth default privileges. The drill now removes only the isolated target's empty schema and restores original ownership/ACLs using the local bootstrap administrator. It passed identity/content counts, exact historical snapshots, restored profile isolation and answer-key denial. No active database was reset by this drill.

Final peer review found the per-learner attempt cap could race across different lessons and a delayed account lookup could overwrite sign-out. Both were fixed. Four real API integration tests passed, including twelve concurrent starts on different lessons resulting in exactly ten creations and two rate rejections, plus resumption at the cap. All four resilience browser tests passed after the account guard, including the delayed-lookup/sign-out regression. Peer review confirmed both findings closed.

`npm ci` passed from the lockfile; `npm audit` reported zero vulnerabilities. ESLint 9 emits its upstream support-status deprecation warning, but remains the compatible repository lint configuration. The final complete workflow is running; final results follow below.

First complete workflow: clean reset repeatability, lint/types, unit groups, all 100 database assertions, four real API integration tests, isolated restore, production build and actual-secret scan passed. The production browser suite passed; editorial preview then failed four all-rule axe checks on the existing preview notice being outside a landmark (`region`). The notice is now a labelled complementary landmark. Tests were not weakened. The workflow's `finally` production rebuild succeeded and excluded drafts despite the preview failure. A lost-acknowledgement browser regression now also commits a real submission before aborting its response, then retries the same attempt and checks that only one result exists. The complete gate is rerunning after these changes.

## Final complete workflow — 16 December 2026

`npm run check:full` passed after the preview landmark correction. No required check is currently blocked.

| Observed command/check                             | Result                                                                                                                                    |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                           | Passed; clean lockfile install.                                                                                                           |
| `npm audit`                                        | Zero reported vulnerabilities.                                                                                                            |
| Two consecutive `npm run db:reset` calls           | Passed; clean migrations and synthetic seeds repeatable.                                                                                  |
| `npm run check`                                    | ESLint and strict TypeScript passed.                                                                                                      |
| `npm run test:unit`                                | Four behavioural groups passed (progress, thresholds/config, video parsing, prerequisite graphs).                                         |
| `npm run test:db`                                  | 100 real PostgreSQL assertions passed across six files, including selection and completion rules.                                         |
| `npm run test:integration`                         | Four real Auth/Data API/PostgreSQL tests passed, including concurrent starts/submits/reset, expired JWT, role metadata and rate boundary. |
| `npm run test:restore`                             | Passed; isolated restore compared data/snapshots and rechecked RLS/key denial.                                                            |
| `npm run build` and `npm run test:secrets`         | Passed; static routes and draft exclusion verified; actual local privileged keys absent from export.                                      |
| `npm test`                                         | 47 passed; three editorial-only tests skipped in production.                                                                              |
| `npm run build:preview` and `npm run test:preview` | All 50 browser tests passed, including draft article rendering and accessibility.                                                         |
| Final `npm run build`                              | Passed; production rebuilt after preview, draft routes excluded.                                                                          |

Each implementation phase received independent peer review; findings were fixed and relevant checks rerun before advancement. Final review has no outstanding blocker. New CI runs the same full-check command, but no remote CI execution, deployment or push was performed. Initial failures and environment escalations are recorded above rather than presented as passes.

Local registration and recovery use Mailpit only. External YouTube playback and production email delivery are mocked or not invoked. Physical-device and screen-reader checks, live email delivery, hosted restore rehearsal and production provider configuration remain owner-managed work. Automated axe checks do not establish full WCAG conformance. The final visual capture/inspection results follow below.

The public/services Microsoft Playwright MCP workflow completed all 40 route/width captures with no overflow or browser errors, plus the approved demonstration states. The first learning visual run stopped after feedback capture because its quiz heading selector matched both the page introduction and content heading; the visual script now selects the content heading by level. This was a QA locator failure; the complete automated quality gate remains passed. The learning capture retry follows without resetting the backend.

Final visual QA: `npm run qa:learning` completed 36 screen/width combinations (home, catalogue, course, lesson, open quiz, submitted feedback, dashboard, account and populated admin editor at 375, 768, 1280 and 1440px), with zero recorded browser errors and no horizontal overflow. The synthetic open attempt created for capture was removed and a database check confirmed zero remaining visual-test attempts. `npm run qa:mcp` completed 40 public/services route/width combinations with zero recorded errors/overflow, plus demonstration states. Screenshot overviews were visually inspected at all four widths, with native-size lesson, dashboard, account, quiz/feedback and admin form inspections. A full-page admin capture repaint artefact after resize was resolved by scrolling to the top and waiting for repaint; separate viewport/element screenshots confirmed one header/title and normal lesson/question editor layouts. No application layout defect remained from that capture issue.

The in-app browser was unavailable after its prescribed connection attempt, so the repository's Microsoft Playwright MCP workflow supplied the visual evidence. Screenshots and reports remain ignored local review artefacts, not deployment files. The sensitive local backup archive was removed after the restore drill; regenerate it with `npm run test:restore` when needed.

All six phases are complete locally, with independent reviews and fixes recorded above. Production setup, approved teaching material/real video references, privacy/retention decisions, hosted recovery rehearsal and manual assistive-technology checks remain explicitly owner-managed. No deployment, remote push, external service-account creation, real email delivery or paid service activation occurred.

Final cleanup: repeated `npm run check` and `git diff --check` passed after QA-script refinements. The temporary static QA server was stopped to leave port 3000 available for `npm run dev`. The local Supabase stack remains running for review; `.env.local` contains only its public app configuration. Sensitive restore output was removed and both draft article directories remain absent from the final `out/` export.

## Reported sign-in failure — development loopback host

The owner reported the account page remaining on “Checking your session”. Reproduced against their running `next dev` server at `http://127.0.0.1:3000`, including a fresh browser context; `http://localhost:3000` worked. Local Supabase containers were healthy. Next.js 16.5.2 blocked the loopback alias from development resources/HMR, preventing client hydration. Previous automated journeys ran the static export and therefore did not exercise this development-server failure. The earlier completion report did not make that limitation clear enough.

Added `allowedDevOrigins: ['127.0.0.1']` to project-local Next configuration, retaining static export and avoiding a wildcard. A new `npm run test:dev` runs the real development-server journey for both hosts: home navigation → Sign in → local admin login → dashboard → admin panel → sign out. Before the fix: localhost passed and 127.0.0.1 failed on the missing sign-in form. After the fix: both tests passed, including absence of page/WebSocket errors. The complete check workflow now includes this development smoke suite before export verification. The attempted independent review was unavailable due to the agent usage limit; no independent review pass is claimed for this follow-up. Required lint/build/static browser regressions are being verified separately.

Sign-in follow-up verification: `npm run check`, `npm run build` and `npm test` passed after the origin fix (47 production browser tests passed; three editorial-only skips). Both new development-host journeys passed. No database/Auth configuration or admin-layout implementation was changed in this follow-up. The owner has requested a plan before redesigning the admin interface.

## Admin redesign — 17 December 2026

Phase 1 introduces a compact admin shell, searchable Courses list, course Details/Curriculum/Publishing tabs and distinct navigation. The original editor remains temporarily available only as a migration path while later phases replace its tasks. Existing comprehensive admin coverage is retained through that path; new tests exercise the new default experience.

Independent review found editable fields during saves, incomplete unsaved-navigation protection and stale outer state after original-editor mutations. Fields now disable during save, global and history navigation are guarded, course drafts survive cancelled navigation remounts, and parent state refreshes after original-editor changes. Further review caught busy-only history navigation lacking a restore URL; every mutation now captures it. Browser checks exposed duplicated navigation landmark names in the migration view and a lost uncontrolled draft after Back; both were corrected rather than weakening assertions. Final review found no remaining Phase 1 blocker; the phase gate checks are running.

Admin redesign Phase 1 gate closed: `npm run check`, `npm run build` and `npm test` passed (51 browser tests; three editorial-only skips). Independent review confirmed the fixes with no remaining blocker.

Phase 2 adds contextual module/lesson creation, atomic accessible reordering, guided Content/Practice/Quiz/Publishing lesson sections and separately saved practical guidance. The local migration was applied without resetting existing data. All 109 PostgreSQL assertions passed, including learner denial, duplicate/missing/foreign sibling rejection and audit recording. Independent review caught local lesson drafts surviving confirmed discard between tabs; tab changes now remount from the saved snapshot, with a regression test. Axe caught mismatched move-button names and breadcrumb distinction; labels and underlines were corrected. Final gate results follow.

Phase 2 gate closed: `npm run check`, `npm run build` and `npm test` passed (52 browser tests; three editorial-only skips). Peer review confirmed closure with no remaining blocker.

Phase 3 replaces the transitional question section with searchable course-scoped banks, latest-version filters, one question editor with adjacent correct-answer radios, version history and separate publication. Lesson quiz settings show published-pool counts and pass requirements. Independent review found no blocker. The end-to-end admin authoring test now uses the new course/module/lesson/bank/question/quiz routes and verifies a learner's immutable feedback after an edit. A focused search/quiz-discard test passed. An initial concurrent Playwright invocation collided with the shared trace directory; runs are now sequential. A select locator was corrected to target the combobox by its accessible name. Final results follow.

Phase 3 gate closed: `npm run check`, `npm run build` and sequential `npm test` passed (53 browser tests; three editorial-only skips). The actual publish/learner/history journey passed. Peer review found no remaining blocker.

Phase 4 development removes the original giant editor and separates learner Progress, Quiz history and Reset progress. Resets preview dependent lessons, require an account-specific confirmation and reason, and retain submitted feedback. Activity is searchable with action filters and a stated 100-event limit. Independent review found no blocker. Draft generations now reset all editor state after a confirmed discard or save, including same-tab navigation. The first reset/history journey passed; its repeat exposed a non-unique synthetic audit reason matching an earlier retained audit, so the test now includes its unique learner UUID. Existing fixtures are preserved rather than reset. Eleven admin views passed all-rule axe and overflow checks at the first three target widths; final gate results follow.

Final supplementary checks: all 112 PostgreSQL assertions passed after removal of the exact failed-test fixture; four unit groups, four real API integration tests and both development-host sign-in journeys passed. All eleven admin views passed full-rule axe and overflow checks at all four target widths (44 combinations). The preview browser gate includes the unique reset reason correction; results follow.

The editorial preview build and all 61 preview browser tests passed, including both MDX drafts. The subsequent production rebuild passed and verified both draft routes excluded; the actual-local-secret export scan also passed. Final production browser and rendered screenshot review results follow below. The full reset-based workflow was intentionally not invoked on the owner's retained local data; migrations were applied in place and database assertions run transactionally.

Rendered review: `QA_BASE_URL=http://127.0.0.1:3004 npm run qa:learning` completed 80 combinations: eight learner/public screens plus twelve redesigned admin screens at 375, 768, 1280 and 1440 pixels. No browser errors or horizontal overflow were recorded. Four admin screenshot overviews and native-size curriculum, question, quiz and reset screens were inspected. A final visual correction gives toolbar Add actions and standalone Back links blue underlined styling; verification and recapture follow. The QA harness now preserves existing open attempts and removes only newly created synthetic capture attempts, including on failures.

The final quiz-settings review found that a configured topic with no remaining published questions disappeared from the form. Topics now include saved minima as well as published topics, keeping depleted requirements visible and blocking invalid saves. Independent review verified this correction. Its regression initially matched both the application alert and Next's route announcer; it now scopes the alert to main. A repeated curriculum test also exposed an assertion accepting a temporarily disabled reorder button while the request was still pending; it now waits for the explicit saved acknowledgement before navigation. Final results follow.

## Final admin redesign acceptance — 17 December 2026

All four redesign phases are complete locally. Each phase received independent peer review and fixes before advancement; the final depleted-topic correction was independently reviewed too. No review finding remains open.

| Observed check                                     | Result                                                                                                                                                                          |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                                    | ESLint and strict TypeScript passed after the final changes.                                                                                                                    |
| `npm run build`                                    | Production static export passed; both editorial draft routes absent.                                                                                                            |
| `npm test`                                         | **59 passed**, three editorial-only skips, including the final depleted-topic and saved-acknowledgement regressions.                                                            |
| Editorial preview build and `npm run test:preview` | **61 passed** before the additional depleted-topic regression was added; draft rendering and accessibility passed. Production was subsequently rebuilt.                         |
| `npm run test:db`                                  | **112 assertions passed** across seven files.                                                                                                                                   |
| `npm run test:unit` / `npm run test:integration`   | Four behavioural groups and four real API tests passed.                                                                                                                         |
| `npm run test:dev`                                 | Both localhost and 127.0.0.1 sign-in → dashboard → redesigned admin → sign-out journeys passed.                                                                                 |
| Admin axe/overflow checks                          | Eleven workspaces at four widths: **44 combinations passed**.                                                                                                                   |
| Final Microsoft Playwright MCP captures            | **80 combinations**, zero browser errors and zero horizontal overflow; four-width overviews and native-size key screens inspected. Final recapture also passed after all fixes. |
| `npm run test:secrets`                             | Actual local privileged keys absent from the export.                                                                                                                            |
| Cleanup / whitespace                               | Two retained seeded courses, zero open capture attempts for the synthetic history account; `git diff --check` passed.                                                           |

The local migration was applied in place without resetting retained data. The temporary static QA server was stopped. The development server remains running at http://localhost:3000/admin/ (HTTP 200 observed), with local Supabase running for owner review. No deployment, remote push or external infrastructure change occurred. Manual screen-reader and physical-device checks remain outside the observed automated/screenshot verification.

## Learning homepage focus — 20 December 2026

Updated the homepage introduction break, single Explore learning hero action and video-first learning sequence. Moved its business/service sections to a new `/business/` overview, preserving `/solutions/` and existing service links. Added three clearly labelled illustrated video placeholders, ten planned challenge previews and a static `/challenges/` directory with matching anchors. Both routes are included in export verification, navigation and sitemap. Challenges use an initial editorial order; no popularity or usage figures are claimed, and actual popularity ordering remains dependent on real challenge usage data. No live challenge runner or fabricated video IDs were introduced.

Independent review found no concrete blocker. Lint, strict TypeScript and the initial production static build passed. The local Docker engine and existing Supabase stack were restarted without resetting retained data; no database/schema change is part of this homepage work. Browser and rendered review results follow.

Initial exported browser run passed the new homepage/challenge flow and new-page accessibility checks; one existing contact assertion still looked for the moved business CTA on `/`. It now verifies that CTA on `/business/`. The Microsoft Playwright MCP run completed 48 public route/width captures with zero browser errors or overflow. Visual inspection found the video-placeholder caption clipped at 375px despite no page overflow; the preview frames now have a minimum height and non-shrinking captions, with a geometry regression. The business intro action also received normal spacing. Final preview and production checks are running.

The caption correction exposed an aspect-ratio interaction: a minimum height with automatic width expanded preview frames to 420px on a 375px screen. The preview responsive check caught it. Microsoft Playwright MCP measured the overflowing elements directly; frames now have an explicit 100% width alongside their minimum height. The homepage regression now checks both page width and caption containment. Checks are rerunning; these failures are not recorded as passes.

Final homepage acceptance: `npm run check` passed; `npm run build:preview` and all **65 preview browser tests** passed; the subsequent production `npm run build` passed with both editorial draft routes excluded; `npm test` passed **62 tests with three editorial-only skips**. Both `npm run test:dev` host journeys passed against the existing development server. The updated business navigation, preserved contact destinations, ten challenge anchors, single hero action, video-first copy, absence of placeholder iframes/external requests, and mobile caption/width regressions passed.

Final Microsoft Playwright MCP recapture completed **48 public route/width combinations**, with zero console/page errors and zero horizontal overflow. Rendered homepage, business and challenge screens were inspected across 375, 768, 1280 and 1440px; a native-size mobile video-section capture confirmed all captions visible. Independent review verified the width/caption correction and has no remaining blocker. `git diff --check` passed. The temporary static QA server was stopped; the owner's existing development server at http://localhost:3000/ remains available (HTTP 200 observed), and preserved local Supabase services remain running. No deployment, remote push, real challenge analytics or fabricated popularity ranking is part of this change.

## Reported administrator access spinner — 20 December 2026

Owner reported `/admin/` remaining on “Checking administrator access…”. Local app and Auth health checks both returned HTTP 200. In an isolated Microsoft Playwright MCP browser, signed-out direct entry returned the sign-in prompt, and a clean synthetic-admin sign-in followed by direct `/admin/` entry opened Courses. The exact state of the owner's existing browser session has not been established; no root-cause claim is made for that session.

A concrete failure mode was found: the initial `admin_state` read had no deadline and could leave the page loading indefinitely when the read or session preparation stalled. Added a 12-second deadline, cancellation of the read on timeout/retry/unmount/sign-out, and epoch invalidation to ignore late responses. Retry clears the old error and starts a fresh check; the page retains its account link. Only initial access reads gain this deadline, with optional abort support in the RPC helper; writes and database permission checks are unchanged.

`npm run check` and `npm run build` passed. Three focused exported-site tests passed: stalled read → timeout and cancellation → successful retry; signed-out entry → account form; cross-tab sign-out during a pending read → no private content restored by the late response. Independent review found no blocker. Full browser and direct-development-entry results follow.

Owner clarification: the header showed “Sign in”; the supplied Incognito screenshot then showed the completed access check and “Sign in to continue learning”, with the administrator account link. That screenshot establishes signed-out entry, not an ongoing spinner. The owner was directed to the account link and the documented local synthetic admin credentials. The deadline/cancellation change addresses the separately reproduced stalled-read behaviour without bypassing sign-in.

Access-check follow-up gate closed: `npm run check` and production `npm run build` passed; full `npm test` passed **65 tests with three editorial-only skips**; both development-host journeys passed, now including direct `/admin/` entry with a restored session. Microsoft Playwright MCP also induced a stalled read on the real development server, observed the 12-second recovery message at 375px with no horizontal overflow, and recovered to Courses through Try again. The recovery screenshot was inspected. Independent review has no outstanding finding, and `git diff --check` passed. The owner's original browser/session stall was not reproduced; the subsequent supplied screenshot confirms the signed-out prompt. No database permissions, admin assignments or production infrastructure were changed.

## Direct administrator sign-in — 20 December 2026

Replaced the signed-out `/admin/` error/retry experience with an administrator sign-in form rendered on that route. Email/password sign-in opens the requested workspace automatically after server permission checks. The form includes inline password recovery, credential-error feedback, disabled pending controls and a slow-request notice with explicit reload recovery. Its native method is POST so an unhydrated form cannot place credentials in a GET URL. Signed-out visitors make no `admin_state` request. Restored sessions enter the workspace; sign-out returns directly to the sign-in form. Non-admin accounts see an explicit permission explanation with an account-switch action and learner dashboard link. Retry remains available for actual access-service failures.

The existing read deadline and cancellation protections are retained. No admin membership, database grants, stored learning content or public registration behaviour is changed. Targeted sign-in and regression checks are running; observed results follow.

Independent review found that an early Promise.race rejection could permit a second sign-in while the first was still pending. The deadline now shows a slow-request notice while keeping the form and mode switch locked until Auth settles; Reload sign-in discards the old page/request before another attempt. A real-response regression passed: delayed admin sign-in → notice/locked form → reload → learner sign-in → late admin response cannot replace the learner. Peer review confirmed closure. All eight focused tests passed, including sign-in/recovery axe and overflow checks at four widths.

Microsoft Playwright MCP captured sign-in and recovery at 375, 768, 1280 and 1440px (eight captures), recorded no page errors or horizontal overflow, then signed in directly and opened Courses. Screenshots were inspected. Full-suite and development-host results follow.

A full-suite run exposed a race in the slow-Auth test harness: removing the route interceptor before clicking Reload could release the withheld sign-in response. The test now keeps the interceptor installed until reload and permits only subsequent password requests through. Two repeated executions passed. The application continues to lock overlapping sign-ins; no assertion was weakened. Final full-suite/development checks are running after this test correction.

Direct administrator sign-in gate closed: `npm run check` and production static `npm run build` passed; full `npm test` passed **70 tests with three editorial-only skips**. All **four development-host tests** passed, including direct form sign-in and reload/session restoration on localhost and 127.0.0.1. The separate editorial-preview build and three focused MDX rendering/accessibility tests passed; production was subsequently rebuilt with draft routes excluded. The eight sign-in/recovery width captures were inspected, including native-size mobile and desktop forms. Independent review has no remaining blocker, and `git diff --check` passed. The temporary static QA server was stopped; the existing development app remains available at http://localhost:3000/admin/ (HTTP 200 observed). No deployment, remote push, admin assignment or production service change occurred.

## Administrator course/title simplification — Phase 1

The owner narrowed this work to administrator functionality. Added private structured title, question and challenge tables, secured title CRUD, revision checks for atomic replacement, canonical YouTube links, append-only title ordering and a scoped course-delete function. No learner assessment or progress functionality is added.

Inspected local courses: two explicitly flagged demonstrations (published Linux demonstration and draft demonstration), four linked legacy lessons and two course enrolments. The requested cleanup removed both known demonstrations and related learning rows without resetting the database. A scoped local record archive was written outside the repository; users, profiles, administrator memberships and all non-target course records were compared before/after and preserved. The retained application course count is zero.

Default seeds now contain local accounts only. Legacy course fixtures moved to supabase/fixtures/legacy-learning.sql. Test commands load them transiently, refuse fixture-ID collisions with non-fixture content, serialise fixture lifecycle, and remove only the fixtures they added. Existing application and account data is retained. Phase gate results follow.

Phase 1 gate closed: 135 database assertions passed; `npm run check`, production `npm run build` and `npm test` passed (70 browser tests, three editorial-only skips). Independent review verified the tightened fixture lifecycle: any existing fixture course, altered synthetic account, conflicting email or hosted backend causes refusal before seeding. No blocker remains. Courses are removed again after regression runs; no database reset was used.

## Administrator course/title simplification — Phase 2

Normal course entry now opens an ordered title list, with separate course editing and contextual Edit/Delete controls. New courses remain drafts. Explicit legacy curriculum/publishing links remain functional for existing application compatibility. Added real browser CRUD and cancelled-deletion coverage; retained existing lesson, quiz-bank and publishing regressions.

Peer review caught an incorrectly escaped native title pattern; rendered review caught a toolbar rule overriding button text colour. Both were fixed. A new editing test reproduced an implicit textarea label including saved content; an explicit label/control association fixes it. After fixes, `npm run check`, production `npm run build` and `npm test` passed (71 tests, three editorial-only skips). Four-width course screenshots and mobile form were captured; course overflow checks and existing four-width accessibility suites passed. Peer review has no remaining blocker.

## Administrator course/title simplification — Phase 3

Added the four-field editor, explicit accessible labels, field errors with focus on the first invalid field, paste-format guidance, structured JSON support for multiline/ambiguous content, YouTube normalisation, atomic full replacement and stale-revision protection. Failed saves and cancelled navigation retain the draft. New titles append automatically; edits preserve position.

Independent review found a fence beginning on the Solution: line was not tracked. Fixed that case and rejected unclosed fences; regression preserves literal Challenge: lines within code. All 10 unit tests passed. `npm run check`, production `npm run build` and `npm test` passed (73 browser tests, three editorial-only skips), including invalid paste sending no save request, replacement without duplicate children, append order, deletion confirmation, failed-save recovery and two-session conflict rejection. Four-width editor captures reported no horizontal overflow. Full-page desktop capture showed a browser capture artefact (repeated viewport segments despite one main/banner); viewport captures were used for review. Peer review has no remaining blocker.

## Administrator course/title simplification — Phase 4

Implemented saved-title review with Quiz, Practical Challenges and YouTube Video sections. Administrators see all question options/keys and all challenge solutions; video review is a canonical link only. Review navigation retains deep-link state and uses aria-current. Title/course membership is checked before reads and against returned data. All pasted content renders as escaped text. No new learner sampling, scoring, completion or progress workflow was added.

Initial final gate passed `npm run check`, production `npm run build` and all 75 production browser tests (three editorial-only skips). New coverage checks all three review sections and editor at four widths with axe, deep-link reload, cross-course refusal, safe HTML text and timed-out detail read recovery. Independent review reported no blocker. Microsoft Playwright MCP captured 16 title-review/editor viewport combinations at 375, 768, 1280 and 1440px, observing zero console/page errors and zero horizontal overflow. Representative captures across all four widths were inspected. Explicit list marker CSS was added after visual review to retain question numbers and option letters despite Tailwind resets.

A supplementary database run initially encountered the separately retained visual fixture, causing the old exact-course-count assertion to fail (three courses instead of two). Removed that specific synthetic visual course, then reran: all 135 database assertions passed. The 10 unit tests, all four development-host sign-in checks and all three editorial-preview tests passed. Production export restoration and final checks after list-marker styling follow.

Final Phase 4 acceptance: the new review test initially matched a same-named list heading before detail navigation committed. It now requires the destination h1, strengthening the assertion. Two repeated focused runs and the subsequent full `npm test` passed: **75 tests, three editorial-only skips**. Final `npm run check`, production `npm run build`, client-secret scan and `git diff --check` passed. The production export excludes editorial drafts. Peer review confirmed the test correction and has no outstanding finding.

Post-test SQL observed **zero courses and zero titles**, with all four original synthetic accounts and the original administrator membership preserved. Microsoft Playwright MCP independently observed the empty Courses screen and visible Create course action. All temporary course/title fixtures, including the visual course, have been removed. The administrator-only phase is complete; no deployment, remote push, database reset or production infrastructure change was performed.

## Simplified administrator navigation — 21 December 2026

Removed Questions & quizzes, Learners and Learner dashboard shortcuts from the admin sidebar. Retained Courses and Activity; Account expands to Account settings and Sign out. Existing legacy routes, permissions and content remain intact. Sign-out uses the existing unsaved-work guard and pending-operation lock, returns to the admin sign-in form, and ignores late error updates after workspace invalidation. The native disclosure supports keyboard activation and Escape with focus return.

All three focused navigation tests passed, covering four-width axe/overflow checks, keyboard disclosure behaviour, cancelled discard before sign-out and failed server revocation. An initial test incorrectly expected failed revocation to retain the local session; inspection of the installed Auth client confirmed local sessions are removed before the revocation request. The corrected test verifies signed-out state immediately and after reload despite the failed request. Independent review verified this correction and the late-error guard; no blocker remains.

Microsoft Playwright MCP captured the open account menu at 375, 768, 1280 and 1440px, observing only Courses/Activity primary links, zero horizontal overflow and zero page errors. Mobile and desktop captures were inspected. The owner's existing Linux Foundation course was observed and preserved; synthetic regression courses remain temporary. Source checks and the production static build passed. Full suite and development-host results follow.

Navigation acceptance complete: `npm run check`, production `npm run build` and full `npm test` passed (**78 tests, three editorial-only skips**). All four development-host sign-in/account-menu journeys and all three editorial-preview checks passed; the final production export excludes drafts. `git diff --check` passed. Read-only post-test verification found the owner's Linux Foundation course preserved and zero retained regression courses. Independent review has no outstanding finding. No deployment, database migration or production-service change was made.

## Activity reset and administrator account options — 21 December 2026

Added an administrator-only, explicitly confirmed full activity reset. The secured function clears all events, not just the latest 100 or filtered rows, without adding a replacement event. The Activity toolbar explains the scope; cancellation and request failure preserve history, and success clears filters and shows an empty state. The unrelated learner-deletion request queue was removed from the Activity display; stored requests remain intact.

Account options now check the current user’s administrator membership with a bounded, cancellable read. Learner deletion controls remain hidden until the role is confirmed to be a learner; admin accounts link to administration and cannot submit requests through the secured function. Sign-out clears the cached role. Existing learner deletion requests remain supported.

All 149 database assertions passed, including a reset beyond 100 records, permission/confirmation refusal, no replacement reset event, new activity after reset, data preservation and account-role restrictions. The old database test assumed exactly two courses globally; it now asserts both known regression courses are visible alongside retained owner courses. No owner course is removed. Browser testing exposed an implicit select-label issue on Activity type; changed it to an explicit label/control association. Peer review reported no blocker. Final browser/build results and requested live-history clear follow.

Final application gate passed: `npm run check`, production `npm run build`, **80 production browser tests** (three editorial-only skips), all four development-host checks and all three editorial-preview checks. Production was rebuilt with drafts excluded. Eight MCP Activity/account width captures reported no overflow; administrator account captures showed no deletion-request button. Representative mobile, tablet and desktop images were inspected.

The actual button revealed an API-only database guard: the first DELETE without WHERE was refused with “DELETE requires a WHERE clause”, leaving all 868 activity rows intact. SQL-only tests had not exercised that connection-level guard. Added the explicit `where id is not null` predicate (id is the non-null primary key), updated the local function, and retried through the real authenticated UI. The reset succeeded: **868 activity events removed, zero remaining**, an empty list and disabled reset button observed. Before/after counts of courses, titles, questions, challenges, accounts, completions and deletion requests were unchanged; the owner's course remains present. An attempted direct LOAD of the guard library was disallowed for the local SQL role; the real API retry supplies the observed guard verification. Independent review confirmed the correction and has no remaining blocker. The database and focused browser checks are rerunning after this SQL-only fix.

Post-fix verification complete: all **149 database assertions** and all **four focused account/activity browser tests** passed. Final read-only verification still found zero activity rows and unchanged unrelated record counts. `git diff --check` passed. No deployment, remote push, production service change or owner-course mutation occurred.

## Rich question/challenge paste formats — 21 December 2026

Owner supplied Q1. headings, bullet/checkbox options, a separate numbered answers/explanations table with two multi-answer questions, and four numbered challenges with detailed pre-solution sections. Extended the importer to accept these conventions while retaining existing Question:/inline-answer and JSON formats. Added private structured multiple-answer indices, explanations and challenge instructions; existing single-answer rows/payloads retain compatibility. Review shows every correct option, explanations and preserved instructions. Learner quiz execution remains outside scope.

Fourteen unit tests passed, including a 15-question/four-challenge structure, both multiple-answer keys, tab/Markdown answer tables, malformed/conflicting/missing keys, legacy formats and lossless round trips. Peer review found pre-solution blank paragraphs/fences were not preserved; fixed both and added a regression with literal structural headings inside instruction code. No outstanding review blocker. All 157 database assertions passed, including rich storage, invalid-key rejection, instruction/explanation types and legacy payload compatibility. Source checks and production export passed. A focused real browser save/review/reopen/edit/save journey passed; final full-suite results follow.

Microsoft Playwright MCP captured rich question and challenge review at 375, 768, 1280 and 1440px, observing no horizontal overflow and two correct-answer indicators for the multi-answer item. Synthetic visual data is isolated for cleanup; existing owner content is retained.

Rich-import acceptance complete: all **81 production browser tests** passed (three editorial-only skips), including the new rich paste → save → review → edit → save journey. All **14 unit tests**, **157 database assertions**, **four development-host checks** and **three editorial-preview checks** passed. Final `npm run check`, production static export with drafts excluded and `git diff --check` passed. Paste examples now demonstrate Q-numbered questions, comma-separated answer keys and detailed numbered challenges. Visual captures were inspected; the isolated visual course/title and only their own audit targets were removed. Independent review has no outstanding finding. Existing owner content was not replaced or imported automatically; no deployment or remote push occurred.

## Learner portal Phase 1 — architecture review

Read-only local inspection found one course, one saved title, 15 questions (two multi-answer) and four challenges, all with instructions. Reviewed the legacy lesson APIs, title authoring tables, Auth and dashboard. Independent architecture review found no blocker in docs/learner-portal.md. Rules follow the latest approved brief: strict >80% pass, 60–80% sampling with documented small-bank fallback, saved difficulty order, persistent practical assignment and completion-before-solution. Owner drafts remain unpublished. Phase 1 is closed; Phase 2 implementation follows.

## Learner portal Phase 2 — secure foundation and publishing

Added private title progress/attempt/assignment snapshot tables and secured course/title reads. Existing legacy history and owner content remain separate. Added optional expected outcomes sourced only from learner-visible instructions, never hidden solutions; authoring supports an explicit JSON field. Course publication is explicit; owner drafts were not published.

Independent review found readiness checks could be bypassed by legacy publishing or editing a published title. Centralised validation now applies to both publishing APIs and published title saves/deletes, including refusal to remove the final title until unpublishing. Regression tests pass. A test fixture include was not mounted inside the database runner; inlined its transactional setup. Final Phase 2 gate passed: all 174 database assertions, npm run check, production npm run build and npm test (81 passed, three editorial-only skips). Peer review confirmed closure. Phase 2 is complete.

## Learner portal Phase 3 — navigation

Added title-based course navigation with legacy fallback, static title shell, opt-in video and saved title progress. Sign-in links retain a restricted internal learning return path. Resource reads have deadlines, cancellation and auth-change sequence invalidation. New browser checks cover sign-in return, repeated visits and four-width axe/overflow checks. MCP captured the title at all four widths; mobile/desktop were inspected and the visual fixture was removed.

Two old quiz tests used an ambiguous heading shared by h1 and h2; strengthened them to require the actual quiz h2. A first rerun had already loaded the old resilience assertion; the fresh run passed all 83 browser tests (three editorial-only skips). npm run check is warning-free and production build passed. Independent review confirmed navigation/auth protection and the assertion corrections. Phase 3 is complete. Assessment/practice entry controls are connected in phases 4 and 6 before final delivery.

## Learner portal Phase 4 — persisted quiz attempts

Added owned quiz start/resume/read/partial-save APIs, snapshot question/option keys in private tables, random 60–80% whole-number sampling with one-/two-question fallback, original difficulty order and a unique open attempt. Repeated starts return the same assignment. Server validates belonging question/options, duplicates and answer shape. The browser auto-saves selections, locks concurrent writes, retains failed drafts and permits explicit retry. No key/explanation is returned by open-attempt responses.

Independent review found failed drafts could be lost through global links or Back. Reused the shared navigation guard; modern browser traversal needs early Navigation API cancellation before Next restores a cross-route destination. Retained the popstate fallback, preserved Next history state and cached attempt drafts across transient remounts. Accepted reload/discard and sign-out clear cached drafts. Tests now observe cancelled traversal rather than waiting for a correctly prevented page load. Eight focused quiz/admin guard regressions passed. All 190 database assertions passed, including small/empty banks, assignment order, no duplicates, ownership and partial persistence. Source/build passed; final full browser gate follows.

Phase 4 gate closed: all eight focused guard tests and all 86 production browser tests passed (three editorial-only skips); all 190 database assertions, source checks and build passed. Independent review cleared the draft-cache/discard/sign-out fixes and traversal tests. MCP captured five persisted quiz questions and saved selections at all four widths without horizontal overflow. Phase 4 is complete.

## Learner portal Phase 5 — marking, results and retries

Added transactional exact-set marking against assigned snapshots, strict >80% pass arithmetic and idempotent submission. Submitted responses expose counts, percentage, selected answers and per-question correctness but no keys/explanations. Individual reveal checks ownership, submitted state and incorrectness; retry creates a fresh persisted set and clears UI selection/reveal state. Tests cover 80% refusal, partial multi-answer failure, source edits retaining historical keys/explanations, wrong-owner reveal, alternative retry sets and repeated submission.

All 206 database assertions passed. A published visual fixture exposed an old test assuming exactly one published course; strengthened it to assert the known published fixture is visible and no draft is visible alongside additional published content. Source/build and focused quiz tests passed; independent review found no blocker. MCP exercised a real submitted 0% attempt: zero answers revealed initially, exactly one after clicking its Reveal button, with four remaining buttons unchanged. Final full-suite gate follows.

Phase 5 gate closed: all 87 production browser tests passed (three editorial-only skips), with 206 passing database assertions and clean source/build checks. Independent review found no marking, ownership or reveal leak. Phase 5 is complete.

## Learner portal Phase 6 — practical assignments

Implemented owned, persisted three-/four-challenge assignment with small-bank fallback and immutable instruction/outcome/solution snapshots. Normal read/completion responses exclude solutions. Completion is idempotent and reversible; reveal requires completion and explicit request. The UI hides solutions again on completion changes and refresh. Expected outcomes are extracted only from pre-solution instructions; absent separate outcomes are shown honestly without copying hidden solutions.

A controlled checkbox initially reverted while awaiting its server response; added immediate pending feedback with rollback on failure. Final gate passed all 221 database assertions, source/build checks, focused practical journey and all 88 production browser tests (three editorial-only skips). Independent review found no blocker. MCP confirmed three assigned challenges, disabled reveal before completion, explicit solution display afterwards and no overflow at four widths. Phase 6 is complete.

## Learner portal Phase 7 — dashboard and persistent progress

Added an owned title dashboard with courses started, titles attempted, best score/date, assigned practical percentage, title/course completion and recent attempts. Quiz plus all assigned challenges is required for title completion. Unpublished/deleted course history remains recorded without linking to inaccessible content. Legacy-only accounts retain the existing dashboard; mixed accounts show earlier records separately.

All 232 database assertions, source/build checks, focused dashboard/legacy/resilience checks and all 89 production browser tests passed (three editorial-only skips). Browser coverage includes sign-out/return, partial progress, best dates, all assigned challenges and 100% title/course completion, with four-width axe checks. Independent review found no blocker. MCP completed a real synthetic retry at 100%, completed its three assigned challenges and observed 1/1 titles complete at all four widths without overflow. Phase 7 is complete.

## Learner portal Phase 8 — final acceptance

Fixed semantic retry comparison across authoring replacements that regenerate question IDs, per-title video consent and friendly malformed-ID states. Expected-outcome extraction ignores fenced headings; its unit regression passes. Independent final review found no blocker in those changes or the new real-API concurrency and ownership tests.

Final observed gates: `npm run check` passed without warnings; production `npm run build` passed and verified static routes with drafts excluded. All 15 unit tests, 233 database assertions and five real API integration tests passed. API coverage includes concurrent start/retry/submission, exact marking, wrong-owner denial, completion-gated solution access, unpublished access refusal and retained deletion history. `npm test` passed 89 tests with three intentional editorial-preview skips; all four development-host authentication checks and all three separate editorial-preview checks passed. Rebuilt production after preview; `npm run test:secrets` confirmed no actual local privileged/SMTP secrets in the exported output.

MCP exercised real synthetic saved attempts, individual answer reveal, a 100% retry and all three assigned practical completions, observing 1/1 titles complete. Open quiz, submitted results and practical assignment screens had zero axe violations and no horizontal overflow at 375, 768, 1280 and 1440 pixels; title/dashboard four-width axe coverage also passed in regression tests. Fresh dashboard checks confirmed persistent 100% progress after signing in again. A malformed title URL displayed the friendly selection error. An expired visual session initially displayed the signed-out state; signing in restored its owned progress. External YouTube playback was not used as evidence of competence or tested against the live provider.

Removed only the temporary visual course, associated portal records and its own audit targets; stopped the temporary QA server. Final database inspection found only the existing owner course, Linux Foundation, still draft, with one title, 15 questions and four challenges. No owner content was replaced or automatically published. Existing development server and local Supabase remain available. No deployment, remote push or production infrastructure changes occurred. All eight learner-portal phases are complete with independent review and fixes.

## Independent course/title publication and consistent JSON authoring

Added course-list Publish/Unpublish controls beside Edit/Delete and individual title controls in the ordered title list. New titles default to draft; existing live titles retain visibility. Both course and title publication are required for learner access, including saved quiz/practical operations. Unpublished titles leave dashboard denominators and navigation while preserving history. Title publication changes increment revisions so stale edits cannot silently overwrite content. Published-title readiness is validated even while its parent course is draft. Course-list actions use the existing publication API to support legacy and title-based courses.

Create/edit quiz and practical fields now share canonical formatted JSON, with matching examples and optional fields retained. Earlier numbered text formats remain accepted. Failed saves retain the exact draft. The first browser run exposed a JSON property-order expectation and an incorrectly updated failed-save assertion; fixed canonical field ordering and restored the unchanged-draft assertion. A fresh full gate passed `npm run check`, production `npm run build`, 15 unit tests and all 91 production browser tests (three intentional editorial-only skips). All 259 database assertions and five API integration tests passed, including 26 new publication/access/history assertions. Independent review found no blocker, including the final legacy-course and formatter refinements.

Browser tests exercise cancellation, course/title state independence, JSON create/edit/save and draft-title invisibility. Course/title lists passed four-width axe/overflow checks; MCP captured both at 375, 768, 1280 and 1440 pixels and inspected desktop/mobile screenshots. Open JSON guides also had zero axe violations and no horizontal overflow at all four widths. Read-only review of the owner title confirmed saved quizzes load as JSON. The owner course/title publication states were not changed through QA. No deployment or remote push occurred.

Final editorial-preview gate passed all three checks; production was rebuilt afterwards with draft routes excluded. Final client-secret scan passed. Temporary static QA server was stopped; regression fixtures cleaned themselves up. Final local inspection confirmed only Linux Foundation remains, course and title both draft, with its 15 questions and four challenges intact. `git diff --check` passed.

## Learner header account and sign-out clarity

Confirmed existing sign-in, registration, recovery and account settings, then replaced the changing Dashboard/Sign in header shortcut with a stable Account disclosure. It shows signed-out Sign in or signed-in identity, dashboard, settings and device-local Sign out. The profile icon remains visible outside the mobile navigation. Escape restores focus, outside interaction closes the disclosure and opening either header disclosure closes the other. Header sign-out consults the shared unsaved/pending-work guard before changing the session.

Independent review caught contradictory error feedback when a failed revocation had already cleared the local session. Header sign-out now checks the resulting session before choosing successful sign-out or retry feedback; a 503/reload regression covers this. Initial source lint caught a misplaced effect during editing; fixed before a successful build. Focused tests also identified old navigation expectations and an incorrect outside-click heading selector; updated those to the implemented UI without weakening draft/keyboard assertions. Source checks and production static build passed. New real-auth tests cover signed-out four-width accessibility/keyboard interaction, signed-in identity/dashboard/settings, cross-tab sign-out, reload persistence, revocation failure and cancelled/accepted dirty-form sign-out.

MCP captured signed-in and signed-out menus at 375, 768, 1280 and 1440 pixels. Signed-in screens had zero axe violations, no horizontal overflow and no page errors; signed-out axe/overflow checks passed in regression tests. Inspected mobile signed-in and desktop signed-out captures. Only synthetic local accounts were used; no owner course/title content or publication state was changed.

Final gate passed: all 95 production browser tests (three deliberate editorial-only skips), four development-host sign-in/admin checks and three separate editorial-preview checks. Production was rebuilt after preview with drafts excluded; client secret scan and `git diff --check` passed. Independent review has no outstanding finding. Temporary QA server was stopped; owner development server and local services remain available. No deployment or remote push occurred.

## Cloudflare npm 10 clean-install lockfile repair

Reproduced the owner’s exact `EUSAGE` error using npm 10.9.9 against the committed lockfile: missing top-level `@emnapi/runtime@1.11.3` and `@emnapi/core@1.11.3` package records. An isolated npm 11 package-lock-only regeneration did not add them; npm 10 regeneration did. Preserved only those two generated records in the final diff, keeping every existing dependency version and metadata record unchanged. A real npm 10.9.9 clean installation succeeded with 740 packages in an isolated directory, leaving the owner’s working node_modules untouched.

Added a pre-install CI npm 10.9.9 dry-run compatibility check and documented the failure/recovery. Verified that this exact check rejects the original lockfile and accepts the repaired one. Independent review found no blocker. `npm run check` and production `npm run build` passed, with draft routes excluded; full browser regression follows. No remote push, Cloudflare retry or deployment has been performed.

Repeated the real clean install using both exact logged deployment versions, Node 22.23.4 and npm 10.9.9: 740 packages installed successfully. The remaining package warning is an existing ESLint deprecation, not an installation failure.

Final application regression passed all 95 production browser tests (three deliberate preview-only skips). Source check, production build and diff whitespace checks passed. No source dependency versions, runtime application behaviour, owner data or production infrastructure were changed.

## Hosted administrator bootstrap preparation

Created an operator-only bootstrap script and a configuration template with email/password and connection fields left blank. Nothing was run against hosted Supabase. Default mode validates configuration without network access; explicit --apply is required to create/grant an account. Project/API/database endpoint matching, real email/password validation, verified existing accounts, unchanged existing passwords and idempotent membership are enforced. Auth creation and SQL grants are separate operations; failures retain created identities for retry rather than deleting them. Documentation explains private configuration, TLS and rerun behaviour.

Independent review found no blocker. All 17 unit tests passed, including new no-network configuration/secret-output and refusal checks. An initial strict TypeScript error in test fixture union typing was corrected before rerunning checks. Hosted account creation/grant has deliberately not been exercised; owner authorisation and private connection values are still required. Final application gates follow.

Final bootstrap preparation gates passed: all 17 unit tests, source checks, production static export and 95 browser regressions (three deliberate preview-only skips). Diff whitespace check passed. No hosted administrator has been created or changed; validation tests make no network connection. Apply-path integration remains to be performed only after owner-supplied private configuration and explicit execution instruction.

## Owner-approved hosted administrator migration

Owner explicitly authorised creation/application for hosted Auth UUID 5291bfea-2ea0-4e5c-9981-7909c8315799 and its matching verified email. Read-only hosted inspection confirmed the identity was verified and not an administrator. New migration 202612250001 grants only membership, skips absent identities in fresh environments, rejects mismatched/unverified identities and safely handles repeat execution. No passwords or Auth records are changed.

Transactional local test covered absent, mismatch, unverified and repeated verified grants; all changes were rolled back. Initial fixture email collided with an existing local account, so the test uses a synthetic email substitution without altering owner data. Independent review found no blocker; source checks, static build and all 95 browser tests passed (three deliberate preview-only skips). Hosted dry run listed only this migration. Applied it to explicit project grmldgttzpaqoqtpdsaa with seeds/roles excluded and Vault updates skipped. Hosted completion was successful; post-apply verification follows. No website deployment or remote Git push performed.

Post-apply hosted read confirmed verified=true, administrator=true and migration_recorded=true for the exact approved UUID/email. Password-based hosted login was not attempted because the owner's password remains private. The owner can open /admin/ with existing credentials; no frontend rebuild is required for membership changes.

## Learner feedback — automatic lesson video loading

Removed the extra Load lesson video action from current title pages and legacy lesson pages. Authorised lesson content now renders the privacy-enhanced YouTube player immediately, without autoplay or lazy loading. Updated privacy information and architecture wording to reflect the automatic connection. Public editorial video controls remain unchanged.

`npm run check` and production `npm run build` passed; static export verification excluded draft routes. `npm test` passed 95 browser tests with three deliberate editorial-preview skips. Updated regression coverage verifies automatic title player presence after sign-in and reload, a mocked legacy YouTube request without a button click, keyboard practical completion and four-width accessibility. Independent peer review found no blocker; corrected its documentation sentence and test-name suggestions. Playwright MCP verified the exported privacy wording and no horizontal overflow at its current viewport and captured a screenshot. No claim is made about live YouTube playback, which was mocked in focused regression tests. No deployment or remote push occurred. Quiz feedback remains the next separate work item.

## Learner feedback — quiz saving and submission

Confirmed that every selection already auto-saved progress, making the normal Save answers action redundant. Reproduced the old disabled-submit behaviour during an outstanding save and the form's Enter-key save action. Submission validation also appeared above the question list. The form now has one normal Submit quiz action, explains automatic progress saving, queues submission behind an active save, focuses the first unanswered question with associated inline guidance and displays status beside the actions. Retry saving answers appears only after save failure. Quiz save/submit calls opt into a 12-second abortable deadline; unsuccessful submission preserves selections and gives explicit retry feedback. Trusted server grading and idempotent submission are unchanged.

The two initial regression cases failed against the old export as expected. After fixes, all eight focused quiz tests passed, including incomplete-answer focus, Enter-key submission, delayed final save, failed save/retry, stalled-save timeout, submission rejection and loss of the acknowledgement after actual backend marking. The latter verifies an idempotent retry returns the existing result without creating another attempt. Independent peer review identified the missing request deadline/recovery coverage; follow-up review found no blocker after those additions.

`npm run check` passed. Production `npm run build` passed with static routes and draft exclusion verified. `npm test` passed 99 tests with three deliberate editorial-preview skips. Microsoft Playwright MCP separately signed in using temporary local synthetic fixtures, focused an unanswered question, completed the quiz and observed its results. The quiz validation screen had zero axe violations, no horizontal overflow and no page errors at 375, 768, 1280 and 1440 pixels. Captured all four widths and results; inspected mobile validation and desktop results screenshots. Temporary QA content and its server were removed. The reported hosted failure itself was not inspected; these results cover reproduced local interface defects and real local API recovery. No hosted infrastructure changes, deployment or remote push occurred.

## Reported quiz bug — prominent retry beside results

Moved the existing primary Retry Quiz button from below all incorrect answers into the score panel, directly beneath the pass threshold. Results now focus and scroll to their heading when opened, including after submission, so a retained quiz scroll position cannot hide the result action. Retry remains available for both failed and passed attempts through the existing secured API. Added regression assertions for failed-result primary styling, heading focus, four-width placement, reload and navigation to a fresh unanswered attempt. The earlier unfinished-answer reset discussion remains pending; this change does not implement it.

Observed: `npm run check` and production `npm run build` passed after the final changes; static export verification excluded draft routes. Independent peer review and follow-up review found no blocker. Microsoft Playwright MCP rendered synthetic failed results with 15 incorrect answers against the production export at 375, 768, 1280 and 1440 pixels. The heading received focus, the retry button was within the 900-pixel viewport at every width and there was no horizontal overflow. Captured all four widths and inspected the mobile screenshot. These checks used an intercepted synthetic response, not live marking or retry integration.

`npm test` could not run: the fixture wrapper failed with ECONNREFUSED at local PostgreSQL port 54322. Both normal and elevated `npm run db:start` attempts failed to start local Supabase. Full regression and real API retry verification remain blocked by local service availability; no test pass is claimed. No owner content, hosted infrastructure, deployment or remote push was changed.

## Reported quiz bug — clear unfinished selections on refresh and return

Unfinished title quizzes now initialise every answer as unselected, ignoring both older server-saved selections and browser-memory drafts. Draft entries are removed on unmount. The question assignment/order and submitted results remain stored. Updated the learner notice and removed the promise of restoring unfinished selections. Background saves and current-page submission recovery remain in place; grading still receives the full current selection map. Updated the real-service reload/return regressions and added isolated browser coverage using synthetic intercepted responses.

Independent review caught an unintended reset on same-user Supabase SIGNED_IN events, which can occur when refocusing a tab. The shared portal resource now distinguishes repeated confirmation of the current identity from sign-out or a changed identity. Added a BroadcastChannel regression verifying same-user confirmation preserves selections and an identity change reloads them. Follow-up review found no blocker.

Final `npm run check` and production `npm run build` passed, including static export/draft exclusion. `npx playwright test tests/portal-quiz-reset.spec.ts` passed all four tests against the production export: radio/checkbox refresh and browser return, failed-save leave/return, submitted-result persistence, and same-user versus changed-user auth events. Initial focused tests exposed an ambiguous alert selector caused by Next's route announcer; scoped alerts to main. An initial strict TypeScript test-window cast failed and was corrected before the successful final gates.

Microsoft Playwright MCP separately verified radio/checkbox resets with deliberately preselected synthetic server responses at 375, 768, 1280 and 1440 pixels. Every width had zero initial and post-refresh selections and no horizontal overflow. Captured all four widths and inspected the mobile screenshot. These checks cover browser behaviour with synthetic responses; they do not establish live API marking or progress integration.

`npm test` remains blocked: its local fixture wrapper received ECONNREFUSED at PostgreSQL port 54322 after retry with local network access. An elevated `npm run db:start` also failed to start local Supabase. No full-suite or live API pass is claimed. No hosted changes, deployment, remote push or owner-content changes occurred. The earlier prominent retry fix is retained.

## Homepage course wording and published challenge discovery — 26 December 2026

Rephrased the homepage opening, changed the video-section heading/link to Find your starting point / Explore courses, and changed the closing heading/action to Start with one course / Find a course. Existing colours, typography, admin UI and static export architecture remain unchanged. Replaced static challenge previews with up to ten live published challenge names; the directory paginates the same collection in groups of twenty. Links open the owning title without creating assignments. The read-only RPC filters both course and title publication and explicitly projects names/navigation only, never solutions, instructions, questions or learner data.

Initial source checks and production builds passed. Initial `npm test` and `npm run test:db` could not connect to local PostgreSQL at 54322. Normal/elevated Supabase startup failed because Colima was stopped. A VM startup attempt reported its data disk already in use. Confirmed through Colima's own Lima instance list that it was stopped, and `lsof` found no open data/diff disks. Used the supported `limactl disk unlock colima` command with Colima's Lima directory, then started the existing VM successfully. No disk, volume or database was reset/deleted. Docker's existing containers resumed; local PostgreSQL answered a read-only query and Supabase containers reported healthy.

Applied the two pending repository migrations locally using explicit `supabase migration up --local`: the existing owner-administrator migration and the new public challenge discovery migration. The target was 127.0.0.1:54322; no hosted migration or deployment occurred. All 271 assertions across 17 database test files passed, including anonymous execution, both publication boundaries, deterministic first-ten ordering, pagination and omission of private fields. Database fixtures were transactional/temporary.

Independent source review caught lost keyboard focus when pagination unmounted its controls. Added a persistent named results region and focused it after user-triggered pagination/retry; regression assertions cover both. Review also prompted explicit RPC projection and unambiguous region selectors. Initial browser tests exposed an alert selector collision with Next's route announcer; scoped it to main. Final focused export tests passed all nine cases covering homepage links, first ten entries, pagination/focus, failure/retry/empty states, business navigation and existing quiz-reset regression. Homepage axe checks passed at 375, 768, 1280 and 1440 pixels. Microsoft Playwright MCP independently rendered ten synthetic entries at all four widths without horizontal overflow, captured screenshots and inspected the mobile result. These visual/feed checks used intercepted synthetic responses, not actual published owner content.

A broader browser run during the outage passed 24 cases with three intentional preview-only skips, but three page checks failed on connection-refused console errors and one focus assertion had the subsequently fixed duplicate-region selector. Those failures are not counted as passes. Full real-service regression and the separate publish/unpublish browser integration verification follow below. No MDX articles were edited.

After local recovery, `npm test` passed all 105 production browser cases with three intentional preview-only skips, including the previously blocked page checks and existing administrator/learner workflows. A separate real-service browser test passed with a disposable course: anonymous discovery returned its four published challenges without private fields, unpublishing its title removed them, republication restored them, and unpublishing its course removed them again. Each transition awaited a successful actual API response and checked its payload as well as the page. Temporary fixture cleanup completed. A follow-up source check caught a missing test helper during editing; it was corrected and the final `npm run check` passed. Independent follow-up review found no implementation blocker. Local editorial preview build passed and all three preview browser checks passed. Final production rebuild passed and export verification again excluded draft routes. A final read-only local check found the original one-course count, zero temporary portal courses and a working public discovery function returning four currently published challenges. No hosted infrastructure, remote push or deployment was changed. Further homepage/design work is paused at the owner’s request.

## Published challenges — only the first entry is clickable

Owner clarified that only the first entry should link to its lesson; all visible entries must come from published database content, with unpublished content omitted rather than replaced by Coming soon placeholders. Updated the shared homepage/directory renderer accordingly. Only offset zero / index zero is linked, so pagination does not enable another entry. Names, identifiers and ordering still come from the existing publication-filtered RPC; no database migration, owner-content change or admin change was needed.

Source check and production build passed, including static export/draft exclusion. Independent peer review found no blocker. Regression coverage asserts exactly one homepage/directory link, no links on subsequent directory pages, plain-text later entries, no Coming soon placeholders and automatic use of a different first returned database entry. The real publication test retains its API inclusion/exclusion checks and now expects only one link for a published fixture. Microsoft Playwright MCP independently inspected the actual local collection: four published entries, one link (Set up your Linux environment), zero Coming soon labels and no horizontal overflow at 375, 768, 1280 and 1440 pixels. Captured and inspected the mobile directory screenshot. `npm test` passed 107 production browser tests with three intentional editorial-preview skips, including actual local publication/unpublication and unchanged admin/learner journeys. The local editorial preview build and its three browser checks also passed. Final production rebuild passed, with draft routes excluded by export verification. No deployment, remote push, hosted change or database reset occurred.

## Owner-authorised production challenge-discovery migration

Owner explicitly requested the migration portion of production synchronisation. Verified the linked project ref and used the explicit production target `grmldgttzpaqoqtpdsaa` (BuildWithIkram edu). A dry run with Vault updates skipped listed exactly `202612260001_public_challenges.sql`, with no seeds or roles. Applied only that pending migration using the explicit target and `--skip-vault`; production confirmed success. No website deployment, remote Git push, content changes, database reset, Auth changes, seed import or role-file import occurred. The function grants defined in the reviewed migration were applied.

Read-only production metadata inspection confirmed the migration record and execution grants for both anon and authenticated. The management read-only role cannot itself execute this narrowly granted function; verified the intended access separately through the actual anonymous REST API. Retrieved only the public API key for the request, kept it in memory and printed no credentials. The endpoint returned HTTP 200 and four challenges; every returned field belonged to the explicit public allowlist, with no instructions, solutions, answer keys or progress. A final remote dry run reported upToDate=true and zero pending migrations. The migration already passed local database tests and independent review in the preceding work; no new application or migration SQL was changed here. Frontend deployment remains separate and outstanding.
