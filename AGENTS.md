# BuildWithIkram

Use Next.js App Router, strict TypeScript, Tailwind and repository MDX. Preserve `output: 'export'` and build-time routes. The learning platform is authorised to use Supabase PostgreSQL, Supabase Auth and secured database functions or Edge Functions. This exception does not permit runtime Next.js APIs, middleware or server rendering. Keep public articles in repository MDX; database-managed learning content uses static application viewer routes. Never expose privileged keys or SMTP credentials in client output.

Use British English. Do not invent achievements, contact details, URLs, clients or completed projects. Sample articles stay draft until owner approval. Production must exclude drafts from routes, indexes and sitemap. Preview is local only.

Read the focused skills in `.agents/skills/` for frontend design, content authoring and website QA. Run `npm run check`, `npm run build`, `npm test` for meaningful changes. Document observed results in docs/testing.md. Never deploy, modify global Codex settings, push remotes or buy services without approval.

Learning-platform work follows docs/learning-platform.md: complete development, tests, independent peer review and fixes for each phase before advancing. Use local services and synthetic seeds; do not create external accounts or modify production infrastructure.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
