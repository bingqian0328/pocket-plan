# pocketbee

A personal budgeting and savings website built with **Next.js 16, React 19, TypeScript and Supabase PostgreSQL**. Designed for desktop and mobile browsers (H5), with MYR amounts and Malaysian reporting dates.

## What's included

- Add, edit and delete everyday expenses.
- Add up to 50 expenses together through **Add expense → Multiple**. Set a default date for new rows, enter individual descriptions/amounts/categories/dates, review the running MYR total, then save the batch and see confirmation. Mobile uses compact cards; desktop uses rows. Drafts stay in memory while the dialog is open and closing asks before discarding. They are not a persistent draft backup.
- Daily, Monday–Sunday weekly, monthly and yearly spending summaries, charts and period navigation.
- The seven requested categories: monthly subscriptions, necessities, food and beverages, petrol, gifts/treats, travels, and personal spendings (wants).
- Add categories, edit category budgets, and set an overall monthly budget.
- Search and filter transactions; export a selected period or all expenses to CSV.
- Savings goals with targets, deadlines, contributions and progress indicators.
- Portfolio balances in MYR or USD, automatically valued in MYR using public USD/MYR reference rates.
- Savings goals can track a manual amount, total net worth, or selected portfolio assets.
- Pocket Bee identity, desktop sidebar, mobile drawer and home-screen manifest. The mobile bottom bar uses five icon-only actions: Overview, Transactions, Add expense, Savings and More. Budgets, Portfolio and Settings open from the More bottom sheet; the floating add button is replaced by the centered add action.
- Net worth starts masked as `****`, with an eye toggle. Spending bars show amounts on hover, tap or keyboard focus.
- Labelled demo workspace, device-only workspace, and optional authenticated cloud workspace.
- JSON backup export and reviewed one-time import into an empty cloud workspace, accessible dialogs, keyboard controls and reduced-motion support.
- Per-commit Markdown change records and a helper that appends the log before committing.

## Database recommendation

**Supabase (PostgreSQL)** is recommended: structured records, email sign-in, backups available through the provider, and row-level security to keep each user's records private. The browser only receives a public publishable key. The SQL migration implements ownership policies and database validation; a Supabase secret is used only by the server-side Telegram login endpoint and must never reach the browser.

Cloud setup is **not provisioned automatically**. Until you configure your own project, the website runs in labelled demo or device-only mode. Device-only data stays in this browser's localStorage; clearing browser data removes it. Local records are not automatically migrated when signing in. Export a backup before switching devices.

## Run locally

Use a regular **Node.js 22.18+** installation (Node 24 also works), npm and Git.

```sh
npm install
npm run dev
```

Open http://localhost:3000. To test on a phone, use your computer's LAN address on the same Wi-Fi; the dev script listens on all local interfaces.

```sh
npm run typecheck
npm test
npm run build
```

The app uses Next.js App Router with a server-side Telegram login endpoint. `npm run build` produces `.next/`; use `npm start` for a production preview at http://localhost:3000. Deploy using Vercel’s Next.js preset. Static-only hosting cannot run Telegram authentication. See [TELEGRAM_DEPLOYMENT.md](TELEGRAM_DEPLOYMENT.md) for environment variables, bot configuration and the reviewed import flow.

## Connect Supabase

1. Create a project at https://supabase.com/dashboard. Choose a suitable region, such as Singapore.
2. Open **SQL Editor**, paste `supabase/migrations/001_initial.sql`, and run it once in a new project. This creates categories, expenses, goals, assets and settings, enables RLS, and initializes new users with the seven categories. Then run `002_asset_currencies_and_goal_links.sql` once to add asset currencies and portfolio-linked goals. Existing projects need only migrations they have not already applied. Run `003_reviewed_import.sql` once to enable the transactional one-time backup import.
3. In **Authentication → Providers → Email**, enable email sign-in. Configure a production SMTP provider when you need delivery beyond Supabase's default test email restrictions.
4. In **Authentication → URL Configuration**, set your deployed app's exact origin as Site URL and an allowed redirect URL. For development, also add `http://localhost:3000`. Magic links must open in the browser/device where you want to use the app.
5. Copy the **Project URL** and **public publishable key** from the project API settings. A legacy `anon` key is also supported. Never copy a `service_role` or secret key.
6. Set the public project URL and publishable key in `.env.local` as shown below. Open pocketbee → **Settings → Private cloud sync**. Signed-out visitors see **Admin sign-in**, which requests a link only for `bqlim2004@gmail.com`. A signed-in, confirmed account with that email sees a **Recipient email** field and can use **Send secure sign-in link** for another person or themselves; other signed-in accounts do not see email controls. Telegram accounts continue to sign in through the Mini App.

Alternatively, provide these public values at build time:

```sh
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
npm run build
```

Public connection settings are configured through the deployment environment; the consumer UI no longer asks for project URLs or keys. Existing device caches and legacy configuration remain readable. Cloud refresh explicitly reloads saved records; this version does not subscribe to live changes from other devices. It paginates records in 1,000-row batches so historical totals do not silently truncate.

## Admin-only email sign-in

`POST /api/auth/admin` accepts an empty JSON object for sign-in to `bqlim2004@gmail.com`. Only a signed-in, confirmed administrator may instead submit `{ "email": "person@example.com" }` to send another person a sign-in/sign-up link. The server verifies the bearer token with Supabase before accepting a recipient; anonymous recipient requests receive 401 and other signed-in users receive 403. Recipient emails are validated and normalized. Supabase project, identity and redirect overrides are rejected. Sending a link does not sign the administrator out or switch their session. Existing users sign in through the email link; new recipients can register their own account with its own private records. No admin records are shared or copied.

The route uses the public project configuration, never a Supabase secret. The Origin must match the actual Host header; external origins require HTTPS, while loopback HTTP is allowed for local review. Links redirect to that validated origin, which must be included in the Supabase allowed redirect URLs (for local review, add the exact localhost origin and port printed by the preview server). Use the deployed app when sending links to people on other devices; a localhost callback opens on the recipient's own computer. Successful sends have a 60-second cooldown per warm server process, separately for anonymous admin sign-in and authenticated sending, and the UI shows a countdown; Supabase's own email limits also apply. The process cooldown is not a distributed rate limiter. Supabase's default email provider restricts delivery to project team members; configure custom SMTP to send to other recipients. A recipient-authorization error explains this to the signed-in administrator without exposing provider details to anonymous visitors.

These changes restrict pocketbee's controls and its email endpoint. They do not modify the hosted Supabase provider's global signup policy or its direct Auth API. This local change does not modify Supabase configuration, deploy, rename the Telegram bot, migrate accounts or change deterministic Telegram IDs. Automated tests mock email delivery; sending a real email is not part of those checks. Existing local storage keys and backup formats are retained to preserve records under the new branding.

## Financial and reporting rules

Multiple-expense saving validates the complete batch and sends one bulk upsert to the existing `expenses` table. PostgREST handles the request transactionally under the existing owner RLS and constraints; no migration or privileged database key is needed. IDs stay stable for retries. After a save is attempted, editing is locked until success: retry confirms the same batch, or check transactions if the response may have been lost. Device/demo batches are written to their separate browser cache before success; a storage failure retains the draft. Switching workspaces closes entry dialogs so drafts cannot carry into another account. Automated cloud-write tests use a mocked transport, not production records.

- Store money in integer **minor units**: sen for MYR and cents for USD. Existing assets without a currency are MYR. Inputs accept at most two decimal places; convert each USD asset with decimal integer arithmetic and round half-up once to MYR sen.
- Reporting date: `Asia/Kuala_Lumpur`. Weeks start Monday. An expense has a calendar date, not a time-of-day reporting bucket.
- Daily chart shows category totals; weekly/monthly charts show days; yearly chart shows months.
- Comparisons use the full previous period against the current period recorded so far. They are not elapsed-period-normalized forecasts.
- Overview's four summary cards and monthly budget always refer to the current date. Chart and transaction filters use the selected historical period.
- Category budgets and the overall monthly budget are independent. Their totals are displayed explicitly.
- Net worth is the sum of assets valued in MYR. Original USD balances remain in USD. Expense entry does not debit an account. No bank connection or live securities/crypto quotes are included.
- Manual goals track entered amounts and contributions. Linked goals derive their MYR progress from total net worth or selected assets on each render, including after FX refresh; linked goals use Manage link instead of Add savings. Unlinking prefills the current value as a manual snapshot. Goals are never added to net worth. Overlapping links are labelled as tracked progress, not separate balances. Removed assets leave a visible unresolved link until edited.
- Monthly subscriptions is a category. This version does not schedule or charge recurring transactions automatically.
- JSON backups can be reviewed and imported once into an empty signed-in cloud workspace. Initial categories, budgets and monthly settings are replaced; original backup and device records remain unchanged. Existing nonempty accounts cannot be overwritten. Telegram and email accounts are separate and are never silently merged.

## Public USD/MYR reference rates

The browser calls the same-origin `/api/exchange-rate` endpoint. The backend fetches `https://api.frankfurter.dev/v2/rate/USD/MYR?date=YYYY-MM-DD` from [Frankfurter](https://frankfurter.dev/), using today’s date in Asia/Kuala_Lumpur. Only the currency pair and as-of date are sent upstream, never browser headers, Telegram launch data, balances, account data or credentials. No API key is needed.

The app checks on load, every 60 seconds while visible, on focus/return online, and on manual refresh. The public backend response can be cached at the CDN for 60 seconds; errors are not cached. An 8-second upstream timeout fits within the browser’s 15-second request window. Frankfurter publishes reference rates once or a few times daily; these are valuation estimates, not executable or tick-by-tick trading quotes, and exclude exchange fees. The source date and last check time are displayed.

The as-of date prevents a future-dated latest quote from making all conversions unavailable. Responses still undergo currency, date and numeric validation; dates are checked against the Malaysian calendar day, including the eight hours before UTC midnight. A validated last available rate is cached locally and labelled when a refresh fails. With no usable rate, USD-dependent totals and goal progress show unavailable; MYR-only assets and manual goals still work. No hardcoded or 1:1 fallback is used.

Run `supabase/tests/currency_and_links.sql` for rollback-only ownership and constraint checks after migration 002.

## GitHub

Intended private repository: `bingqian0328/pocket-plan`.

If a GitHub repository has not yet been created, install GitHub CLI from https://cli.github.com/, authenticate, then run:

```sh
gh auth login
sh scripts/connect-github.sh
```

The helper creates a private repo and pushes the current source. It can also push to an existing empty repo, and will stop rather than overwrite a different origin. A local Git remote URL alone does not create a GitHub repo.

## Keep a record for every commit

Stage the files, then use:

```sh
git add app components lib
npm run commit -- "feat: add a feature" "What changed and why" "Validation: checks run and results"
```

This appends a dated entry to `COMMIT_LOG.md`, stages it, and creates one commit. Each entry lives in the commit it describes. Match it to the commit hash with:

```sh
git log --format='%h %ad %s' --date=short -- COMMIT_LOG.md
```

`AGENTS.md` instructs future coding agents to keep this log current. No self-referencing commit hash is stored inside a commit.

For clones, enable the included pre-commit log check once with `git config core.hooksPath .githooks`.

## Structure

```text
app/                         Next.js entry point, layout and responsive CSS
components/dashboard.tsx     Dashboard, pages, forms and navigation
lib/model.ts                 Money, dates, periods, chart aggregation and demo data
lib/store.ts                 Device persistence and Supabase auth/CRUD
supabase/migrations/         PostgreSQL schema, constraints and owner-based policies
supabase/tests/              Transactional database isolation checks
tests/                       Financial and reporting regression tests
scripts/                     Logged commits and GitHub connection helper
COMMIT_LOG.md                Changes and verification per commit
```

## Verification limits

The unit tests cover money precision, input rejection, reporting boundaries, leap years, chart reconciliation, demo data isolation and CSV escaping. TypeScript validates application code. Database isolation checks are provided for execution in a configured Supabase project. Cloud sign-in and real database behavior require that project; do not assume they have been exercised without one.

See `DELIVERY.md` for the actual verification results and remaining GitHub, hosting and cloud setup steps.
