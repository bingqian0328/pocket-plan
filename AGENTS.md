# Working on Pocket Plan

- Use Next.js App Router, TypeScript and the existing Supabase persistence boundary.
- Keep all monetary values in integer sen; convert only at inputs and display.
- Reporting dates use Asia/Kuala_Lumpur. Weeks start Monday.
- Preserve the seven default categories, plus user-created categories.
- Keep demo, device-only and signed-in cloud data separate. Never imply device data is backed up.
- Changes to a database table must include owner-based RLS and database constraints.
- Never commit secrets, service_role keys, real financial records or `.env` files.
- For every commit, update `COMMIT_LOG.md` in that same commit with the changes, verification and remaining limitations. Prefer `npm run commit -- "subject" "change" ...`.
- Run `npm run typecheck`, `npm test` and `npm run build` for functional changes. Report verification blocked by missing infrastructure honestly.
- Use the standard npm install path on a normal Node.js 22+ environment. Do not commit workspace-specific package cache paths.

