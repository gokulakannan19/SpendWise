# SpendWise

SpendWise is a personal expense tracker built with React and TypeScript.
The app includes email and password authentication, a dashboard, responsive navigation, and light
and dark themes. Settings manages categories in Supabase. Goals is still a
placeholder. Offline PWA support is not implemented yet.

## Getting started

With Node.js 22 LTS and npm installed, run these commands from the project root:

```sh
npm ci
npm run dev
```

Configure Supabase below before opening the local URL printed by Vite.
Run `npm run build` to type-check and build the app, then `npm run preview`
to serve the production build locally.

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

Use Supabase PostgreSQL 15 or newer. In a new development project, run the
[migration](supabase/migrations/20261225000000_create_spendwise_tables.sql)
once in the SQL Editor. Alternatively, with the Supabase CLI linked to the
intended project, review `supabase db push --dry-run` before `supabase db push`.
Use one method, not both.

The five tables use authenticated owner-only policies. Transactions and
recurring transactions must match their category's owner and type. Budgets
use a null category for the monthly total or an expense category for a
category limit. PostgreSQL generates the budget's `category_type`; omit
it from writes. [Row interfaces](src/types/database.ts) describe query results.

To verify RLS, run the entire [SQL test](supabase/tests/spendwise.sql) as
`postgres` in the SQL Editor of a **disposable development project** after
applying the migration. It creates two temporary users, switches to the
`authenticated` role, checks visibility, writes and constraints, then rolls
back. Success means the script finishes without an exception. A plain query
as `postgres` does not test RLS because the role can bypass it.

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

## Dashboard

Use the month picker or arrows to review income, expenses, balance, spending by category
and the five latest transactions. Trends cover the selected calendar month
and the five preceding months, including months without activity. Totals use
integer paise and the transaction date, not the creation timestamp.
The dashboard reloads after a save, when returning from history, and when
the browser tab becomes active. Savings goals are not yet tracked.
Run `node --experimental-strip-types --test tests/*.test.mjs` with
Node 22.6+ to check the calculations without a database.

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

Schedules do not create transactions or change dashboard totals. There is
no browser timer or scheduler. A future scheduled Supabase Edge Function can
check active definitions against `next_run_date` and `end_date`, then use
`nextRunDate` in `src/recurrence.ts` to calculate the following date. Pass
the original scheduled date as the third argument to restore the intended
day after a short month or a non-leap year.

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