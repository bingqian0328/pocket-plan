# Connected Supabase project

- Organization: **Pocket Plan Personal** (Free).
- Project: **pocket-plan**.
- Region: **Southeast Asia / Singapore** (`ap-southeast-1`).
- Project reference: `ofokilcqlmgxhkihsmvt`.
- Dashboard: https://supabase.com/dashboard/project/ofokilcqlmgxhkihsmvt
- API URL: https://ofokilcqlmgxhkihsmvt.supabase.co

## Currency and goal-link update — 2026-12-05

- Applied `002_asset_currencies_and_goal_links.sql` to the connected project successfully. Existing assets retain MYR and existing goals retain manual progress.
- Added supported-currency and progress-source constraints, plus an invoker-rights trigger that rejects links to other owners’ assets. Existing per-user RLS policies remain active.
- Ran rollback-only database checks successfully for USD assets, legacy MYR defaults, valid links, cross-user link rejection, empty/duplicate links, unsupported currencies and asset visibility. No synthetic fixtures were retained.

## Completed

- Created the database and ran `supabase/migrations/001_initial.sql` successfully.
- Created categories, expenses, goals, assets and settings, with integer-sen amounts, database constraints and user-based row-level security.
- Ran `supabase/tests/isolation.sql` in the live project successfully. The checks covered own-user category access, blocked cross-user reads/inserts/updates/deletes, and allowed owner updates. All synthetic test users and assets were rolled back.
- Set the sign-in Site URL to `http://127.0.0.1:3000` and allowed both that URL and `http://localhost:3000` as redirects.
- Entered the project URL and public publishable key in the running app and sent a sign-in email to the Supabase account owner's address.
- Added the public project configuration to the ignored local `.env.local` for subsequent builds. No database password or secret/service-role key is stored in the code.

## Complete the first app sign-in

Open the latest Pocket Plan sign-in email in the same Chrome profile used for the local app. The link should return to http://127.0.0.1:3000. After signing in, the sidebar should say **Cloud connected** and your own workspace should start empty, with the seven default categories.

The emailed sign-in request succeeded; the first authenticated app session and an end-to-end expense save still need to be verified. Demo and device-only records remain separate and are not automatically uploaded.

## Using a future deployed URL

Add its exact HTTPS origin to Supabase Authentication → URL Configuration before signing in there. The local-only app address cannot be opened from another device. Cloud data will be available on another device after the app is hosted or served at an address that device can reach and you sign in to the same app account.

For a fresh clone, configure the public URL and publishable key in Settings or `.env.local`, then rebuild. Keep `.env.local` ignored. The user retained the database password during project creation.
