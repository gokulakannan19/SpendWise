# SpendWise staging deployment

**Status: deployed; [staging verification](./staging-verification.md) is partial.** Use
synthetic financial records and test inboxes only. Never connect this site to
production, even temporarily. Stop if you cannot verify the target project.

## 1. Required configuration

Use a dedicated Cloudflare Pages project, a separate Supabase project and a
reviewed GitHub branch named `staging`. Keep production in separate projects.
Record the staging project reference, stable HTTPS origin and release commit.

| Pages setting | Value |
| --- | --- |
| Project name | `spendwise-staging` or another available name |
| Production branch **of this staging site** | `staging` |
| Preview branches | None |
| Framework preset | None (use the explicit settings below) |
| Root | Repository root |
| Build command | `npm run build` |
| Build output | `dist` |
| `NODE_VERSION` | `22.22.3` (Node 22, matching `.nvmrc`) |

## 2. Environment variables

Set these at **build time** in the dedicated staging site's **Production**
environment, not in a production application's settings or shared previews:

| Variable | Source in the new staging project |
| --- | --- |
| `VITE_SUPABASE_URL` | Connect: `https://<staging-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Settings > API Keys: publishable key beginning `sb_publishable_` |
| `VITE_FEEDBACK_FORM_URL` | Optional public [Microsoft Forms response link](../README.md#feedback-optional); leave blank to disable feedback |

Treat every `VITE_` value as public. Never supply private keys, service-role
credentials, database passwords or user tokens to Pages. Do not upload local
environment files. Keep `.env.local` ignored; only [.env.example](../.env.example)
is a template. Changing a value requires a new build. A successful build alone
does not validate the project or key: the client checks configuration on startup.

## 3. GitHub and Cloudflare Pages deployment

1. Complete sections 4-6 first using the planned Pages hostname. From a clean,
   reviewed checkout run `nvm use`, `npm ci`, `npm test`, `npm run build`.
   Check `git ls-files .env.local` returns nothing. Do not upload local `dist`.
2. Create `staging` on GitHub from the reviewed commit, protect it and require
   review for changes. In Cloudflare **Workers & Pages**, create a **Pages**
   project using Git integration. Grant access only to the SpendWise repository.
3. Enter sections 1-2 before the first deployment. **Save and Deploy publishes
   the site**; do this manually only after approval. In Settings > Build >
   [Branch control](https://developers.cloudflare.com/pages/configuration/branch-build-controls/),
   disable preview builds and automatic production branch deployments for
   manual releases. Set these before further pushes; Git builds default to automatic.
4. Verify the deployed commit, Node version, build output and actual HTTPS origin.
   Correct section 5 if the assigned hostname differs. Before entering test data,
   check the compiled client points only to the staging reference and intended
   publishable key. Verify Auth and REST request destinations in DevTools as
   you test. Do not copy request headers, session links or tokens into evidence.

The app uses `BrowserRouter` at `/`. [Pages' SPA fallback](https://developers.cloudflare.com/pages/configuration/serving-pages/)
serves `index.html` for unmatched paths because the build has no top-level
`404.html`. No redirect file is needed. Do not add a root 404 page, force
asset rewrites or apply long-lived cache rules to HTML or `/sw.js`.
Workbox's navigation fallback covers app routes after installation, not first visits.

## 4. Supabase staging setup

Create a **new empty** project in Supabase, e.g. `spendwise-staging`, with
PostgreSQL 15+, a suitable region and a unique database password held in a
password manager. Compare its project reference against production: they must
differ. Enable the Data API for `public` and note the API row limit. Keep RLS
enabled. Do not import production data, users or credentials.

## 5. Authentication URLs and email

In Authentication > URL Configuration, replace the example host below with
the stable staging origin. Do not allow wildcard preview hosts.

| Setting | Example |
| --- | --- |
| Site URL | `https://spendwise-staging.pages.dev` |
| Signup redirect | `https://spendwise-staging.pages.dev/login` |
| Recovery redirect | `https://spendwise-staging.pages.dev/reset-password` |

Enable Email/password, new signups and **Confirm email**. Keep
`{{ .ConfirmationURL }}` in both email templates. Use two controlled inboxes
eligible for Supabase's built-in mail service or configure staging SMTP in
Supabase only. Check sending limits. After migrations and deployment, create
users A and B through `/signup` in separate browser profiles, confirming
each in the corresponding profile. Do not use administrator-created sessions.

## 6. Database migrations and permissions

In the **empty staging project's** SQL Editor, verify its reference before
each step. Run each complete migration once, in order. Record the filename,
commit and result. Stop on error; do not replay scripts or reset the database.
Do not mix this manual method with CLI pushes.

1. [Base tables, constraints and ownership policies](../supabase/migrations/20261225000000_create_spendwise_tables.sql)
2. [Savings ledger, grants and balance trigger](../supabase/migrations/20261225010000_create_savings_contributions.sql)
3. [Manual recording RPC and schedule guard](../supabase/migrations/20261225020000_record_recurring_transaction.sql)
4. [Authenticated account deletion](../supabase/migrations/20261226000000_delete_my_account.sql)

Inspect Dashboard policies and grants against these migrations:

- RLS on categories, transactions, budgets, recurring transactions, savings
  goals and savings contributions. No anonymous CRUD. Existing and proposed
  rows must belong to the authenticated user.
- Goal balance is not client-writable. Contributions allow owner reads and
  inserts only. The balance trigger function is not client-callable.
- `record_recurring_transaction` is executable by `authenticated`, not anonymous
  users. Confirm the Data API exposes it.
- `delete_my_account` accepts only confirmation, not a target ID. Confirm
  anonymous execution is denied and all six owner foreign keys cascade on
  Auth deletion. Follow the [privacy checks](../README.md#privacy-and-account-controls)
  only with disposable accounts in an isolated project.

Administrator visibility or the local SQL suite is **not** evidence of hosted
authorization. Complete the following real-session checks.

## 7. Staging test checklist

Record commit, origin, staging reference, UTC time, browser, expected/actual
results and pass/fail/not-run. Use real Supabase Auth, PostgREST and RPCs.
No mocks, simulated roles or elevated clients. Use new uniquely labelled fixtures
for each run. Verify persisted results after reload, not just success messages.

### Authentication and finance

- [ ] Signed out, opening `/goals` leads to login. Confirm both email links
  return via `/login`. Sign in, refresh, reopen and stay signed in through
  token refresh. Log out and confirm protected routes stay inaccessible.
- [ ] Request recovery from `/forgot-password`. Follow the real email to
  `/reset-password`, change the password, sign out and sign in with the new
  one. A direct visit without recovery must not permit a password change.
- [ ] In each account create distinct categories, budgets, goals, contributions,
  transactions and schedules. Check only that account's records appear.
  Create INR 100 income and INR 12.50 expense in an empty month; expect 87.50
  net. Edit expense to 10, expect 90. Delete only that disposable expense
  through confirmation; expect 100. Check history, dashboard and analytics.
- [ ] For API-level ownership checks use two independent Supabase JS clients
  signed in normally as the test accounts, with the staging URL and public key.
  For each table, read each fixture by ID **without an app owner filter**:
  the owner sees one row, the other account none. Check owner-only updates
  and deletes on disposable rows: other-user requests must change zero rows
  (use returned rows and owner readback). A successful HTTP status alone is
  insufficient. Verify inserts with mismatched owners, another user's category
  or goal, and changes of ownership are rejected. Confirm both ledgers unchanged.
- [ ] Deposit 100 into a new goal. Submit two withdrawals of 75 from separate
  tabs concurrently. Only one succeeds; balance and signed ledger sum are 25.
  Concurrent deposits of 30 and 45 must leave 100. Overdraft, direct balance
  edits and individual contribution edits/deletes must not change either total.
- [ ] Cancel **Record Now**: no changes. Record an income and an expense;
  verify amount, category and scheduled date in history. For a monthly
  31 January 2028 schedule expect 29 February then 31 March. Set 31 March
  as end date; recording it must deactivate the schedule.
- [ ] Open the same occurrence in two tabs as A before confirming either.
  Confirm together and verify two overlapping RPCs in Network. If sequential,
  repeat with a fresh fixture; sequential requests only prove stale handling.
  Expect one success, one rejection, one transaction and one advancement.
  Verify B cannot record A's test occurrence through the RPC and that failed
  requests leave the schedule and history unchanged.

### HTTPS and PWA

- [ ] In a fresh profile before worker control, request `/transactions` and
  `/reset-password` directly. Expect HTML with HTTP 200 and correct route
  guards, not a host 404. Refresh each signed-in route. Confirm scripts,
  styles, `/sw.js` and `/manifest.webmanifest` return their actual file types.
- [ ] DevTools > Application: verify valid SpendWise manifest, `/` scope and
  start URL, standalone display, 192/512 PNGs and 512 maskable icon. Install
  over HTTPS in desktop Chrome/Edge and Android Chrome; launch standalone.
- [ ] Verify an active worker controls `/` after reload. Inspect Cache Storage:
  static assets only, no Supabase requests, tokens or financial records.
  Go offline with a draft: banner appears, saving is disabled. Reconnect:
  banner clears, active data refreshes, draft remains and nothing auto-saves.
  Separately reload `/transactions` offline: shell and offline notice load.
- [ ] With a draft open, manually publish a reviewed changed staging build
  on the same origin. Check for worker updates. **Update Available** must
  not force reload. Test **Dismiss**, then in another open tab accept
  **Reload** after saving. Verify the new version and no lost draft in the
  untouched tab. Check desktop/mobile and both themes.

## 8. Backup and restore rehearsal

1. Pause test writes. Record UTC time, migration versions, six table counts,
   per-user totals, goal ledger sums and schedule dates. Store evidence privately.
2. On eligible paid projects with physical backups, wait for a completed staging
   backup containing those fixtures. In Database > Backups choose
   [Restore to a New Project](https://supabase.com/docs/guides/platform/clone-project)
   and select that backup or an eligible recovery point. **Never restore in place.**
3. Without that feature, follow the [Supabase CLI backup and restore guide](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).
   On a trusted workstation with Docker, CLI and `psql`, export roles, schema
   and data from staging to encrypted storage outside Git. Create a new empty
   disposable project. Verify both project references independently. Import
   roles, schema and data using the guide's single-transaction, stop-on-error
   procedure. Do not preapply migrations or replay contribution triggers:
   restored balances already include the ledger.
4. Treat copies as sensitive, including Auth records. Reconfigure Auth URLs,
   email and keys for an isolated test origin using the **restore project's**
   settings. Compare counts and totals, verify sign-in, isolation, grants,
   triggers and RPCs on the copy. Record restore duration and recovery point.
   Retire the disposable copy and backups per retention policy after review.

## 9. Rollback

Pause deployments and writes. In the **staging** Pages project's Deployments,
select a known-good compatible production-branch deployment and **Rollback**.
Check its baked-in staging reference first. Verify deep links, login and worker
updates on existing installs. Revert the offending change through Git review
before the next build. A Pages rollback changes neither database nor Auth.
If schema compatibility or data integrity is uncertain, keep writes paused,
rehearse recovery on a separate copy and review a forward fix. Never reset
tables or overwrite live data to match an old client.

## 10. Production prerequisites

Hold production until the release owner signs off on the real two-account
checks, email and session lifecycle, API limits, concurrent writes, HTTPS/PWA
matrix, rollback and restore rehearsal. Resolve failures and record gaps.
Review production's own branch, build variables, email redirects, migrations,
backup retention and recovery plan separately. Never promote a staging bundle
or reuse its Supabase project.
