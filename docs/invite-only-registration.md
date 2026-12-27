# Phase 9.3.1 - Invite-only registration

**Keep new signups closed until the hook is connected.** The signup notice
does not enforce access. Neither a Pages release nor applying the SQL alone
enables the [Before User Created hook](https://supabase.com/docs/guides/auth/auth-hooks/before-user-created-hook).

## Architecture and migration

The [migration](../supabase/migrations/20261227000000_beta_invitations.sql)
creates an empty `public.beta_invitations` table with a UUID key, creation
time, unique email, optional expiration and active flag. A trigger trims
surrounding whitespace and lowercases emails before inserts and email updates.
Blank addresses fail the check. Aliases and domains get no special treatment.

Supabase Auth calls `public.before_user_created(event jsonb)` before inserting
a new user. It normalizes `event.user.email`, not editable metadata. The
invoker runs as `supabase_auth_admin` with schema usage, hook execution and
SELECT on only the email column. RLS shows only active invitations with no
expiry or an expiry strictly after the lookup statement starts. The hook
requires RLS to be in effect. A match returns `{}`; missing, blank, unknown,
expired and inactive emails all return the same 403 error object. Database
errors are not treated as approval.

The table is in `public`, but grants are revoked from PUBLIC, `anon`,
`authenticated` and `service_role`. These clients cannot call the hook
either. Do not grant access via views, RPCs or future blanket grants. Use
only the publishable key in the browser. Keep SQL Editor access restricted
to trusted administrators; table owners can bypass RLS.

This is an allowlist, not a single-use token. Concurrent requests each check
eligibility; account uniqueness is enforced by Auth. Deactivation does not
cancel in-flight or pending confirmations, sign out users, or block login,
session refresh or recovery. Deactivate before account deletion to prevent
re-registration. Invitations are separate from account data.

No public lookup is needed. Successful signup and rejection can still be
distinguished, so generic denials cannot guarantee invitation secrecy.
Keep email confirmation and Auth rate limits enabled. Close registration
after the 5-10 approved users onboard.

## Manual deployment and hook configuration

1. Verify the staging project reference against [staging verification](./staging-verification.md).
   Never use production. Keep a disposable existing account signed in.
   Under Authentication, turn off **Allow new users to sign up**. Keep
   **Confirm email** on, email/password enabled and anonymous and unused
   providers off. Verify SMTP delivery, Site URL and the exact `/login`
   and `/reset-password` redirects.
2. Review migration history. Apply only the missing migrations in timestamp
   order using one approved method. For an up-to-date staging database,
   run just the linked migration once in SQL Editor as `postgres`, in one
   transaction. Do not replay it on conflict.
3. Run [the SQL checks](../supabase/tests/beta_invitations.sql) as `postgres`
   in a single SQL Editor run. The script switches to the Auth role for hook
   assertions and rolls back test rows. A direct call as owner is not an
   Auth test. Stop on any failure.
4. In **Authentication > Hooks**, select **Before User Created**, choose
   **Postgres**, schema `public`, function `before_user_created`. Save,
   enable and verify the selected function. If unavailable, keep signup off.
5. Manually publish the reviewed staging build with staging variables only.
   Add controlled disposable addresses as below. Open signups only for the
   test window, run the checks and close signups again. If any restriction
   fails, close signups immediately.
6. After staging passes, repeat on the separate beta project following the
   [private beta launch gates](./private-beta-launch.md). Do not copy staging
   accounts or invitations. Obtain owner approval before onboarding anyone.

## Invitation management

Use the intended project's Supabase SQL Editor as the administrator. Replace
the placeholder with a controlled address. Run statements individually as
needed. An insert does not send mail or create an Auth user.

```sql
-- Add without expiration. A second insert for the same email must fail.
insert into public.beta_invitations (email) values ('Tester@example.invalid');

-- Set expiration (use null instead to remove the deadline).
update public.beta_invitations set expires_at = now() + interval '7 days'
where email = 'tester@example.invalid';

-- List currently eligible addresses.
select email, created_at, expires_at from public.beta_invitations
where is_active and (expires_at is null or expires_at > statement_timestamp())
order by created_at;

-- Deactivate without deleting the row.
update public.beta_invitations set is_active = false
where email = 'tester@example.invalid';
```

Use normalized addresses in filters. Verify exactly one row changed per
update. Review expiry before deliberately reactivating with `is_active = true`.

## Disposable staging verification

These are required checks, not recorded passes. Use fresh, controlled inboxes,
separate browser profiles and valid passwords. Verify results in Auth > Users
and the inbox, not just the UI. Do not record addresses, passwords, tokens
or confirmation links.

1. Register an active address. Verify one pending user, no immediate session,
   delivery, confirmation, `/login` redirect and successful login.
2. Register an unlisted address through normal Supabase Auth signup without
   the UI. Expect denial, no new user and no confirmation.
3. Add a padded mixed-case address and register with different casing. Expect success.
4. Insert a case/whitespace variant again. Expect unique violation and one row.
5. Set a fresh invitation's expiry to `now() - interval '1 minute'`. Expect denial.
6. Deactivate a different fresh invitation. Expect denial.
7. Check the original unlisted user's session after reload and token refresh.
   Log out and back in, including with signups closed.
8. Request recovery for that account. Verify `/reset-password`, password
   change, old-password rejection and new-password login.
9. With the normal signed-out app client, selecting invitations and calling
   the hook via RPC must fail with no data.
10. Repeat signed in. Verify select, insert, update, delete and RPC are denied
    and the administrator sees no changes. Use only disposable test rows.
11. Submit simultaneous signups in two profiles for the same unlisted email,
    then repeat for a fresh invited email. Expect zero and at most one Auth
    account respectively. Rate limiting alone is not evidence of hook denial.
12. Compare the Auth response and UI for each denial. Expect only
    "Registration is currently limited to invited beta users." as the reason,
    with no email, invitation state, SQL or table details. Verify invalid
    email, weak password and mismatched confirmation still get validation.

Close signup, deactivate test invitations and remove only disposable fixtures.
Record sanitized results, project, commit and time privately.

## Rollback

Disable new signups **before** disconnecting the hook and verify registration
is closed. Revert the frontend separately if needed. Prefer leaving the
restricted table and function intact for a forward fix. If removal is required,
disconnect the hook in Authentication, preserve approved records securely,
then have the owner drop `public.before_user_created(jsonb)`, the
`public.beta_invitations` table (including trigger and policy), then
`public.normalize_beta_invitation()` in a reviewed rollback migration.
Dropping the table destroys all invitations. Do not revoke shared schema
usage or alter Auth users. Recheck login and recovery. Keep signup closed
until the restored gate passes all checks.
