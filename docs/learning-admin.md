# Learning administration

## Initial administrator

Registration never assigns administration. After verifying an account through Auth, the owner uses a privileged local SQL connection (or the owner-managed SQL console for a future hosted project) to insert its Auth UUID:

```sql
insert into learning_private.admins(user_id) values ('VERIFIED-AUTH-USER-UUID');
```

Check the UUID against the intended verified identity before running this statement. Never grant learners write access to this table and never put the privileged connection in the application. Revoke membership by deleting that row. Local seed admin@example.test is synthetic and its documented local password must never be used in production.

## Deletion requests

`public.deletion_requests` records the requesting Auth UUID and timestamp. Only the account owner and admins may read it. The request does not immediately delete data. An authorised operator verifies the request, exports only data the owner is entitled to receive if requested, then deletes the Auth identity using the privileged Auth administration interface. Foreign-key cascades delete the profile, enrolments, confirmations, attempts, answers, completions and request. Audit actor identifiers are set null. Agree retention and backup expiry with the owner before public registration; this is operational guidance, not a final legal policy.

## Content workflow

Open `/admin/`. If you are signed out, enter your administrator email and password on that page; the requested workspace opens automatically after permission checks. Forgot password opens recovery in the same form. A learner account cannot grant itself administrator access; Use another account returns to sign-in. Backend checks apply to every read and mutation even when calling functions directly.

The admin sidebar contains **Courses** and **Activity**. **Account** expands to Account settings and Sign out. Escape closes the account disclosure and restores focus. Sign out protects unsaved changes and returns directly to administrator sign-in; it clears this device’s local session even if server revocation fails. Legacy Questions & quizzes, Learners and the learner-dashboard shortcut are hidden from admin navigation. Existing legacy routes remain available without changing their permissions or stored data.

1. Open **Courses**. The initial list is empty; create a course with its title and description. Each row has Edit and Delete actions. Deletion requires confirmation and removes its associated course content.
2. Select a course to open its ordered **Titles** list. **Create New Title** is above the list. New titles append to the end; editing preserves their place. Each title has Edit and Delete actions.
3. The title editor has four fields: **Title**, **YouTube URL**, **Quiz Questions** and **Practical Challenges**. Creation and editing both use formatted JSON arrays, with matching inline examples. Numbered text imports remain accepted. Open the inline paste-format examples before preparing content. Save validates all fields before sending the structured content; PostgreSQL validates it again. Cancel protects unsaved changes. Failed saves retain your text.
4. Select a saved title to review **Quiz**, **Practical Challenges** or **YouTube Video**. Quiz shows every stored question, all options and its correct answer. Challenges show every title and full solution. Video shows its canonical YouTube link without loading a player.
5. Editing replaces the complete question/challenge collection atomically. If another session saved a newer revision, your stale save is refused and its text remains available to copy before reloading. Deleting a title removes its questions and challenges after confirmation.

Title-based learner delivery is now implemented; see `learner-portal.md` for the current assessment and progress rules. Courses remain drafts until an administrator explicitly selects **Publish course** inside the course workspace. Course and title publication are independent: use Publish course beside Edit/Delete in the course list, and Publish title beside Edit/Delete in its ordered title list. Learners see a title only when both it and its course are published. New titles start as drafts; publishing a course never publishes its draft titles. Each published title must have questions, challenges and learner-visible instructions. Unpublish controls retain progress/history. Unpublish a course before removing its final saved title. Existing owner drafts are never published automatically.

### JSON format for creation and editing

The editor shows the same JSON array format when creating or reopening content. Correct answer indices start at zero. For multiple correct answers, include `correct_indices`; `correct_index` must be its first entry. Explanations are optional.

```json
[
  {
    "prompt": "Which command displays the current directory?",
    "options": ["pwd", "ls"],
    "correct_index": 0,
    "explanation": "pwd displays the current working directory."
  }
]
```

Practical challenges use `title`, `instructions`, optional `expected_outcomes` and `solution`. Represent multiline text with `\n` within a JSON string. Saved content is formatted consistently; a failed save retains exactly what you typed. The text formats below remain accepted.

### Quiz paste format

Use consecutive lettered options (2–8), one or more correct answers and 1–200 questions:

```text
Question: Your question
A. First option
B. Second option
Correct answer: A

Question: Your next question
A. First option
B. Second option
Correct answer: B
```

Numbered question headings such as `1.` and `Answer: B` are also accepted. Blank/duplicate prompts or options, missing answers, repeated/conflicting answer keys and answers outside the options are rejected. For multiline questions/options, use a JSON array of `{ "prompt": "...", "options": ["...", "..."], "correct_index": 0 }` objects; indexes start at zero. The editor preserves content when converting structured data back to text, falling back to JSON when a plain-text representation would be ambiguous. The quiz input limit is two million characters.

### Practical challenge paste format

Supply 1–100 challenges, each with a title and solution:

```text
Challenge: Your challenge title
Solution:
Your full solution, commands and steps.

Challenge: Your next challenge
Solution:
Your next solution.
```

Solutions preserve multiple lines. Fenced code blocks may contain literal `Challenge:` lines and must be closed. Outside a code block, `Challenge:` at the beginning of a line starts a new item. To represent that text literally, use a JSON array of `{ "title": "...", "solution": "..." }` objects. Blank/duplicate titles and missing solutions are rejected. Challenge input is limited to five million characters. Scenario, difficulty, requirements and expected structures before Solution are now retained together as instructions. Learner completion controls are delivered separately in the learner portal. Optional expected outcomes can be supplied in the instruction preamble before Solution or as `expected_outcomes` in JSON. A heading inside a fenced code block is preserved as code, not interpreted as an outcome.

YouTube URLs must use HTTPS on youtube.com (including www/m) or youtu.be and identify an eleven-character video ID. Watch, Shorts and embed links are accepted and normalised. Content is rendered as escaped text; pasted HTML is not executed.

## Legacy curriculum tools

The existing modules, lessons, question banks and publication tools remain available through existing explicit workspace links for compatibility. They are separate from the new title authoring flow:

1. Create a course with an accurate title and description. Mark local examples as demonstration material.
2. Open the course Curriculum tab and add modules. Use Move up/Move down to arrange modules and lessons; each move saves the complete sibling order atomically.
3. Create lessons in a module. Supply objectives, constrained Markdown instructions and at least one required practical checklist item. Optional YouTube references must resolve to an eleven-character video ID. Use Save and continue through Content, Practice, Quiz and Publishing. Practice holds the checklist and optional Markdown verification, hints and troubleshooting.
4. Select required previous lessons. Cross-course relationships and cycles are rejected by PostgreSQL. Published lessons require published prerequisites.
5. Open the legacy question library at `/admin/?view=questions` and create a question bank for the same course. Search banks or filter by course, then open a bank and add questions. Saving a question or edit creates a new draft version. Supply a prompt, topic, explanation and two to eight answer options. Select exactly one correct answer using its adjacent radio button. Publish the version separately. Publishing a replacement retires the previous published version. Saving a draft does not affect existing published versions.
6. Return to the lesson Quiz tab to configure its bank, question count, integer required-correct threshold, topic minima and shuffle settings. The backend rejects insufficient pools and unsatisfiable topic requirements. A lesson without a quiz must be deliberately configured that way.
7. Preview the lesson and syllabus using the preview links while signed in as admin. This preview uses the authenticated application; it does not publish repository MDX drafts or create public editorial-preview routes.
8. Publish lessons, then the course. Unpublishing removes current access; submitted results remain available to their learner as historical feedback. Re-publication restores eligible current access. Administration can see drafts; anonymous users and learners cannot read draft lesson bodies.

Question text, options, answer key, explanation, pass threshold and ordering are copied into attempts. Existing attempts retain these snapshots across edits. New lesson completions record the rule revision used; completed records are retained until reset. Quiz changes do not rewrite past scores. New rules are evaluated on the next checklist/assessment action. Watching a video never creates completion.

## Progress and resets

Open the legacy learner workspace at `/admin/?view=learners`, search by account UUID or filter by course, then open an account. Progress shows course completions; Quiz history opens stored answers and feedback. The separate Reset progress tab shows the selected lesson and all dependent lessons before requiring a reason and confirmation. Activity shows the latest 100 audit events with search and action filters. Accounts are labelled by UUID; the operator can match a verified account through Auth administration without copying personal details into course records.

For a reset choose the account and starting lesson, give a reason and explicitly confirm the dependent progress reset. The backend computes the transitive dependent lessons, clears confirmations and completions, cancels open attempts and invalidates submitted results for future completion. It preserves submitted answers and feedback. Learners may start new attempts when prerequisites allow. The audit list records the actor, reason and affected lesson IDs. A reset racing submission is serialised by per-learner lesson locks.

Retiring a question version that would break a published quiz is rejected. Reduce the quiz size, publish a replacement question or unpublish the affected lesson first. When changing prerequisites, inspect downstream lessons; an unpublished prerequisite leaves dependants locked with a generic unavailable-prerequisite message.

Forms show saved/unsaved state and protect unsaved edits during sidebar, global navigation and browser Back. Save before switching sections, or explicitly discard. Controls lock while a save is pending; failed saves retain form values. Draft lesson and syllabus preview links open the authenticated viewer in another tab.

## Resetting activity

Open Activity and choose **Reset activity**, then confirm. This permanently removes the entire administrator activity history, including records beyond the latest 100 or hidden by filters. It applies to all administrators. Courses, titles, accounts, learner progress and learner deletion requests are preserved. Reset does not insert a replacement log entry; subsequent administrator changes start a new history. The button is disabled when the history is empty. Cancel or a failed request preserves the displayed history.

Administrator accounts do not show the learner deletion-request form, and the secured request function refuses administrator requests. Account settings links administrators directly back to administration. Learners retain their existing deletion-request flow. The Activity screen contains history only; learner deletion-request records remain stored for the existing operator procedure.

## Importing numbered question banks and detailed challenges

You can paste questions headed `Q1.`, `Q2.` and so on, with `- A.` options or `- [ ] A.` checkbox options. Keep a `Select all that apply.` line before the options when supplied. After the questions, include an `MCQ answers and explanations` section with numbered rows: question number, answer letters (comma-separated for multiple answers), and explanation. Tab-separated, space-separated and Markdown pipe tables are supported. The importer matches keys by question number, preserves explanations, and rejects missing, duplicate, unknown or out-of-range answers. Inline `Correct answer: A` remains supported; use `Correct answers: A, C` for multiple answers. Do not supply both inline and table answers for the same question.

Numbered `Challenge 1: ...` headings are supported. Content before `Solution` or `Solution:` is preserved as challenge instructions, including difficulty, scenario, requirements, expected structures, paragraphs and fenced code. Content after that heading remains the solution, including expected output. Saved content may reopen as structured JSON when needed to preserve explanations or otherwise ambiguous text. No learner quiz execution or scoring is added by this authoring change.
