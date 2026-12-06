# Vercel and Telegram

## Current deployment — 2026-12-05

- Production website: https://pocket-plan-pi.vercel.app
- Vercel project: https://vercel.com/bingqian0328s-projects/pocket-plan
- Personal Hobby project imports the existing `bingqian0328/pocket-plan` repository and its `main` branch. The owner chose public visibility; keep it public. No organisation copy, paid upgrade or trial was used.
- The three public configuration values and the approved server-only Supabase secret are configured for Production. The authentication-enabled redeployment reached Ready.
- Supabase Site URL and its exact allowed production redirect are `https://pocket-plan-pi.vercel.app`; both existing local development redirects remain.
- BotFather confirmed the Open app menu and main Mini App URL were saved to this production address.
- Vercel's optional model-training data sharing is opted out.
- With owner confirmation of Telegram’s launch disclosure, the Mini App opened successfully in Telegram Web. Settings confirmed Telegram sign-in, authenticated cloud refresh succeeded, and the native Back button returned to Overview. No owner backup has been imported. iOS/Android client checks remain pending.

Pocket Plan now needs a Next.js server for `/api/auth/telegram`; a static export cannot provide Telegram authentication. `npm run build` creates `.next/`; use `npm start` for production or deploy with Vercel's Next.js preset. The older `scripts/serve.mjs` serves previous static exports only.

## Vercel

Import the personal repository `bingqian0328/pocket-plan` (public by owner choice), choose Hobby for personal noncommercial use, use the repository root and the default Next.js preset. Use Node.js 22 or newer. Do not override the output directory to `out`.

Configure these environment variables for Production (and only trusted previews if needed):

| Name | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public browser key; data still protected by RLS |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret or legacy service-role key; never expose in client code, logs or Git |
| `TELEGRAM_BOT_ID` | Public numeric ID: `9284626593` |

The Next.js website does not require the bot token. The daily reminder uses a separate, encrypted copy in Supabase Vault as described below. Never put a secret in a `NEXT_PUBLIC_` variable. Redeploy after changing environment variables. Keep the production URL reachable by Telegram without a Vercel login interstitial. Authenticated records remain private through Supabase owner policies.

Set Supabase Authentication → URL Configuration Site URL and allowed redirect to the exact deployed HTTPS origin. Keep the local development redirects if still used. Apply migrations 001, 002 and 003 in sequence; migration 003 adds the one-time import function. Never rerun a non-idempotent migration that has already succeeded.

## BotFather

Created bot: https://t.me/pocketplan_bq_bot (current display name PocketBee, originally Pocket Plan).

After verifying the production URL, configure this bot's Main Mini App and menu button to that exact HTTPS URL. Main Mini App is under `/mybots` → Pocket Plan → Bot Settings → Configure Mini App. `/setmenubutton` can configure an Open app menu button. Use the main Mini App link `https://t.me/pocketplan_bq_bot?startapp` after enabling it.

No webhook or polling worker is needed for launching the Mini App. Ordinary chat text commands are not processed by this implementation.

## Daily spending reminder — enabled 2026-12-06

The owner-only reminder runs in the existing Supabase production database, independently of Vercel and the owner's computer. The active job is `pocketbee-owner-daily-spending-reminder`, scheduled as `0 14 * * *` with Cron timezone GMT: **22:00 Asia/Kuala_Lumpur every day**. This does not subscribe other Mini App users.

The reminder says “🐝 Time for your daily money check-in. Add today’s spending to pocketbee.” Its **Update my spending** inline Web App button opens `https://pocket-plan-pi.vercel.app`. No balances, expenses or other financial records are included.

The owner approved storing the existing bot token and verified private recipient in Supabase Vault under `pocketbee_reminder_bot_token` and `pocketbee_reminder_chat_id`. Neither value belongs in Git, SQL query text, Vercel public variables or browser application code. The `pocketbee_private` schema and sender function deny access to anonymous and authenticated application roles. Keep the `vault`, `net`, `cron` and `pocketbee_private` schemas out of the public Data API: pg_net briefly queues a URL containing the bot token for its server-side request.

[supabase/operations/daily_spending_reminder.sql](supabase/operations/daily_spending_reminder.sql) records the installed function, schedule, test response check, pause and removal commands. It is an operator-run script, not an automatically applied migration. Run as `postgres` only after configuring both Vault secrets and verifying the scheduler timezone. Re-running under the same database owner updates the named job rather than creating a duplicate; a Vercel deployment does not reapply or enable this job.

Production verification: exactly one active job; next run displayed as 6 December 2026, 22:00 (+0800). One owner-approved test returned HTTP 200 with Telegram `ok: true` for the verified private chat, and the message and button were visible in Telegram Web. Anonymous and authenticated roles could not execute the sender or read Vault secrets. The first scheduled run has not occurred at the time of setup. Cron success confirms queueing only; inspect the pg_net response to verify Telegram acceptance. There is no automatic retry or catch-up after an unavailable database, revoked token or blocked bot; Telegram acceptance does not guarantee the user's device displays a notification.

## Authentication boundary

The Telegram SDK supplies raw launch data. The Next.js endpoint validates the production Ed25519 signature, the bot ID, a ten-minute freshness window, and a safe numeric Telegram user ID. It rejects duplicate keys, unsigned/tampered data, stale launches and other bots. No trust is placed in `initDataUnsafe` or a mutable username.

A stable UUID derived from bot ID and Telegram user ID maps the identity to a Supabase auth user. Only the server can provision it; immutable admin metadata must match before any session is issued. An internal `.invalid` email is an identifier, never a contact address. A generated magic-link token is exchanged on the server for a normal Supabase session; no email is sent. Only that user's access and refresh tokens return with `Cache-Control: no-store`. All application data continues to use the public client and owner RLS.

Telegram users get a distinct cloud account; existing email accounts are not silently merged. Device-only records are not uploaded automatically. Signed launch data is a short-lived credential and must not be logged or shared. Verification depends on modern Telegram clients providing the production signature. Close and reopen the Mini App after a launch expires. The normal refreshed Supabase session remains usable during an open app session.

## Reviewed device import

1. In the original browser at `http://127.0.0.1:3000`, download the full JSON backup in Settings.
2. Open the deployed Mini App from Telegram; wait for its private cloud workspace.
3. In Settings → Bring your records with you, choose the backup file and review the displayed counts and balances.
4. Choose Copy reviewed backup to cloud. This replaces initial category/budget/monthly settings and copies records only when the cloud account has no expenses, assets or goals. It does not modify the original backup or device records.

The transactional RPC uses `auth.uid()` only, remapped record IDs, owner constraints and a one-time receipt. Any invalid record rolls back the entire import. It cannot overwrite records in another account. Duplicate imports and nonempty accounts are rejected. Sample/demo backups are rejected by the UI. Run `supabase/tests/reviewed_import.sql` for rollback-only live checks.

## Launch checks

- Production HTTPS page loads outside Telegram; no Vercel authentication page.
- Open app launches inside Telegram and authenticates to the expected workspace.
- Relaunch keeps the same account; a second Telegram user sees a separate workspace.
- Verify expense write/reload, bottle goals, USD estimates, selected asset links, Back button and mobile safe-area spacing.
- Review and confirm a real backup before importing; never seed the deployed bundle with personal data.
- Check iOS, Android and desktop clients; tests and local browser QA do not substitute for those device checks.
