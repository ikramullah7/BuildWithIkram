# Learning platform architecture and implementation

## Delivery gates

Each phase completes development, meaningful tests, independent peer review, fixes and rechecks before the next phase. Record observed results in testing.md. Security checks blocked by the environment remain blockers, never inferred passes.

1. Architecture and local foundations.
2. Database, authentication and permissions.
3. Complete lesson, assessment, retry and saved progress.
4. Admin content, publishing and audited resets.
5. Learner dashboard, progression and teaching navigation.
6. Security, accessibility, regression and operational handover.

## Routing and trust

Keep Next.js `output: 'export'`. Existing public pages and repository MDX retain build-time routes. Application shells use `/learn/`, `/learn/course/?id=…`, `/learn/lesson/?id=…`, `/learn/quiz/?id=…`, `/dashboard/`, `/account/` and `/admin/`. Query parameters identify database records; they confer no permission. Published database material is fetched at runtime, so publishing requires no static rebuild. Authenticated content is excluded from the sitemap. No Next.js runtime APIs, middleware or server rendering are introduced.

The browser uses only a Supabase URL and public anonymous/publishable key. Supabase Auth handles identities and email. PostgreSQL RLS and narrowly granted, internally authorised functions enforce ownership, enrolment, prerequisites, publishing and marking. No browser-supplied role, score, pass or completion flag is trusted. Question keys and explanations live outside browser-readable tables. Constrained Markdown is rendered without HTML or MDX execution. Learner lesson players load automatically on page entry; playback remains learner-controlled.

## Data and assessment decisions

Stable UUID identifiers relate profiles, admin membership, courses, modules, lessons, prerequisite edges, enrolments, checklist definitions and confirmations, question banks, immutable question versions/options, quiz configurations, attempts with assigned snapshots, answers, completions and audit events.

Required-correct is an integer from one through the attempt question count. Incomplete submissions are rejected without changing the attempt; every assigned question needs exactly one assigned option. Selection occurs in PostgreSQL, uses published versions, meets topic minima without duplicates and favours questions seen less recently. Production randomness is not seeded. Question/option order is saved before returning an attempt. A learner has at most one in-progress attempt per lesson. Submission locks its row and is idempotent; repeated identical or conflicting requests return the stored result without editing it.

Attempts retain question, option, key and explanation snapshots plus the quiz threshold and lesson rule revision. Editing questions creates a new version. Existing attempts resume with their original snapshots unless an explicit admin progress reset cancels them. Unpublishing prevents new access but preserves historical results. Completed lessons remain revisit-able while their course is available. Rule changes apply to new completions; existing completions keep their recorded revision until explicitly reset.

Completion requires every required checklist confirmation plus a passed attempt when a quiz is configured. Watching video is never evidence of competence. Checklist confirmations are self-reported. Prerequisites form a directed acyclic graph, restricted to the same course. Resetting a lesson invalidates dependent completions transitively, cancels related open attempts, clears relevant confirmations and records the administrator, learner, reason and affected lessons; historical submitted attempts remain readable but cease satisfying completion.

Dashboard progress is completed currently published required lessons divided by currently published required lessons in the enrolled course; zero required lessons yields zero per cent. Optional lessons are excluded. Milestones are modules whose published required lessons are all complete. Historical completion does not promise employment or independent practical verification.

## Local services and boundaries

Use project-local Supabase CLI with Docker. Local SMTP capture handles verification and recovery; automated tests never deliver real email. Synthetic seeds are local demonstration material, including example.test identities, and must not be applied as production learning content. No account creation, production infrastructure mutation, deployment, remote push or paid activation is authorised.

External setup is owner-managed. Provider quotas, email delivery, domain configuration, privacy wording, retention and backup schedules require owner decisions. Target additional cost is zero; that is a budget constraint, not a guarantee of unlimited provider resources.

## References

- Supabase local development: https://supabase.com/docs/guides/local-development
- CLI configuration: https://supabase.com/docs/guides/local-development/cli/config
- Database functions: https://supabase.com/docs/guides/database/functions

## Implemented phase gates

All six phases use the development, tests, independent review and fixes cycle. See testing.md for actual command outcomes, including failed checks that led to corrections. The final implementation uses secured PostgreSQL RPCs rather than Edge Functions; this keeps marking and progression atomic without adding a separate runtime. Teaching content stays in PostgreSQL; public editorial articles remain repository MDX. Static route shells and query-parameter viewers are implemented without Next.js runtime APIs.

## Admin experience redesign

The admin redesign is delivered in four further gates: (1) course list and workspace navigation, (2) contextual curriculum and focused lesson editing, (3) searchable question banks and lesson quiz setup, and (4) learner detail, activity and final usability QA. Each gate completes development, meaningful tests, independent review and fixes before the next. Static query-parameter application routes and backend authorisation remain in place.

The four admin redesign phases are implemented: Courses opens a searchable list and per-course workspace; Curriculum owns module and lesson ordering; lessons use Content, Practice, Quiz and Publishing sections; Questions & quizzes owns searchable banks, individual version editors and quiz summaries; Learners owns account progress/history/reset detail; Activity owns audits and deletion requests. All routes remain query-parameter states inside the statically exported `/admin/` shell. The former single-page editor is removed. Every phase received independent review, with observed fixes and checks recorded in `docs/testing.md`.

## Administrator course/title simplification — current scope

The approved phase is administrator-only: (1) private structured authoring data and scoped demonstration cleanup, (2) course CRUD and ordered title management, (3) four-field paste/validation editor, and (4) Quiz/Practical Challenges/YouTube Video review tabs and final QA. Each phase completes development, tests, independent peer review and fixes before the next. Learner selection, scoring, completion and progress changes are explicitly deferred. The future 70% sampling rule is a requirement for a later phase, not an implemented feature here.

New title questions and solutions remain in the private schema. Normal startup has no demonstration courses. Regression fixtures are loaded temporarily around local test commands and removed afterwards, preserving unrelated owner data. Course removal is scoped to its content and associated learning rows; account identities and unrelated courses remain intact.

## Current title-based learner delivery

The eight learner-portal phases supersede the earlier administrator-only deferral above. See `learner-portal.md` for current rules and `testing.md` for observed gates. Title quizzes use persisted 60–80% sampling, strict scores above 80%, exact multi-answer marking and explicit per-question answer reveal. Persisted three-/four-challenge assignments, self-assessed completion, gated solutions and dashboard progress are implemented alongside legacy lesson functionality. Publishing remains an explicit administrator action.

## Clear Blue design rollout

The owner approved the whole public/learner Clear Blue design after reviewing the homepage. Delivery followed two gates: shared public theme/layout and then learner workspace refinement, each with development, tests, independent review and fixes before advancing. A synchronous route-aware wrapper preserves the original admin design while applying the same public/learner palette to every other route, including statically exported HTML.

Homepage features still read up to three published courses through the existing public catalogue query, and public challenges retain the published-only projection and first-entry-only linking. Learner changes are presentational: catalogue card grouping, lesson video/actions alongside progress, larger native quiz answer rows, course panels before dashboard totals, and focused account/practical layouts. No recommendation, access, score, completion, content-publishing or video-loading policy changed. No migration, runtime Next.js API, middleware, server rendering, external account or production infrastructure change is introduced.
