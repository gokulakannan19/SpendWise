# SpendWise Phase 9.3 - Private beta launch

**HOLD invitations.** Target: 5-10 invited people. This is a preparation
guide, not launch approval. No beta resources, access rules or releases were
created in this phase. The signup notice is informational, not access control.

## Readiness - 27 December 2026

| Area | Evidence and remaining gate |
| --- | --- |
| Registration and Auth | BLOCKED. The [invitation gate](./invite-only-registration.md) needs manual installation, activation and verification. Earlier [staging verification](./staging-verification.md) recorded recovery but not confirmation delivery or natural session renewal. Repeat on beta, including existing-user login. |
| Privacy | Public page accessible locally and on staging. BLOCKED until developer contact, hosting region, retention and backup deletion details are confirmed and published. Identify Microsoft Forms as the external feedback destination and explain its actual collection settings. |
| Deletion, export and isolation | Local SQL assertions passed with simulated Auth identities in disposable PostgreSQL. Local Node tests covered export paging, ownership and errors. BLOCKED pending real two-account checks against the beta project. |
| Financial integrity | Local regression tests passed. Hosted concurrency, reconciliation, API row limits and backup recovery remain unverified. The [earlier sign-off](./final-staging-signoff.md) also recorded a failed preview migration check; reconcile its target before reusing any deployment workflow. |
| Feedback | Staging configuration fixed. The live entry and worker reference `AccountSettings-CDSuyLLv.js`, which contains the configured URL and new-tab protections. The matching SpendWise form opened in fresh Chrome with a Submit button. No response sent. Confirm the signed-in Settings link and receipt of a test response on beta. |
| PWA | Local production build served the offline shell and recovered to login. Prior desktop Chrome install results are not beta evidence. Test installation, authenticated offline behavior and updates on the intended devices. |

## Invitation design - verify before launch

Phase 9.3.1 uses Supabase Auth's [Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook)
with a small private email allowlist in the beta database. This keeps the
existing signup and password flow. A private URL or frontend check alone
does not prevent public registration.

1. Keep new signups disabled until this design is approved, implemented and
   connected. Enable only email/password, require email confirmation and
   disable anonymous registration and unused providers.
2. The owner maintains 5-10 exact addresses through the beta dashboard only.
   Store trimmed, lowercased addresses in the access-restricted `public.beta_invitations` table, not in Git,
   Pages variables or frontend code. No domain wildcards, alias stripping or
   client read/write access. Limit hook execution and lookup access to the
   Auth service, not anonymous or signed-in app clients.
3. Before Auth creates a user, compare the normalized Auth email with the
   list. Reject missing, blank or unlisted emails with a generic message.
   Fail closed on lookup errors. Never use user-editable metadata for approval.
4. After approval and wiring, add only controlled test addresses first.
   Enable signup for testing, verify both allowed and rejected registration
   server-side, then close registration until launch. Do not proceed if
   the hook is unavailable or cannot be verified.
5. After all gates pass, add the approved cohort, send the beta signup URL
   privately, and close new signups once onboarding finishes. Remove unused
   entries and remove approval before deleting a tester if re-registration
   should be blocked. Removing an entry alone does not revoke an existing
   account. Keep a separate owner process for suspending access.

## Environment and prerequisites

Manual steps after owner approval. Never reuse staging or production projects,
accounts, keys or data. Replace all example hosts with the assigned values.

1. Prepare a new empty Supabase beta project. Record its reference, region,
   backup plan and API limits. Review and apply the five [migrations](../supabase/migrations/)
   in timestamp order once, using one method. Verify migration history, owner
   foreign keys, RLS, grants and RPCs. Do not replay scripts on a conflict.
   The fifth migration defines the hook but does **not** activate it.
2. Use a separate Cloudflare Pages project, e.g. `spendwise-beta`, with a
   reviewed beta branch, previews and automatic publishing disabled. Use
   repository root, Node `22.22.3`, `npm run build`, output `dist`. Before a
   manual release run `nvm use`, `npm ci`, `npm test`, `npm run build` on
   the reviewed commit. Record its SHA and compare with Pages after publishing.
3. Set these public build variables in the beta site's own Pages **Production**
   environment, not the production SpendWise project. For manual direct upload,
   set them on the build machine **before** building; uploading an existing
   bundle cannot inject missing values. Never upload `.env.local`.

   | Variable | Beta value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | `https://<beta-ref>.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Beta project's publishable key only |
   | `VITE_FEEDBACK_FORM_URL` | Microsoft Forms **Collect responses** HTTPS link shared by all testers, no personal prefill |

4. For an example origin of `https://spendwise-beta.pages.dev`, set Supabase
   Site URL to that exact origin and allow only these redirects:
   `https://spendwise-beta.pages.dev/login` and
   `https://spendwise-beta.pages.dev/reset-password`. No wildcards or other
   environments. Configure email delivery for external recipients, check
   sender limits and templates, and verify both links with controlled inboxes.
5. Name an operator and private support contact. Confirm a backup can be
   restored to a different disposable project and reconciled before accepting
   financial data. See the [rehearsal procedure](./staging-deployment.md#8-backup-and-restore-rehearsal);
   use only beta resources for the beta rehearsal.

## Release checklist

Use synthetic records and disposable test accounts only. Record UTC time,
commit, beta origin, project reference, device and actual results privately.
Do not retain tokens, email links, account details or raw financial records.

- [ ] Confirm the deployed client targets only beta Supabase and the intended
      Form. Verify `/privacy`, signup notice and signed-out financial route guards.
- [ ] Two invited inboxes can register and confirm. An uninvited controlled
      address is rejected by Auth, with no user created. Check server results,
      not just UI messages. Existing users can log in with signup disabled.
- [ ] Confirm password reset, old-password rejection, reload, renewal, expiry,
      sign-out and return to login. No credentials in logs.
- [ ] With independent normal sessions verify private reads and writes across
      all six tables, no anonymous access, owner-only recording and deletion.
      Verify export beyond the API cap has complete owner-only IDs and totals.
- [ ] Check cancellation, stale login and failed deletion. Delete only a
      disposable account after fresh password login and explicit confirmation.
      Verify six-table cleanup, login rejection and unchanged second account.
- [ ] Reconcile INR 100 minus 12.50, edited to 10 then removed: 87.50, 90,
      100 after reload. Check dashboard, budgets, analytics and CSV. Two
      withdrawals of 75 from 100 leave 25 with one success; overlapping
      recurring recordings create one transaction and advance once.
- [ ] Install and launch standalone on tester devices. Confirm offline notice,
      disabled writes, reconnect, draft handling, safe updates and no financial
      API responses in worker caches.
- [ ] Validate feedback in a new tab, a synthetic response received, a working
      private contact, complete privacy notice, restore and rollback rehearsal.

## Onboarding and feedback

Send invitations individually only after the owner signs off. Include the
verified beta URL, privacy link, support contact and these instructions:

1. Read the policy, sign up with the invited email, confirm it and log in.
   Start with sample transactions. Install from the browser menu if desired.
2. Stay online to save changes. Save drafts before updates. Settings provides
   JSON export and permanent account deletion; keep exported files private.
3. Use **Settings > Send Feedback** for bugs and ideas. Microsoft Forms opens
   separately. Share steps, expected versus actual behavior, browser/device
   and approximate time. Never include balances, transaction details, exports,
   passwords, tokens or unredacted screenshots.

The owner should verify Forms recipient permissions and name-recording settings,
restrict response access, and review submissions daily. Log sanitized issues
privately. For suspected data exposure, incorrect balances or lost records,
use the private support contact immediately, not the general form.

## Pause and rollback

1. Stop invitations and disable new registration. This does not stop existing
   sessions. For an integrity or privacy incident, suspend affected access
   and writes at the beta backend, notify testers and preserve redacted evidence.
2. In the **beta** Pages project roll back to the last reviewed compatible
   beta deployment. If none exists, take the beta frontend offline. Verify
   the project reference, installed worker update, login and isolation again.
3. Pages rollback does not revert Auth, data or the hook. Keep registration
   closed if the hook is unhealthy. Never overwrite live data; restore only
   into an isolated project for investigation. Review a forward fix, repeat
   affected checks and obtain owner approval before reopening.
