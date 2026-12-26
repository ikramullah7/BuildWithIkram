# Design system

## Direction

A practical learning platform with AI and automation services for UK businesses: warm paper, quiet blue, charcoal type, measured whitespace and original workflow diagrams. Lead learning pages with objectives, practical steps and clear progress. Keep services available through the separate Business journey. Avoid testimonial placeholders, unsupported success figures, neon effects and decorative stock photography.

Manrope variable is bundled locally: its open forms, clear lowercase shapes and range of weights suit both business copy and technical navigation. The opening headline leads into practical learning with one Explore learning action. A four-step learning cycle explains watching, practising, checking understanding and progressing. Illustrated video placeholders with an Explore courses link and up to ten published course challenges follow; business content lives on its own Business page, reached through navigation. Use consistent SVG icons: a chip motif for AI, connected steps for automation and a target for agreed outcomes. Lead the commercial journey towards the paid workflow review, scoped pilot and measured operational improvement. A single family gives a consistent voice with little font overhead. Code uses the browser’s monospace family. Font licence is in `src/assets/fonts/OFL.txt`.

The wordmark is BuildWithIkram without a trailing full stop. Its brand mark uses the owner-selected AI core with a white check mark, blue-to-indigo centre and blue connection pins, with matching geometry in the header, footer, favicon and social image. Keep it distinct from the supporting AI chip icon.

Write in Ikram’s first-person voice using specific tasks and examples. Keep learning primary and services discoverable, but avoid em dashes, repetitive slogans, vague quality adjectives and repeated caveats. Describe what will happen rather than inventing past achievements.

## Tokens and components

Primary tokens in `src/app/globals.css`: paper `#fafaf7`, ink `#202c3b`, blue `#2656bb`, muted `#606b78`, line `#dfe3e5`, pale blue `#edf2fa`, default radius 14px. Components use a bounded 1248px container with responsive gutters. Headings use fluid sizes with tighter tracking; body copy has generous line height. The hero, editorial section rows and illustrated workbench create variety without repeated generic card grids.

Reusable UI includes buttons, navigation, footer, eyebrow labels, page introductions, section headings, project cards, breadcrumbs, contact CTA, article layout, article filter cards, copy code and opt-in videos. Prefer these components and named colour tokens when extending the site.

## Responsive and accessibility rules

Breakpoints at 1100, 800 and 600px adapt the composition. Below 800px, navigation becomes a disclosure with an expanded-state button, Escape-to-close and focus return. The mobile menu participates in the normal keyboard sequence; it is not a modal. The skip link targets the main landmark. Visible focus, semantic headings, explicit media dimensions and reduced motion are built in. Concept labels remain visible on every relevant page. Verify 375, 768, 1280 and 1440px.

Rendered review and regression checks are described in [testing](testing.md).

Administration uses a compact sidebar at desktop widths and a wrapping navigation strip below 800px. Courses open to ordered title lists, with separate course and four-field title editors. Saved title review uses Quiz, Practical Challenges and YouTube Video navigation. Legacy curriculum and publication workspaces retain their existing explicit links. Module outlines use editorial rows with contextual add actions and accessible ordering controls; lesson and question forms edit one item at a time. Status badges, saved/unsaved feedback, readable focus states and explicit destructive-action context support authoring. The admin shell retains the public paper/ink/blue palette without the large public-page introduction.

Video previews remain clearly labelled illustrations until a real video is supplied. Challenge discovery reads published course/title challenge names through a narrow public RPC, never solutions or assignment data. The homepage shows up to ten; the directory paginates the same collection. Order is course creation date and ID, title position and ID, then challenge position and ID. Only the first published entry links to its owning lesson; later entries remain plain text across pagination. Unpublished content is omitted without Coming soon placeholders. Practice assignment rules remain unchanged. Loading, retry and empty states replace invented previews.

The signed-out admin entry is a compact, centred sign-in form with email, password, one primary sign-in action and inline password recovery. Normal first visits do not show permission errors or retry controls. Authenticated access failures and non-admin accounts have distinct recovery states.

The simplified admin sidebar shows Courses and secondary Activity navigation. Account settings and device-local Sign out sit inside a native Account disclosure, with keyboard activation, Escape dismissal and focus return. Legacy question-bank/learner workspaces retain their direct routes without sidebar entries.

The public header uses a stable Account button with a profile outline icon, separate from the main navigation. It remains visible outside the mobile menu. A non-modal disclosure shows signed-out Sign in or the signed-in identity, dashboard, account settings and device-local Sign out. Escape closes it and restores focus; outside pointer interaction closes it. Only one header disclosure opens at once. A restrained status dot accompanies signed-in accounts; text inside the disclosure supplies the full state.
