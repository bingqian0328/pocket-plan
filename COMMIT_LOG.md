# Commit log

Each entry is included in the commit it describes. Match subjects with `git log --oneline -- COMMIT_LOG.md`.

## 2026-12-05 — feat: build personal budgeting and savings workspace

- Add mobile-friendly Next.js dashboard with daily, weekly, monthly and yearly spending, period navigation and category charts.
- Implement expense add/edit/delete, quick repeats, search, filtering and CSV exports with precise integer-sen arithmetic.
- Include all seven requested categories, category management, monthly budgets, savings targets and contributions, manual portfolio balances and JSON backup export.
- Add Supabase PostgreSQL migration, per-user RLS, email-link authentication and paginated cloud persistence; isolate demo, device and cloud data.
- Add setup documentation, GitHub connection helper, logged-commit helper, AGENTS.md and a pre-commit check requiring this log.
- Validation: TypeScript passes; all 13 financial/reporting tests pass; optimized Next.js static production build passes.
- Verification limits: browser/native connection unavailable, local preview listener denied by this environment, and live Supabase tests require a configured project. GitHub repo creation remains blocked by missing CLI/API capability.

## 2026-12-05 — docs: record verification and delivery status

- Document passing typecheck, all 13 reporting tests and the successful optimized Next.js build.
- Record remaining GitHub creation, hosting DNS, browser access and live Supabase setup limits without claiming those steps succeeded.
- Add instructions for the prebuilt runnable delivery and enabling the per-commit Markdown check on future clones.
- Validation: documentation-only update; application build and tests unchanged from the preceding verified source.

## 2026-12-05 — fix: load cloud settings with their actual primary key

- Use user_id when ordering settings, whose schema has no id column, so authenticated cloud loading can complete.
- Extract owner-filtered paginated reads and reject failed pages instead of displaying incomplete historical totals.
- Add regression coverage for settings loading, more than 1000 expenses, interrupted pagination and empty responses.
- Validation: TypeScript passes, all 17 tests pass, and optimized Next.js static production build passes. Supabase provisioning remains pending user sign-in.

## 2026-12-05 — docs: record provisioned Supabase project and connection setup

- Create Pocket Plan Personal Free organization and pocket-plan database in Singapore through the owner-authenticated Supabase dashboard.
- Run the schema and live rollback-only PostgreSQL isolation tests successfully; configure exact localhost and 127.0.0.1 email sign-in redirects.
- Configure the public project URL and publishable key in the running app and ignored local environment, and rebuild the production app with those defaults.
- Send the first owner email sign-in link. Authenticated app session and expense save verification remain pending the owner opening it.
- Validation: live schema execution succeeded; cross-user isolation tests completed without errors; production build and TypeScript checks pass. No database passwords or secret/service-role keys were committed.


## 2026-12-05 — Publish source to private GitHub repository

- Imported the current Pocket Plan source into `bingqian0328/pocket-plan`.
- Excluded local environment values, personal records, dependencies and generated output.
- Verification: scanned all four local commits for credential patterns; no matches found.
- No functional code changed. The GitHub import starts a separate history from the local repository.

## 2026-12-05 — feat: implement Honeycomb website design and savings bottles

- Match the reviewed Figma design across all six views with cream surfaces, honey actions, warm brown typography, category icons and mobile navigation.
- Add reusable glass savings bottles with dynamic liquid levels, accessible progress and empty/completed goal states.
- Preserve financial calculations and Supabase persistence; map legacy colours for display without rewriting saved records.
- Validation: TypeScript, all 19 tests and optimized production build pass. Browser checks cover desktop, 390px and 320px layouts, filtering, expense add/edit and savings contributions.
- Limitations: authenticated cloud writes were not repeated; UI mutation checks used isolated sample data. Figma connector access was unavailable, so the signed-in browser supplied the design reference.

## 2026-12-05 — docs: retain repository publication history

- Retain the existing GitHub publication entry alongside the Honeycomb implementation log.
- Verification: documentation-only change; the verified application build is unchanged.

## 2026-12-05 — feat: add USD assets and portfolio-linked savings goals

- Add native MYR/USD asset balances, public Frankfurter conversion, exact integer rounding, reference dates, refresh and cached/unavailable rate states.
- Link savings goals to total net worth or selected assets; recalculate progress when balances or rates change, preserve manual mode, and handle overlapping or removed links explicitly.
- Apply additive Supabase migration for currencies and goal sources with supported-value constraints, owner-checked links and unchanged per-user RLS.
- Validation: all 25 tests, TypeScript and optimized production build pass; live rollback-only database ownership/constraint checks pass; desktop/mobile browser checks confirm public FX retrieval, USD add/edit, linked-goal recalculation, reload persistence and snapshot-on-unlink.
- Use the public provider at the user's request; reference rates publish once or a few times daily, not tick-by-tick. Browser mutation checks used isolated sample data. Updated build verified on port 3000 and temporary port 3001 server stopped.

## 2026-12-05 — feat: prepare Telegram Mini App and reviewed cloud import

- Add production Telegram Ed25519 validation, stable Supabase identities and server-only session issuance; keep the bot token out of Vercel.
- Add native Telegram navigation and safe-area spacing, plus reviewed one-time backup import with atomic owner-scoped database writes.
- Created @pocketplan_bq_bot; applied migration 003 and passed live rollback-only import, ownership, duplicate and anonymous-access checks.
- Validation: 31 automated tests, TypeScript, production Next.js build and normal-browser Settings preview pass.
- Remaining: Vercel account sign-in, server credential setup, deployment, bot HTTPS linkage, real Telegram device testing and owner-reviewed data import.

## 2026-12-05 — docs: record Vercel production deployment and bot linkage

- Record the live Hobby deployment, production-only environment configuration, exact Supabase redirects and BotFather launch settings.
- Validation: production deployment reached Ready; HTTPS dashboard loads; secret is stored only in Vercel server configuration; BotFather confirmed menu and main Mini App URLs.
- Documentation-only change; existing 31 tests and production build passed in the implementation commit.
- Remaining: owner confirmation of Telegram first-launch disclosure, end-to-end session and device checks, and reviewed owner-data import.

## 2026-12-05 — docs: verify the live Telegram cloud workspace

- Record successful owner-approved Mini App launch, Telegram sign-in, authenticated cloud refresh and native Back navigation.
- Validation: verified the running production application in Telegram Web; this commit updates documentation only.
- Remaining: iOS/Android client checks and reviewed backup import; original owner device data is unchanged.

## 2026-12-05 — docs: preserve owner-selected public repository visibility

- Correct deployment notes to record the owner explicitly chose public visibility. No visibility change was submitted.
- Validation: latest automatic production deployment is Ready and current; Telegram login and cloud refresh were verified. Documentation-only change.

## 2026-12-06 — fix: fetch valid USD MYR references for the Mini App

- Fix future-dated provider latest responses by requesting the Malaysian as-of date through a same-origin server endpoint.
- Keep currency/date/rate validation, native balances, linked-goal derivation and last-available-rate fallback; forward no user headers or credentials upstream.
- Validation: 35 automated tests, TypeScript, production build and a real HTTP request to the built rate endpoint pass.
- Production Mini App verification follows the automatic Vercel deployment; iOS/Android-specific QA is not repeated in this commit.

## 2026-12-06 — feat: launch pocketbee branding and multiple expense entry

- Apply the reviewed pocketbee bee identity, hidden net-worth toggle, chart amount tooltips, simplified pages and icon-only mobile navigation with a More sheet.
- Restrict anonymous email requests to admin sign-in and let only the verified administrator send sign-in or sign-up links to chosen recipients; retain Telegram authentication and existing account identifiers.
- Add responsive multiple-expense entry for up to 50 rows with individual dates and categories, MYR totals, review, confirmation, draft protection, atomic batch writes and stable-ID retries; preserve one-click single entry.
- Validation: all 54 tests, TypeScript and the optimized production build pass; desktop and 390px/320px browser checks confirm validation, date persistence, review, sample batch save, reload persistence, single-entry behavior and no horizontal overflow.
- Limitations: live cloud mutations and email delivery were not exercised during this release; custom SMTP is required for recipients outside the Supabase project team. No database migration or production environment change is required. Production deployment verification follows the push.

## 2026-12-06 — feat: add daily Pocketbee Telegram spending reminder

- Record the production owner-only Supabase Cron job for daily 22:00 Asia/Kuala_Lumpur reminders, using Vault secrets and a private sender function.
- Add the Mini App action button and operator commands for test delivery, verification, pause and removal; document production configuration without credentials or recipient IDs.
- Validation: TypeScript, 54 tests and optimized webpack production build passed during reminder setup; final documentation-only edits passed git diff --check and a targeted secret scan.
- Production verification: one active 0 14 * * * GMT job; approved test returned Telegram HTTP 200 / ok true and appeared with its button in the owner private chat; ordinary application roles cannot execute the sender or read Vault.
- Limitations: scheduled delivery has not yet run at setup; queueing success is not delivery confirmation, and there is no automatic retry or catch-up after service or credential failures.
