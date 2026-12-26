# SpendWise Phase 8.3 - Staging verification

**26 December 2026 | Partial verification | Hold production**

Phase 8.3 ran at 17:20-17:23 UTC. The original results below are a baseline;
the [Phase 8.3.1 follow-up](#phase-831---real-staging-authentication) supersedes
the authentication gaps where noted.

## 1. Environment details

- Confirmed staging origin: https://spendwise-staging.pages.dev
- Confirmed staging Supabase: https://ghflmrgahqifeurodlhk.supabase.co
- Observed entry asset: `index-BiXfafJ2.js`. Local `staging` checkout:
  `bd48869`. Deployed commit not confirmed; the local SHA is not release evidence.
- Linux desktop Google Chrome 149.0.7827.155, headless, disposable profiles.
  Desktop Edge and Android Chrome unavailable, not tested.

## 2. Tests executed

Used HTTP requests and Chrome automation against the deployed site. Checked
host routing with service workers blocked, then used separate profiles for
installation and offline tests. Called the real staging Supabase Auth
`/auth/v1/settings` endpoint from Chrome with the deployed publishable key.
No mocked responses, administrator sessions, financial records, production
access or deployments. No authenticated database requests were made.

## 3. Tests passed

| Check | Observed result |
| --- | --- |
| HTTPS | HTTP redirected to HTTPS (301); HTTPS returned 200 with certificate verification successful. |
| Client configuration | Entry bundle contained the confirmed project URL and one distinct publishable key. Staging Auth accepted it (200). |
| Protected deep links | `/`, `/transactions`, `/goals`, `/analytics`, `/budgets` and `/settings` returned HTML 200 without worker intervention and routed to login when signed out. |
| Public routes | `/login`, `/signup`, `/forgot-password` and `/reset-password` returned 200. Reloads of login, signup and reset returned 200. Without recovery, reset showed an invalid/expired link, not a password form. |
| Auth settings | Email enabled, signup not disabled, automatic email confirmation off. Compiled signup and recovery destinations use the current origin plus `/login` and `/reset-password`, respectively. |
| PWA assets | JS, CSS, worker and manifest returned 200 with appropriate types. SpendWise manifest declares `/` start and scope, standalone display. PNGs decoded at 192x192, 512x512 and maskable 512x512. |
| Installation | No installability errors in a regular profile. Chrome installed the app. With the app window preference set to standalone, the launched window matched standalone display mode. Test install removed. |
| Worker and offline shell | After worker readiness and reload, `/sw.js` controlled the page. All 25 cache entries were same-origin static resources. Offline `/transactions` reload returned 200 from the worker with an offline notice and session-check message. Reconnecting cleared the notice and returned to login. |

## 4. Tests failed

- Initial automated app launch opened in browser mode rather than standalone.
  Explicit window preference passed on retest. Default user installation
  behavior remains unconfirmed outside automation.
- Offline navigation before worker control failed with `ERR_INTERNET_DISCONNECTED`.
  The ready, controlled case passed. First-load offline availability is not established.
- Python HTTP requests to Pages returned 403; Chrome and curl succeeded.
  This client-specific discrepancy did not reproduce in the tested browser.

## 5. Tests not executed

No controlled test accounts, inbox access or hosted database configuration
evidence were supplied. These items remain open, not passed:

- Real signup, email confirmation and redirects, login/logout, recovery email
  and password change, session persistence and refresh, signed-in route reloads.
- Hosted migration history for `20261225000000`, `20261225010000` and
  `20261225020000`; existence of categories, transactions, budgets, recurring
  transactions, savings goals and savings contributions; RLS, policies, foreign
  keys, grants, RPC permissions and API limits.
- Two-user isolation for transaction reads, edits and deletes, budget, goal
  and contribution access, and recurring recording. No administrator or
  simulated-user results substituted.
- All financial and concurrent workflows in section 7.
- Signed-in offline draft retention, write disabling, data refresh on reconnect,
  and update prompt, dismissal and reload across two staging versions.
  No second release was published. Edge and Android Chrome remain untested.

## 6. Security findings

No service-role marker, JWT-shaped credential or populated `sb_secret_` key
was detected in 22 precached text resources and two worker scripts. The entry
bundle contained a bare prefix, not a secret value. This limited check does
not certify all deployment artifacts. Public Auth settings do not establish
the hosted Site URL or redirect allowlist. Browser route guards do not prove
database isolation.

## 7. Financial integrity findings

No staging financial result is verified. For the next synthetic-only run,
record persisted results after reload against these acceptance criteria:

| Pending workflow | Expected result |
| --- | --- |
| Income, expense, edit, delete | In an empty month, 100 income minus 12.50 expense gives 87.50; editing expense to 10 gives 90; deleting it gives 100. |
| Dashboard, budget, analytics, CSV | Totals reconcile with saved transactions; budget reflects eligible expenses; export matches the selected period without duplicates. |
| Duplicate submissions and recurring Record Now | One write per submission. Overlapping attempts for one occurrence produce one transaction and one advancement. A failed operation alone leaves schedule and history unchanged. |
| Savings contributions and withdrawals | Deposit 100; two overlapping withdrawals of 75 permit only one. Balance and ledger both equal 25, never negative. |

## 8. Issues fixed

No application or database changes. Corrected test conditions by waiting for
worker readiness and verifying control, and testing Chrome's window preference.

## 9. Remaining risks

Release identity, hosted authorization, email and session lifecycle, financial
correctness and atomic writes lack release evidence. Browser coverage and
update behavior are incomplete. Backup/restore and rollback rehearsals were
not verified in this run.

## 10. Production readiness recommendation

**Do not deploy to production.** Confirm the Pages release SHA, obtain hosted
configuration and independent two-account verification evidence, and complete
the outstanding financial, concurrency, PWA and operational checks in the
[staging guide](./staging-deployment.md). Record actual results before sign-off.
The [local readiness review](./production-readiness.md) is not staging evidence.

## Phase 8.3.1 - Real staging authentication

26 December 2026, automated requests at 17:41-17:44 UTC. Same staging origin,
Supabase project and entry asset as section 1. One user-authorized test inbox.
Chrome used the deployed UI and real Supabase Auth. The inbox owner performed
the private email and signed-in steps separately. No mocks, administrator
sessions, production access or deployments. No account identifiers, credentials
or email links are included in this report.

### Executed checks and evidence

| Check | Result | Evidence |
| --- | --- | --- |
| Email, confirmation and signup configuration | Pass - automated | Staging `/auth/v1/settings` returned 200 with `external.email=true`, `mailer_autoconfirm=false`, `disable_signup=false`. These flags do not prove email delivery. |
| Signup submission | Pass - automated | `/auth/v1/signup` returned 200, requested the staging `/login` destination and displayed the check-email notice. Account creation by this request alone is not proven. |
| Confirmation email | Failed during observation - user reported | Inbox owner received only the recovery message. No confirmation email observed by the final check. Delivery delay or cause unknown. |
| Incorrect password | Pass - automated | One negative login returned HTTP 400 `invalid_credentials`; the UI displayed "Invalid login credentials". |
| Signed-out guard | Pass - automated | Direct `/goals` navigation ended at `/login`. |
| Forgot Password | Pass - automated and user reported | `/auth/v1/recover` returned 200 with the staging `/reset-password` destination; the UI displayed a generic email notice. The inbox owner separately confirmed delivery. |
| Recovery destination and password change | Pass - user reported | Recovery opened `https://spendwise-staging.pages.dev/reset-password`; password update and login with the new password succeeded. This was not a signup confirmation. |
| Protected access and persistence | Pass - user reported | A protected route was accessible while signed in. Login survived a page refresh and a full browser restart. This does not establish token renewal. |
| Logout | Pass - user reported | Logout returned to login; subsequent protected navigation redirected to login. Server-side revocation was not independently observed. |
| Missing recovery context | Pass - automated | Direct `/reset-password` displayed "This password reset link is invalid or has expired." with zero inputs. No expired email link was used. |
| Logging and client configuration | Limited check - automated | No temporary password or JWT/secret-key pattern matches in browser console output and no page errors in the automated runs. No service-role marker, populated secret key or JWT-shaped literal detected in the deployed entry script. No signed-in console or backend logs inspected. |

### Not executed or unverified

- Signup confirmation click, actual signup redirect and login immediately
  after confirmation. Recovery success does not close this gap.
- Old-password rejection after reset. The negative login used a different
  incorrect password **before** recovery.
- Natural session expiry, token refresh, expired recovery link and signed-in
  logging. The manual browser results were not independently instrumented.
- Hosted Site URL and redirect restrictions. The observed client destinations
  do not establish which other URLs Supabase permits.

### Manual configuration checks and remaining blockers

1. In Supabase Dashboard verify project `ghflmrgahqifeurodlhk`, then open
   Authentication > URL Configuration. Check Site URL is exactly
   `https://spendwise-staging.pages.dev`. Review the entire redirect list for
   `https://spendwise-staging.pages.dev/login` and
   `https://spendwise-staging.pages.dev/reset-password`. Flag wildcards,
   localhost, production or other unapproved destinations.
2. Review staging Auth and mail-provider delivery events around 17:41 UTC for
   confirmation dispatch, suppression, bounce or rate limiting. Check the
   confirmation template and SMTP configuration. Record only redacted outcomes.
   Retest with a fresh controlled inbox and verify the actual return route.
3. Complete the remaining lifecycle and logging checks before approval.
   Do not retain passwords, tokens, email URLs or raw network traces.

**Issues and fixes:** Confirmation delivery remains unresolved. No application
or hosted settings were changed. The report was excluded by the documentation
ignore rule; a narrow exception now makes it visible to Git.
**Recommendation: hold production.** The other Phase 8.3 gates still apply.
