# Deployment

The site uses Cloudflare Pages at https://buildwithikram.pages.dev. It is a static Next.js export; no Next.js runtime adapter or Worker is needed. Learning accounts require the separately configured Supabase backend described in [owner setup](learning-operations.md). No learning-platform deployment has been performed.

## Cloudflare Pages settings

| Field | Value |
| --- | --- |
| Framework preset | Next.js (Static HTML Export) |
| Build command | `npm run build` |
| Build output directory | `out` |
| Root directory | Repository root |
| Deploy command | None; Pages publishes the build output |
| `NODE_VERSION` | `24` |
| `NEXT_PUBLIC_SITE_URL` | `https://buildwithikram.pages.dev` until a custom domain is configured |
| `CONTENT_PREVIEW` | Absent or `false` |

The optional `NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY` replaces the public key already configured in `src/config/site.ts`. Public environment variables are embedded at build time, so changes require a rebuild.

Before publishing, run `npm ci` and the local `npm run check:full` workflow (which resets local development data). Review the diff and owner-approved content. Commit and push only with explicit authorisation; Cloudflare automatically rebuilds a connected production branch after a push.

## Registration and password recovery redirects

The application requests `${window.location.origin}/account/` for both registration confirmation and password recovery, so the production site requests `https://buildwithikram.co.uk/account/`. Supabase must allow that exact callback; changing the local `supabase/config.jsonc` does not update hosted Auth settings.

In the production Supabase project, open **Authentication → URL Configuration** and verify:

| Setting | Production value |
| --- | --- |
| Site URL | `https://buildwithikram.co.uk` |
| Redirect URLs | Include `https://buildwithikram.co.uk/account/` with its trailing slash |

Keep local callback addresses in the local Supabase configuration. Do not push the whole local configuration to production to repair these two settings: it contains local service and test settings.

Also inspect **Authentication → Email Templates** for confirmation and recovery. Their action links should use `{{ .ConfirmationURL }}`, which verifies the token before redirecting to the allowed callback. Remove any hard-coded localhost action links; a direct link to `{{ .SiteURL }}` alone does not verify the email token.

After an authorised settings change, request a fresh confirmation email using an owner-controlled account and check that verification returns to the HTTPS `/account/` page. Check password recovery separately. Do not reuse or publish token-bearing email URLs. Automated coverage checks production-origin request parameters with mocked Auth responses and verifies real local confirmation/recovery emails; it does not inspect or change hosted settings.

References: [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls), [Supabase email templates](https://supabase.com/docs/guides/auth/auth-email-templates).

## Contact delivery

The browser posts directly to Web3Forms. The recipient is determined by the key’s registration, expected to be ikramullah@gmx.co.uk. No mail password is required. The form has validation, a honeypot, duplicate-submit protection and a timeout. Errors preserve the message; uncertain requests are never retried automatically.

Automated tests mock delivery. With explicit permission, send one labelled enquiry from the published site, check the success message and confirm actual inbox receipt, including spam. API acceptance alone does not prove delivery. The owner reports local submission works; inbox receipt has not yet been explicitly confirmed. Review the privacy page and mailbox retention policy before launch.

## Verify after publishing

- Public routes return 200; unknown URLs and unpublished article slugs return 404.
- Canonicals and sitemap use the current public origin; production robots permits indexing.
- Mobile navigation, links and contact delivery work.
- Cloudflare applies `public/_headers`; assets and HTTPS load correctly.
- Run Lighthouse on the deployed site if performance measurements are needed.

For a custom domain, add it in Pages → Custom domains, follow the DNS instructions, update `NEXT_PUBLIC_SITE_URL`, rebuild and verify HTTPS and canonical URLs.

## Troubleshooting

**`npm ci` says the lockfile is out of sync:** regenerate it with `npm install` using the deployment npm version, review the changes and verify a clean install. Keep `package.json` and `package-lock.json` together. Do not delete the lockfile to bypass the error.

**Missing `@emnapi/core` or `@emnapi/runtime` under npm 10:** npm 11 may accept a lockfile that npm 10 rejects. Regenerate with the failing deployment npm version (`npx --yes --package=npm@10.9.9 npm install --package-lock-only --ignore-scripts`), review it and test a clean `npm ci` with that same npm version. The quality workflow includes an npm 10 compatibility check before its normal installation. Commit the repaired lockfile before retrying Cloudflare; retrying the same commit will retain the error.

**Wrangler looks for `.next/standalone`:** this is a server/Worker deployment path. Use Cloudflare Pages and the `out` directory; preserve `output: 'export'`.

References: [Cloudflare static Next.js deployment](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/), [Web3Forms integration](https://docs.web3forms.com/getting-started/examples/ajax-contact-form-using-javascript), [Web3Forms troubleshooting](https://docs.web3forms.com/getting-started/troubleshooting).
