# SpendWise Phase 8.3.3 - Final staging sign-off

**HOLD PRIVATE BETA | 26 December 2026 | Phase 8.3.3**

## Executive summary

Do not invite 10-20 external users or deploy to production. The staging
frontend matches the candidate, but hosted isolation, financial integrity,
account lifecycle, privacy operations and recovery are not signed off.
No critical application defect was reproduced that warranted a code change.

**Current verification (approximately 18:04-18:07 UTC).** Frontend:
https://spendwise-staging.pages.dev; Supabase:
https://ghflmrgahqifeurodlhk.supabase.co. No controlled accounts, inboxes,
hosted console evidence, backup connection or disposable restore target were
available. No Phase 8.3.2 evidence was supplied. No mocks, privileged user
substitutes, financial writes, migrations, settings changes or deployments.

PASS and FAIL describe observed outcomes only. BLOCKED means a prerequisite
is missing; NOT TESTED means no current execution. The dated record below
is historical, not additional passes for this run.

## Current release and test results

**PASS - artifact identity.** Verified release SHA:
`bd4886989088dd704770540491d452ce6c1b61578d0b183ff55d9ae050298d8d`.
Local HEAD, origin/staging and the GitHub staging check results agree.
Rechecked [Pages success](https://github.com/gokulakannan19/SpendWise/runs/160493221135)
and rebuilt an export of HEAD with the staging URL and deployed publishable
key. All 27 files matched byte-for-byte on both the stable origin and
[df46e298](https://df46e298.spendwise-staging.pages.dev), including root HTML
and worker. Entry: `index-BiXfafJ2.js`. Existing dependencies, not a fresh install.
The worktree already had changes to `.gitignore` and `docs/staging-deployment.md`
and untracked staging verification and sign-off reports. None entered the build.
The separate working-tree build also passed but produced `index-DkGFMQhj.js`,
not the deployed entry. Only the clean export with explicit staging configuration
was used for the artifact comparison. Do not publish the local build.

**BLOCKED - branch, configuration and approval.** The Cloudflare check suite
reports `develop`, not the expected `staging`. Both local and remote-tracking
branches point at this SHA. GitHub returned no deployment ref or associated PR.
The check suite alone cannot identify the Pages branch or prove review.
In Workers & Pages > spendwise-staging > Deployments, open the active deployment;
compare its ID, branch, full SHA and build log with the above. Under Settings
confirm staging-site production branch `staging`, disabled preview/automatic
deployments, repository root, Node 22.22.3, `npm run build`, output `dist`,
and only the intended public app variables per the
[deployment guide](./staging-deployment.md#2-environment-variables).
Verify the project and key privately. Record redacted evidence and exact-SHA approval.

| Executed check | Result | Evidence |
| --- | --- | --- |
| Local checks | PASS | Node 22.22.3: `npm test` 20/20, none skipped. `npm run build` passed `tsc --noEmit` and Vite 6.4.6 with a size warning. |
| Limited credential checks | PASS | Only `.env.example` in Git environment-file history. No matching common secret-key, JWT, private-key, PostgreSQL credential or classic GitHub token additions found in reachable history. No service-role, populated Supabase secret or JWT markers in 27 matched files. Not proof all credentials are absent. |
| Real staging Auth settings | PASS | Chrome received HTTP 200: email enabled, signup enabled, auto-confirmation off. Not a login or delivery test. |
| Signed-out navigation | PASS | Integrated Chromium routed `/`, `/transactions`, `/budgets`, `/analytics`, `/goals` and `/settings` to login. Direct `/reset-password` showed an invalid link and zero inputs. This does not establish API isolation or actual expiry. |
| Supabase Preview | FAIL | Rechecked [failed check](https://github.com/gokulakannan19/SpendWise/runs/160488388893), `42P07`. This is a preview failure, not a fresh migration run or a finding about staging schema state. |

### Authentication, database and financial gates

- **BLOCKED - real user lifecycle.** [Phase 8.3.1](./staging-verification.md#phase-831---real-staging-authentication)
  recorded signup submission but **FAIL** for observed confirmation delivery.
  Recovery, login, persistence and logout included tester reports. Retest signup,
  confirmation, login, reload/restart, actual renewal, expiry, logout, recovery,
  expired links and old-password rejection. Verify the exact staging Site URL
  and only its `/login` and `/reset-password` callbacks in Supabase Authentication
  > URL Configuration. Client destinations are not an allowlist. No application
  console logging found in source; signed-in and provider logs remain unverified.
- **BLOCKED - hosted database.** Verify `20261225000000`, `20261225010000`,
  `20261225020000` against hosted history and execution records. Manual SQL
  application must not be inferred from filenames. Reconcile preview separately.
  Source expectations below are **not** deployed results. Verify effective grants,
  no public/anonymous CRUD, and behavior with two independent normal staging
  sign-ins using only synthetic fixtures. Local SQL suite NOT TESTED this run:
  no usable PostgreSQL or Docker runtime.

| Migration expectations | Required hosted evidence |
| --- | --- |
| `categories`, `transactions`, `budgets`, `recurring_transactions`, `savings_goals` | RLS; owner-only SELECT/DELETE, INSERT ownership check, UPDATE checks old and new ownership. Verify category owner/type foreign keys and restricted goal balance writes. |
| `savings_contributions` | RLS; owner SELECT/INSERT only, no client UPDATE/DELETE, composite goal/owner FK; balance trigger function not client-executable. |
| Recurring RPC | Authenticated execution only for app clients, invoker permissions and owner isolation. |

**BLOCKED - all hosted financial tests, not executed.** Follow the
[synthetic test checklist](./staging-deployment.md#7-staging-test-checklist).
Record persisted outcomes after reload, not just success notices:

1. INR 100 income less 12.50 expense = 87.50; edit expense to 10 = 90;
   delete only that test expense = 100. Reconcile dashboard, budget usage,
   analytics and CSV at each step.
2. Deposit 100; overlap two withdrawals of 75. Require one success, no
   negative balance and both persisted balance and signed ledger equal to 25.
3. Verify Record Now once, then overlap attempts on a fresh occurrence.
   Require one transaction and one date advance. Failed and other-owner
   recordings must leave history and schedule unchanged.

### PWA and browser matrix

| Platform | Result | Scope |
| --- | --- | --- |
| Integrated Chromium (Electron) | PASS | Manifest `/` scope and start, standalone; decoded 192 and 512 PNGs plus 512 maskable. All 25 cached URLs were same-origin static paths. |
| Desktop Chrome 149, Linux headless | PASS | Regular disposable profile: zero installability errors, installed and launched standalone with explicit window preference, then uninstalled. Incognito was ineligible for install. Worker controlled reload; offline login disabled, offline `/transactions` served by worker (200) with reconnect message, online login re-enabled and notice cleared. No page exceptions or external cache entries observed. |
| Desktop Edge / physical Android Chrome | NOT TESTED | Unavailable. No device emulation counted. |
| Signed-in offline and update cycle | BLOCKED | Need controlled account and approved second build. Verify disabled financial writes, retained draft, reconnect refresh, no sensitive API caching, update notification, dismissal and explicit safe reload across tabs. No release published. |

### Backup and restore - BLOCKED (NOT EXECUTED)

No backup or restore created. For an eligible staging project with physical
backups, use this non-overwriting rehearsal:

1. Confirm staging reference `ghflmrgahqifeurodlhk`, pause test writes and
   privately capture UTC cutoff, migration history, six table counts, per-user
   totals, ledger sums, goal balances and next scheduled dates.
2. In Supabase > Database > Backups, wait for a new completed scheduled
   backup after the cutoff. Record its ID and time; select **Restore to a New
   Project** for that backup. Never use in-place Restore. Verify the new
   disposable reference differs from staging and production before connecting.
   If unavailable, stop and follow the [CLI alternative](./staging-deployment.md#8-backup-and-restore-rehearsal)
   on an approved encrypted workstation. Do not replay migrations or triggers.
3. On the isolated copy compare the baseline above and inspect foreign keys,
   RLS flags, policies, table/column grants, function definitions, execution
   grants and triggers against staging. Verify restored ledger reconciliation,
   account isolation and both financial workflows with disposable fixtures on
   the copy. Record recovery point, elapsed time and discrepancies. Keep data
   and credentials outside Git; obtain approval before disposal.

### Performance and reliability

- **PASS - measurements only.** Entry 501.77 kB (145.54 gzip), above Vite's
  500 kB warning; lazy analytics 483.85 kB (138.56 gzip); 25 precache entries
  totaling 1080.54 KiB. One integrated-browser signed-out navigation observed
  732 ms response start and 1.85 s load end. Not a benchmark or dashboard timing.
- **PASS - local report tests.** Capped pages, overlapping IDs and changed
  counts exercised. Source uses 20-row transaction pages and up to 500 rows
  per report request. Dashboard loads six months; analytics may separately
  request comparison months when not covered. Reports accumulate in memory
  and are not a single snapshot. Category, monthly budget and recurring lists
  can silently truncate at the API cap. Verify actual limits before invitations.
- **NOT TESTED - hosted load and failure behavior.** Measure dashboard and
  analytics latency with large synthetic histories; check duplicate requests,
  memory growth, API failure/retry and unhandled errors during navigation and
  reconnect. Source has retry controls, subscription/listener cleanup and
  request cancellation in report paths; these do not prove leak-free behavior.

### Private beta readiness and next phase

Repository review only; external processes may exist but were not supplied.
P0 blocks invitations. P1 needs an owner and a documented process before onboarding.

| Priority | Status | Requirement and next action |
| --- | --- | --- |
| P0 | BLOCKED | Resolve deployment provenance and preview failure, verify Auth and two-user isolation, financial concurrency, recovery and signed-in PWA safety above. |
| P0 | BLOCKED | No published privacy notice or verified account/data deletion process found. Document handling, retention, deletion and a reachable privacy/support contact. |
| P0 | BLOCKED | Backup rehearsal guide exists; confirm actual retention, recovery objectives and successful restore. |
| P1 | BLOCKED | Selected-period transaction CSV exists, not a demonstrated full personal data export. Define and test a complete request process. |
| P1 | BLOCKED | No verified beta support/feedback channel or operational error reporting found. Assign triage, escalation and privacy-safe incident reporting. |

**Next phase: 8.3.4 - close beta blockers and repeat sign-off.** Collect
redacted release and hosted configuration evidence first, then run controlled
account, finance, browser and recovery rehearsals and review privacy operations.
Keep invitations on hold pending evidence. No product features added.

---

## Historical draft - 26 December 2026, 17:51-17:56 UTC

The following is the earlier production-oriented record, not current test evidence.

**HOLD PRODUCTION**

The committed source reproduces the staging artifacts. Release approval,
hosted database evidence, authentication coverage and a verified restore are
still missing. No production access, deployment, database changes or restore
were performed.

## 1. Release identity and verified tests

Candidate and Cloudflare deployment commit (Git SHA-256):
`bd4886989088dd704770540491d452ce6c1b61578d0b183ff55d9ae050298d8d`.

| Check | Evidence and result |
| --- | --- |
| Deployment | Local HEAD, origin/staging and GitHub staging head matched. [Cloudflare Pages check 160493221135](https://github.com/gokulakannan19/SpendWise/runs/160493221135) reported "Deployed successfully" at 06:36:22 UTC for this SHA and [deployment df46e298](https://df46e298.spendwise-staging.pages.dev). |
| Build and tests | Exported `git archive HEAD` without working-tree edits or local environment files. Node 22.22.3, existing dependencies, `npm test`: 20 passed, 0 failed/skipped. `npm run build`: TypeScript and Vite passed; 501.77 kB entry chunk warning. Not a clean dependency install. |
| Artifact comparison | All 27 generated files matched byte-for-byte on both the deployment URL and [stable staging origin](https://spendwise-staging.pages.dev), including root HTML and worker. No uncommitted app changes needed. Reports and ignore rules remain uncommitted. |
| Review | No linked pull request returned by GitHub for the candidate. The [earlier local review](./production-readiness.md) cites `ec3bec2` plus edits. Obtain explicit approval for the exact candidate; matching artifacts alone do not prove review. |
| Client configuration | Rebuilt with `VITE_SUPABASE_URL=https://ghflmrgahqifeurodlhk.supabase.co` and the deployed public `VITE_SUPABASE_PUBLISHABLE_KEY`. The staging Auth settings request accepted that key (200). Pages dashboard variables and production settings not inspected. |
| Secret hygiene | Only `.env.example` found in tracked environment-file history. No matches in HEAD or the 28 reachable commits checked for common Supabase secret keys, JWTs, private-key headers, credential-bearing PostgreSQL URLs or GitHub token patterns. Limited pattern check, not proof of absence. |

## 2. Authentication evidence

The live settings response again showed email enabled, signup enabled and
auto-confirmation disabled. The following distinctions come from the
[dated test record](./staging-verification.md#phase-831---real-staging-authentication),
not a new authenticated run.

| Scenario | Evidence and outstanding work |
| --- | --- |
| Signup and confirmation | Signup POST returned 200; the inbox owner reported only recovery mail. No later confirmation delivery, click or successful signup callback evidence supplied. Retest with a fresh controlled inbox. |
| Login and logout | Incorrect credentials returned 400 with a visible error. The tester reported new-password login, logout and subsequent protected-route redirect. No independent server revocation evidence. |
| Password reset | Recovery POST returned 200. Tester confirmed delivery, staging `/reset-password`, password change and login. Old-password rejection after reset and expired recovery link remain untested. |
| Persistence and refresh | Tester reported protected access after reload and browser restart. No observed token renewal or natural expiry behavior. |
| Redirect restrictions | Requests targeted staging `/login` and `/reset-password`. Obtain redacted hosted Site URL and complete allowlist evidence; client destinations alone do not prove restrictions. |

## 3. Database evidence and blocker

[Supabase Preview check 160488388893](https://github.com/gokulakannan19/SpendWise/runs/160488388893)
**failed** at 06:21:54 UTC on this SHA: SQLSTATE `42P07`, relation
`categories` already exists, at the first `CREATE TABLE` statement. This is
preview evidence, not proof of a staging failure or successful migration.
Reconcile the preview target and migration history before release. Do not
drop tables, replay scripts or suppress the error.

The repository contains three migrations, not proof of hosted application.
No later hosted database test record was available to corroborate completion.
The [local SQL results](./production-readiness.md) used simulated identities.
Require dated, redacted evidence tied to staging `ghflmrgahqifeurodlhk`:

- All three migration versions, six tables, constraints, RLS policies, grants,
  API limits and RPC permissions, including restricted balance-trigger access.
- Independent authenticated two-user isolation results, not admin visibility.
- Overlapping withdrawals of 75 from 100: one succeeds, ledger and balance
  both 25. Overlapping recordings: one transaction and one advancement;
  failed recording leaves history and schedule unchanged.
- Persisted synthetic transaction, budget, dashboard, analytics and CSV
  reconciliation. None of these hosted checks is signed off.

## 4. PWA and browser evidence

Retested on staging in desktop Chrome 149, headless Linux, disposable profile.
Installed via Chrome automation, selected standalone window mode, launched
and observed standalone display in the app window. Removed the test install.
After activation `/sw.js` controlled the page. Login submission changed from
enabled to disabled offline. Offline `/transactions` returned 200 from the
worker with an offline notice. Reconnection restored login, cleared the
notice and re-enabled submission.

Not tested: signed-in financial write restrictions, reconnect refresh and
draft retention, default install behavior, update notification, dismissal
and safe reload across releases. No changed build was deployed. Desktop Edge
and Android Chrome were unavailable and not tested.

## 5. Backup and restore - blocked, not executed

No approved staging backup connection, secure storage or separate disposable
restore target was provided. No backup was created. No schema, data or restore
comparison passed. A local build or migration replay is not a backup.

Follow the [restore rehearsal](./staging-deployment.md#8-backup-and-restore-rehearsal).
Pause staging writes, record the source reference and UTC cutoff, and restore
only to a newly provisioned isolated project with a different verified reference.
Compare schema and migrations, all six table counts, synthetic financial totals,
goal ledgers and schedules, constraints, RLS policies, grants, functions and
triggers. Record backup ID, target reference, elapsed time and discrepancies
without credentials or row data. Require a successful comparison before release.

## 6. Production preparation - plan only

No production resources were provisioned. The owner must supply the final
HTTPS origin, protected release branch, project identifiers and approvals.

1. Prepare a separate empty Supabase project, PostgreSQL 15+, with backup
   retention, email delivery and API limits reviewed. Never copy staging users
   or financial data. Verify the project reference differs from staging.
2. After approval only, use one migration method on the empty target, in order:
   [base tables](../supabase/migrations/20261225000000_create_spendwise_tables.sql),
   [savings](../supabase/migrations/20261225010000_create_savings_contributions.sql),
   [recurring RPC](../supabase/migrations/20261225020000_record_recurring_transaction.sql).
   Stop on any mismatch. Verify constraints, policies and grants before traffic.
3. Set Auth Site URL to the approved HTTPS origin. Allow only that origin's
   `/login` and `/reset-password` redirects. Enable email, signup and confirmation.
   Verify SMTP and email templates; exclude staging, localhost and wildcards.
4. Prepare separate Pages settings: protected approved branch, repository root,
   Node 22.22.3, `npm run build`, output `dist`, SPA fallback, preview and
   automatic releases disabled. Do not trigger the initial deployment.
   Build only with the production project's `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY`. Never promote the staging bundle or set
   private credentials in Pages.
5. Rollback: pause releases and writes. On first launch, if no known-good
   deployment exists, withdraw traffic or use the approved maintenance page.
   Otherwise roll Pages back to the last compatible production build. Verify
   Auth, routing and worker updates. Pages rollback does not revert data;
   keep writes paused on integrity concerns, restore only to an isolated copy
   and review a forward fix. Rehearse before launch.

## 7. Decision and remaining risks

**HOLD PRODUCTION.** Require exact-SHA approval, resolution of the failed
preview migration check, hosted database and financial evidence, successful
confirmation and session lifecycle checks, redirect configuration evidence,
restore and rollback rehearsals, signed-in PWA/update coverage and production
configuration review. Record browser coverage gaps explicitly at sign-off.
The build warning is a performance risk, not the reason for the hold.
