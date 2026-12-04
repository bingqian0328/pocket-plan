# Pocket Plan

A personal budgeting and savings website built with **Next.js 16, React 19, TypeScript and Supabase PostgreSQL**. Designed for desktop and mobile browsers (H5), with MYR amounts and Malaysian reporting dates.

## What's included

- Add, edit, delete and repeat everyday expenses.
- Daily, Monday–Sunday weekly, monthly and yearly spending summaries, charts and period navigation.
- The seven requested categories: monthly subscriptions, necessities, food and beverages, petrol, gifts/treats, travels, and personal spendings (wants).
- Add categories, edit category budgets, and set an overall monthly budget.
- Search and filter transactions; export a selected period or all expenses to CSV.
- Savings goals with targets, deadlines, contributions and progress indicators.
- Manual portfolio balances and asset allocation in MYR.
- Desktop sidebar, mobile drawer, floating quick-add button and home-screen manifest.
- Labelled demo workspace, device-only workspace, and optional authenticated cloud workspace.
- JSON backup export, accessible dialogs, keyboard controls and reduced-motion support.
- Per-commit Markdown change records and a helper that appends the log before committing.

## Database recommendation

**Supabase (PostgreSQL)** is recommended: structured records, email sign-in, backups available through the provider, and row-level security to keep each user's records private. The browser only receives a public publishable key. The SQL migration implements ownership policies and database validation; no service-role key belongs in this app.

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

The app is a real Next.js App Router project using `output: "export"`. `npm run build` produces `out/`, which can be served by any static host. Use `npm start` for a production preview at http://localhost:3000. The bundled static server also supports `PORT` and `HOST` environment variables.

## Connect Supabase

1. Create a project at https://supabase.com/dashboard. Choose a suitable region, such as Singapore.
2. Open **SQL Editor**, paste `supabase/migrations/001_initial.sql`, and run it once in a new project. This creates categories, expenses, goals, assets and settings, enables RLS, and initializes new users with the seven categories.
3. In **Authentication → Providers → Email**, enable email sign-in. Configure a production SMTP provider when you need delivery beyond Supabase's default test email restrictions.
4. In **Authentication → URL Configuration**, set your deployed app's exact origin as Site URL and an allowed redirect URL. For development, also add `http://localhost:3000`. Magic links must open in the browser/device where you want to use the app.
5. Copy the **Project URL** and **public publishable key** from the project API settings. A legacy `anon` key is also supported. Never copy a `service_role` or secret key.
6. Open Pocket Plan → **Settings → Private cloud sync**, enter those public values and your email, and click **Send secure sign-in link**. Open the link from your email. Your private cloud workspace starts empty with the default categories.

Alternatively, provide these public values at build time:

```sh
cp .env.example .env.local
# Fill NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
npm run build
```

The Settings configuration is useful on a static deployment and is retained on that browser. Cloud refresh explicitly reloads saved records; this version does not subscribe to live changes from other devices. It paginates records in 1,000-row batches so historical totals do not silently truncate.

## Financial and reporting rules

- Store money in integer **sen**, display it as MYR. Inputs accept at most two decimal places.
- Reporting date: `Asia/Kuala_Lumpur`. Weeks start Monday. An expense has a calendar date, not a time-of-day reporting bucket.
- Daily chart shows category totals; weekly/monthly charts show days; yearly chart shows months.
- Comparisons use the full previous period against the current period recorded so far. They are not elapsed-period-normalized forecasts.
- Overview's four summary cards and monthly budget always refer to the current date. Chart and transaction filters use the selected historical period.
- Category budgets and the overall monthly budget are independent. Their totals are displayed explicitly.
- Net worth is the sum of manually entered assets. Expense entry does not automatically debit an account. No bank connection or live market quotes are included.
- Goals track earmarked amounts; they are not added to portfolio net worth. Adding a contribution does not transfer real money.
- Monthly subscriptions is a category. This version does not schedule or charge recurring transactions automatically.
- JSON backup export is included; an import/restore interface is not included yet.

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
