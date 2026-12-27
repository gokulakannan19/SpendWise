# SpendWise

SpendWise is a personal expense tracker built with React and TypeScript.
The app includes email and password authentication, a dashboard, responsive navigation, and light
and dark themes. Settings manages categories in Supabase. Goals tracks savings
deposits and withdrawals. SpendWise is installable as a progressive web app.

## Getting started

Use Node.js 22 LTS (22.6 or newer). With nvm, run `nvm install` once from
the project root, then `nvm use` in each new terminal to select the version
in `.nvmrc`. Node 18 fails during service worker generation with
`ReferenceError: crypto is not defined`.

From the project root, run:

```sh
npm ci
npm run dev
```

Configure Supabase below before opening the local URL printed by Vite.
Run `npm run build` to type-check and build the app, then `npm run preview`
to serve the production build locally.

For Cloudflare Pages with a separate Supabase project, follow the
[staging deployment and recovery checklist](docs/staging-deployment.md).

## Install SpendWise

Use the production build over HTTPS, or `localhost` for desktop testing.
The development server does not register a service worker. On Android, use
an HTTPS deployment rather than your computer's HTTP network address.

- **Android Chrome:** Open SpendWise, then choose **Add to Home screen → Install**
  or **Install app** from the browser menu.
- **Desktop Chrome:** Use the address bar install icon or **Cast, save and
  share → Install SpendWise** in the menu.
- **Desktop Edge:** Use the address bar install icon or **Apps → Install this
  site as an app** in the menu.

Menu wording varies. Launch SpendWise from the home screen or app launcher
and check that it opens in its own window without the normal browser tabs.
If desktop Chrome opens a tab instead, enable **Open as window** for
SpendWise in `chrome://apps`.

### Offline behavior and updates

After the first online visit, the service worker precaches the app HTML,
bundled scripts, styles, manifest and icons. It does not cache Supabase
requests, authentication responses or financial data. When the browser
reports it is offline, SpendWise displays a banner and disables network
actions. Previously loaded data may be out of date. Open forms keep their
inputs in memory across connection changes and failed saves, but not after
closing the form or reloading the page. No changes are queued or synchronized.

Reconnecting refreshes the active page without submitting drafts. Browser
connectivity does not guarantee Supabase is reachable. Use **Retry** if a
load fails. For a failed save, check the error and retry from the same form.
New transactions reuse their ID on retry to avoid a duplicate if the first
request succeeded but its response was lost.

To test, run `npm run build` and `npm run preview`, open the preview and
check **DevTools → Application → Service Workers**. Reload once, enable
**Offline** in DevTools with an expense form open. Verify **Save** is
disabled and reconnect without refreshing. Check that the inputs remain
and nothing was submitted. Reload `/transactions` offline to check that
the shell opens without retrieving financial records. **Cache Storage**
should contain only static files.

When **Update Available** appears, finish saving before choosing **Reload**.
Choose **Dismiss** to keep working. To test, deploy a changed production
build at the same origin and check for an update in the Service Workers panel.

## Supabase configuration

1. In the [Supabase dashboard](https://supabase.com/dashboard), select **New project**,
   choose an organization, enter a project name and database password, select
   a region, and create the project.
2. Open the project's **Connect** dialog and copy the **Project URL**.
3. Under **Settings → API Keys**, copy the **Publishable key** (`sb_publishable_...`).
4. From the SpendWise project root, run `cp .env.example .env.local` if you
   don't already have a `.env.local` file. Set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_PUBLISHABLE_KEY` to the values above, then restart Vite.

The shared client in `src/services/supabase.ts` checks these values when imported.
Git ignores `.env.local`, but Vite exposes `VITE_` values to the browser.
Never use a secret key, service-role key, or database password here. Keep
Row Level Security enabled.

## Email authentication

Enable **Email** under Supabase **Authentication → Providers**. Under
**Authentication → URL Configuration**, set the Site URL to your app origin
and allow these redirect URLs (replace the port with your actual Vite port):

- `http://localhost:5173/login` for email confirmation
- `http://localhost:5173/reset-password` for password recovery

Add the same paths on your HTTPS production origin before deploying. Use
the default Supabase email templates with `{{ .ConfirmationURL }}`.

Open `/signup` to create an account. If email confirmation is enabled, follow
the link in your inbox; otherwise Supabase signs you in immediately. Refresh
the dashboard to check session restoration, then log out. From `/login`, use
**Forgot password?** to request a fresh link and choose a new password.
Route guards control only what the UI
shows; database authorization requires Row Level Security policies.

## Database setup

Use Supabase PostgreSQL 15 or newer. Review the migrations before applying
them in the SQL Editor. For a new project, run the
[initial migration](supabase/migrations/20261225000000_create_spendwise_tables.sql)
then the [savings migration](supabase/migrations/20261225010000_create_savings_contributions.sql),
[manual recording migration](supabase/migrations/20261225020000_record_recurring_transaction.sql)
and [account deletion migration](supabase/migrations/20261226000000_delete_my_account.sql).
For an existing project, review and run only missing migrations in order.
Alternatively, with the Supabase CLI linked to the
intended project, review `supabase db push --dry-run` before `supabase db push`.
Use one method, not both.

The six tables use authenticated owner-only policies. Transactions and
recurring transactions must match their category's owner and type. Budgets
use a null category for the monthly total or an expense category for a
category limit. PostgreSQL generates the budget's `category_type`; omit
it from writes. [Row interfaces](src/types/database.ts) describe query results.

To verify RLS, run the entire [SQL test](supabase/tests/spendwise.sql) as
`postgres` in the SQL Editor of a **disposable development project** after
applying all migrations. It creates two temporary users, switches to the
`authenticated` role, checks visibility, writes and constraints, then rolls
back. Success means the script finishes without an exception. A plain query
as `postgres` does not test RLS because the role can bypass it.

## Feedback (optional)

In Microsoft Forms, choose **Collect responses** and copy the HTTPS response
link, not the edit link. Allow your beta testers to respond and avoid recording
names or requesting personal or financial details. Use the same link for
everyone, without prefilled answers, user identifiers or access tokens.

Set `VITE_FEEDBACK_FORM_URL` in `.env.local` to that link and restart Vite.
For hosted builds, set it before building. Supported hosts are `forms.office.com`,
`forms.cloud.microsoft`, `forms.microsoft.com` and `forms.office365.com`.
**Settings > Send Feedback** opens the configured link in a new tab without
adding app data or sending a referrer. Leave it blank to show an unavailable
message instead.

## Privacy and account controls

The public `/privacy` page is linked from signup and Settings. Before inviting
users, confirm the hosting region, retention and backup practices, and developer
email in [PrivacyPolicy.tsx](src/pages/PrivacyPolicy.tsx).

**Settings > Export My Data** downloads JSON with `exported_at` and arrays
named after the six financial tables, including IDs, relationships and dates.
It does not export Auth credentials. Keep the file private. Avoid edits on
other devices during export: paged reads are not a single database snapshot.

**Settings > Delete Account** requires typing `DELETE` and submitting the
warning dialog within five minutes of a password login. A token refresh does
not count. The database function checks the signed-in identity, session and
password authentication timestamp, then removes the Auth row. Existing
foreign keys cascade to all six tables in the same transaction. No client
admin key or Edge Function is needed. On success the app signs out locally.

Test only in an isolated disposable Supabase project with two disposable users:

1. Check `/privacy` from signup and Settings. Create distinct records in all
   six tables for both users. Include more transactions than the API page cap.
2. Export as A and compare IDs, counts, references and timestamps. No B rows
   should appear. Test a failed page request: no partial file should download.
3. Cancel deletion and try incorrect confirmation. After five minutes, confirm
   again: expect a new login request and no changes. A failed database request
   must not sign the user out as if deletion succeeded.
4. Log out and back in as A, confirm deletion, and expect `/login`. Verify A
   cannot sign in, A's Auth and six table rows are gone, and B can still sign
   in and see unchanged records. Never use real accounts for this test.

## Category management

Apply the migration before signing in. On first use, SpendWise adds missing
defaults (nine expenses and four income categories) without replacing existing
rows. Concurrent inserts ignore conflicts on user, type and name. Only after
setup succeeds does the app mark `categories_initialized` in the user's
Supabase metadata. This flag is shared across devices and is not used for
authorization. If setup fails, use **Retry category setup**.

In **Settings → Categories**, add, edit or delete categories. Deleting every
category does not restart setup. Categories used by transactions, recurring
transactions or budgets must be unlinked before deletion.

## Adding transactions

Use **Add Expense** or **Add Income** on the dashboard. Select a matching
category, enter a positive INR amount (up to 9,999,999,999.99) and check the
local date in `DD/MM/YYYY` format. The form saves to Supabase using the
signed-in account and a `YYYY-MM-DD` date. Verify the row on the Transactions
page or on the dashboard for the transaction's month.

## Monthly budgets

Choose a month in **Budgets**, then use **Add Budget** to set an overall
limit or a limit for one expense category. Each month allows one overall
limit and one per category. Edit changes the limit; deleting a budget leaves
the transactions intact.

Spending comes from that month's expense transactions, not the sum of budget
limits. Progress turns amber at 80% and red at 100%. Only the bar stops at
100%; the percentage and remaining balance show overspending. The dashboard
and Budgets page share the selected month and overall limit.

## Savings goals

In **Goals**, create a goal with a positive INR target and optional date
(`DD/MM/YYYY`). Enter a positive amount for **Add money** or **Withdraw**.
**History** lists deposits and withdrawals by contribution date, newest
first. Savings can exceed the target. Deleting a goal also deletes its history.

The savings migration records each existing positive `current_amount` as
one **Opening balance** deposit dated on the migration day, before enabling
the trigger. It leaves goal balances unchanged and creates no entry for zero.
Compare balances and contribution sums in a development copy before rollout.

Clients can edit goal details but cannot write balances directly or edit
individual contributions. A composite foreign key ties each entry to its
owner's goal. An insert trigger adds the signed amount to the goal in the
same transaction. PostgreSQL serializes concurrent changes to that goal and
rolls back both writes on overdraft or numeric overflow. A form retry reuses
the same contribution ID so a repeated submission cannot credit it twice.

## Dashboard

Use the month picker or arrows to review income, expenses, balance, spending by category
and the five latest transactions. Trends cover the selected calendar month
and the five preceding months, including months without activity. Totals use
integer paise and the transaction date, not the creation timestamp.
The dashboard reloads after a save, when returning from history, and when
the browser tab becomes active. Savings shows current balances across all
goals and active/completed counts, independent of the selected month and
monthly net income.
Run `npm test` with Node 22.6+ to check calculations, input validation and
report pagination without a database.

## Analytics and reports

Open **Analytics** to compare monthly income and expenses, daily spending,
category shares and the five highest spending categories. The 3, 6 and 12
month periods include the current calendar month. Custom dates include both
endpoints. Estimated savings rate is net income divided by recorded income,
not goal contributions. The comparison always uses the current and previous
calendar months. Rates show N/A when their denominator is zero.

**Export CSV** downloads all transactions in the selected period, not extra
comparison records. The UTF-8 file uses YYYY-MM-DD dates and two decimal
places. Formula-like text is prefixed with an apostrophe for spreadsheet safety.

## Recurring transactions

Open **Transactions → Recurring** to add, edit, pause, resume or delete an
income or expense schedule. **Upcoming only** shows active schedules whose
next run is today or later and within the optional end date, earliest first.
Pausing and resuming preserve the saved next run date.

Choose **Record Now** on an active schedule, review the details, then confirm
or cancel. Only confirmation creates a transaction. It uses the scheduled
date (even if early or overdue), not today's date. History and the dashboard
read fresh data when opened. There is no automatic scheduling.

The recording migration adds a nullable `last_recorded_date` to schedules
and an authenticated, RLS-protected `record_recurring_transaction` function.
It does not create or change existing financial transactions. The function
locks the owner's schedule, checks the confirmed date and details, and
inserts one transaction and advances the schedule together. Monthly and
yearly runs use the start day's number, clamped to the target month's end.
For example, 31 January → 28/29 February → 31 March.

The end date is inclusive. When the next run would exceed it, the schedule
finishes without advancing beyond the final recorded date. To restart it,
edit the dates and set it active with a next run after the last recorded date.

## Transaction history

Open **Transactions** to view, edit or delete saved records. Description
search, type, category, inclusive date range and payment method filters run
in Supabase before sorting and fetching 20 rows per page. Changing a filter
or sort returns to page one. **Clear Filters** restores newest-first order.
Editing uses the same validation as adding. Deletion requires confirmation.

## Structure and routing

- `src/main.tsx` starts React and React Router's browser router.
- `src/App.tsx` keeps the layout and theme in place while routes change.
- `src/Dashboard.tsx` renders the monthly summary, trends, spending breakdown,
  quick actions, and five latest transactions at `/`.
- `src/services/dashboard.ts` pages through the signed-in user's transactions.
- `src/dashboardData.ts` calculates monthly totals and category shares.
- `src/pages/Analytics.tsx` displays reports at `/analytics` using Recharts.
- `src/analyticsData.ts` calculates report ranges, trends and CSV output.
- `src/components/TransactionForm.tsx` is the shared income and expense modal.
- `src/pages/Transactions.tsx` displays transaction history and filters.
- `src/services/transactions.ts` validates, queries and changes transactions.
- `src/pages.ts` defines the other routes, labels, icons, and descriptions.
- `src/index.css` imports Tailwind CSS and defines shared styles.

Unknown paths redirect to `/`. When deploying, configure the host to serve
`index.html` for app routes so direct links work on refresh.