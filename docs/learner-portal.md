# Title-based learner portal

## Phase 1: architecture and rules

Reuse Supabase Auth, secured PostgreSQL RPCs, existing layout, automatic lesson player loading and static Next.js shells. Preserve legacy lesson routes and historical assessments; implement new title assessments separately because their multi-answer banks and reveal rules differ. No runtime Next.js API, middleware, deployment or production service changes.

New shells: /learn/title/?id=, /learn/assessment/?id= (persisted attempt), /learn/practice/?id= (persisted assignment; optional challenge= snapshot ID). Course route detects title-based courses and retains legacy lesson navigation where applicable. Existing courses catalogue and account flows are reused. Dashboard combines new title progress with existing legacy records.

Approved rules: random whole-number count between ceil(60% N) and floor(80% N), inclusive; where impossible use min(N,max(1,ceil(70% N))). Selection has no duplicates and retains saved question order as difficulty order. Retry avoids the immediately previous identical set when another valid set exists. At most one open attempt per learner/title, saved answers, immutable question/key/explanation snapshots, transactional exact-set multi-answer grading, strict score >80% using integer arithmetic. Incomplete answers cannot submit. Attempts are owned, idempotently submitted and unlimited over time with a short-window anti-abuse cap.

Submitted result data still excludes keys and explanations. Only an explicit reveal RPC for that learner's submitted incorrect question returns them. Correctness and selected answers may be shown after submission. A separate persisted practical assignment selects min(bank size,random 3 or 4) unique challenges; assignment and snapshots remain stable. Completion is self-assessed and unique per assigned challenge. Solution RPC requires recorded completion AND explicit reveal; no API response supplies solutions earlier.

Title completion = passed quiz + all assigned practical challenges complete. Practical percentage denominator is assigned challenges. Dashboard reports courses started, titles attempted, best score/date, quiz status and practical/title/course progress. Course progress counts currently available titles; no certification or further course-completion policy is introduced. Best-score ties retain the earliest best date. Content changes do not rewrite snapshots or erase progress; publishing/access checks apply to every operation. Deletion retains historical snapshot records without exposing current unpublished content.

Expected outcomes: preserve existing instruction text verbatim and add optional learner-visible expected outcomes. Never copy hidden solution text into instructions automatically. Administrators can correct missing instructions/outcomes through the existing title form using its paste structure/JSON; missing content receives honest states, not generated instructions. Course and title publication are independent and explicit. Published titles require valid learner content; draft titles can be prepared inside a published course. Both the course and title must be published for learner access. Existing draft owner courses are not automatically published.

## Delivery gates

1. Architecture/data review and independent review.
2. Private state, access/publishing and learner read APIs; database tests, source/build/browser regression, independent review/fixes.
3. Course/title navigation and video/progress entry; tests and review.
4. Persisted quiz selection/answers/resume; tests and review.
5. Trusted grading, individual answer reveal and retries; tests and review.
6. Persisted practical assignment, completion and gated solutions; tests and review.
7. Dashboard and aggregate progress; tests and review.
8. Content/failure/security/accessibility acceptance; full local gates, real rendered QA and handover.

Each gate closes before advancing. Observed results go in docs/testing.md. Synthetic test content is temporary and never replaces owner content. Existing admin design and functionality remain intact apart from necessary publishing/outcome authoring controls.

## Implemented access and operation

All eight phases are complete; observed checks and fixes are recorded in `testing.md`. Open `/admin/`, choose Courses and use **Publish course** beside Edit/Delete. Select the course and individually use **Publish title** beside each title’s Edit/Delete actions once its content is ready. A published title-based course appears under `/learn/`; visitors select a course and title to watch its video without signing in. Choosing a quiz or practical challenge prompts sign-in so progress can be saved, then returns to the same title. `/dashboard/` shows their saved progress. Existing owner drafts remain drafts.

Title pages load the YouTube player automatically, with learner-controlled playback, and provide entry to dedicated quiz/practical routes. Question banks, keys and challenge solutions remain private; learner routes receive only authorised projections. Challenge text without a separately supplied expected outcome receives an honest missing-outcome state. Authoring edits replace current banks while preserving existing learner assignment snapshots and history. Quiz retries compare question prompts across revisions, rather than relying on replaced source IDs.

Local migrations have been applied and tested. Production rollout remains a separate owner-approved operation; no deployment has been performed.

New titles default to draft. Publishing/unpublishing a course retains every title’s individual state. Unpublishing a title hides it from course navigation and current dashboard denominators and blocks quiz/practical reads and writes, while preserving recorded attempts and assignments for republication. Previously live titles retain visibility during the migration. Authoring create/edit fields use the same canonical JSON structure; existing numbered text imports remain supported.

The header Account button replaces the changing Sign in/Dashboard shortcut. Open it to see the active account and access Your dashboard, Account settings or Sign out; signed-out visitors receive a Sign in link. The account icon stays visible on mobile. Sign-out clears this browser’s session and other open tabs update; persisted learner progress remains stored. Pending writes and unsaved quiz/admin changes use the shared cancellable sign-out guard.

Unfinished quiz selections reset when the learner refreshes or leaves and returns, including answers saved by earlier visits. Question assignments and their order remain stable; submitted results and completed progress remain stored. Selections still save in the background during the current visit, but are not restored into an unfinished quiz. Submit quiz is the primary form action and also works with Enter. It waits for an active save, then validates and submits the selected answers for trusted marking. An unanswered question receives focus and inline guidance. A retry-save action appears only after saving fails; submission can still send the retained selections directly. Save and submit requests have a 12-second client deadline; retrying submission safely retrieves any already-recorded result.

## Public challenge discovery

Migration `202612260001_public_challenges.sql` adds the anonymous/authenticated read-only `published_challenges(page_size, page_offset)` function. Both course and title must be published. Only challenge names, parent names/identifiers and the demonstration label are projected; instructions, solutions, questions, assignments and progress stay private. Homepage shows the first ten in course creation/ID, title position/ID and challenge position/ID order. The directory paginates the same collection in groups of twenty. Only the first entry in the complete published collection links to its parent title; later entries are plain text, including on later directory pages. No unpublished placeholders are shown, and no public read creates an assignment or completion. The existing admin UI and publishing flow are unchanged. Publishing/editing becomes visible on the next page load without rebuilding.

The new migration must be applied and verified in the target database before the discovery feed can work there. The owner subsequently authorised the hosted migration, which has been applied and verified on the linked production project. Frontend deployment remains separate and outstanding. The migration has been applied locally after recovering the stopped Docker VM; local database tests passed. See testing.md for observed verification.

## Public title videos

Migration `202612270001_public_title_video.sql` grants anonymous execution of the existing `portal_title(uuid)` projection. Both course and title must be published. Visitors receive identifiers, names, video ID, activity counts and null progress; no questions, answers, explanations, practical instructions/solutions, assignments or personal progress are exposed. Anonymous reads create no course-start or visit records. Authenticated reads retain existing visit tracking and current-user progress. Assessment RPC permissions and solution reveal rules remain unchanged.

The title page uses a public read, keeps the video available and asks for sign-in only after a visitor selects a quiz or practical challenge. The prompt explains that sign-in saves progress and preserves the title URL through the existing account return link. Auth changes reload the public view and discard stale personal responses. Prompts belong to the current loaded title and do not carry across title or auth reloads. This migration is applied locally; apply it to the target database before deploying the updated frontend. Hosted migration and deployment remain separate approval steps.
