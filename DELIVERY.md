# Delivery and setup status

## Mini App USD/MYR rate fix — 2026-12-05

- Reproduced the unavailable-rate state in Telegram Web. The provider’s unbounded latest endpoint returned a future reference date, while the explicit current-date request returned a valid USD/MYR rate.
- Route public quotes through `/api/exchange-rate`, request the Malaysian as-of date, and keep strict validation and last-available-rate fallback. No account data or Telegram credentials are sent to the provider.
- Add regression coverage for the observed future-date failure, Malaysian midnight, malformed rates, provider errors/timeouts and the same-origin request boundary.
- Validation: all 35 tests, TypeScript and the production Next.js build pass. A real HTTP request to the built server returned a validated USD/MYR quote for the Malaysian date. Production Mini App verification follows deployment. Native balances and saved goal values are unchanged.

## Vercel production deployment — 2026-12-05

- Live website: https://pocket-plan-pi.vercel.app. The HTTPS dashboard loads without a Vercel login interstitial.
- Deployed the existing personal GitHub repository on Vercel Hobby; the owner chose public repository visibility; `main` is the production branch.
- Configured Production environment variables and, with owner approval, the server-only Supabase credential. The updated deployment reached Ready.
- Configured the exact Supabase production Site URL and allowed redirect, retaining the two local development redirects.
- Linked @pocketplan_bq_bot's Open app menu and main Mini App to the live production website; BotFather confirmed both settings.
- Opted out of Vercel's optional model-training data sharing.
- Verified in Telegram Web after owner-approved launch: private cloud workspace loaded, Settings confirmed Telegram account sign-in, authenticated cloud refresh succeeded, and Telegram’s native Back button returned to Overview.
- Pending: iOS/Android client checks and an owner-reviewed backup import. Existing owner device records remain unchanged.

## Telegram Mini App preparation — 2026-12-05

- Created Pocket Plan bot @pocketplan_bq_bot (ID 9284626593) and saved its introduction.
- Added server-verified Telegram login using the production Ed25519 public key, stable Supabase auth identities, native Back button and safe-area support. No bot token is required by the website.
- Added reviewed JSON backup import with atomic owner-scoped writes, preserved native currency, remapped links and one-time receipts. Applied migration 003 to the live Supabase project.
- Validation: 31 tests, TypeScript and production Next.js build pass. Rollback-only live database tests pass for atomic failure, USD preservation, linked goals, duplicate rejection, cross-user isolation and anonymous rejection. Normal-browser Settings/import guidance loads in the production preview.
- Pending: Vercel sign-in, project import/deployment and server-only Supabase credential configuration; bot HTTPS/Main Mini App/menu linkage; real Telegram session and device QA; review and confirmation before importing owner records. No live hosting URL yet.
- This version requires a Next.js server; older static-export delivery notes below describe earlier builds.

## USD assets and portfolio-linked goals — 2026-12-05

- Add MYR/USD asset currency selection with native balances preserved and converted MYR estimates.
- Use the public Frankfurter USD/MYR endpoint, refresh every minute while visible, and show source date, check time and cached/unavailable states. Reference rates are published once or a few times daily, not continuously traded quotes.
- Link goal progress to total net worth or selected assets, with automatic recalculation and explicit overlap/missing-asset handling.
- Apply the additive cloud migration and pass rollback-only live database ownership/constraint checks.
- Validation: all 25 automated tests, TypeScript and production build pass; browser checks cover public rate retrieval, USD add/edit, net-worth changes, selected-asset links and reload persistence on desktop/mobile.
- Browser record mutations used an isolated sample workspace; owner financial records were not edited for testing.

## Honeycomb UI update — 2026-12-05

- Implement the reviewed Figma direction across Overview, Transactions, Budgets, Savings goals, Portfolio and Settings.
- Use cream surfaces, yellow actions, warm brown typography and category-specific line icons.
- Render savings goals as glass bottles with dynamic liquid levels, including empty and completed goals.
- Keep existing integer-sen calculations and the Supabase persistence boundary; map legacy colours for display without rewriting saved records.
- Verify production build, TypeScript and all 19 tests. Browser checks cover desktop, 390px and 320px mobile layouts, filtering, expense add/edit and savings contribution/edit.
- Authenticated cloud writes were not repeated during this UI-only verification; browser mutation checks used isolated sample data.

## Implemented

- Next.js App Router website with responsive desktop/mobile layouts.
- Everyday expense entry, editing, deletion and quick repeats.
- Daily, weekly, monthly and yearly spending dashboards and historical period navigation.
- Seven requested default spending categories and custom categories.
- Overall monthly and individual category budgets.
- Savings goals, contribution tracking and manual asset/portfolio visualization.
- CSV and JSON exports, labelled sample data and device-only persistence.
- Supabase email-link sign-in, cloud CRUD implementation, PostgreSQL schema and owner-based RLS.
- Commit log helper, project guidance and a pre-commit log check.

## Verified in this workspace

- TypeScript: passed.
- Financial/reporting and cloud-pagination tests: 17 passed, 0 failed.
- Next.js optimized static production build: passed.
- Production output is available in `out/` (included in the runnable delivery archive, not tracked in Git).
- Supabase Free project created in Singapore; schema and per-user policies installed successfully.
- Live PostgreSQL isolation tests passed, with all synthetic test data rolled back.
- Local sign-in redirects configured and the first Pocket Plan sign-in email sent successfully. See `SUPABASE_SETUP.md`.

## Not yet completed or verified

- **GitHub:** source is tracked in the private repository https://github.com/bingqian0328/pocket-plan.
- **Hosting:** source synchronization was attempted using the private hosting service. It failed with `Could not resolve host: git.chatgpt-team.site`; there is no verified live deployment URL.
- **First app sign-in:** the owner needs to open the emailed sign-in link. Authenticated app loading and expense persistence will be verified afterward. Database user isolation has already passed live testing.
- **Browser QA:** browser control is restored, and the local dashboard and Settings screens are confirmed to load. Mobile layout testing remains pending.
- **Local HTTP preview:** the initial workspace listener was denied, but the user-started app is now reachable in Chrome at http://127.0.0.1:3000.

## Run the prebuilt delivery

With Node.js 22.18+ installed, extract the runnable archive, open its `pocket-plan` directory and run:

```sh
node scripts/serve.mjs
```

Then open http://localhost:3000. This uses the included build and needs no dependency installation. For source changes, follow `npm install` and the normal commands in the README.

## Continue development

The local repository contains real Git commits. Find their hashes with `git log --oneline`; each has a corresponding entry in `COMMIT_LOG.md`. The source archive omits `.git`, dependencies, secrets and build artifacts. The runnable archive includes the optimized `out/` files and static server but also omits dependencies and secrets.
