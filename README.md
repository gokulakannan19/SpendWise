# SpendWise

SpendWise is a personal expense tracker built with React and TypeScript.
The app includes email and password authentication, a dashboard, responsive navigation, and light
and dark themes. Transactions, Budgets, Analytics, Goals, and Settings are
placeholder pages. Financial data storage and offline PWA support
are not implemented yet.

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
The dashboard still uses sample data. Route guards control only what the UI
shows; database authorization requires Row Level Security policies.

## Structure and routing

- `src/main.tsx` starts React and React Router's browser router.
- `src/App.tsx` keeps the layout and theme in place while routes change.
- `src/Dashboard.tsx` renders the monthly summary, budget, spending breakdown,
  quick actions, and five latest transactions at `/`.
- `src/dashboardData.ts` provides sample transactions and calculates totals.
  Savings are part of the available balance. The add buttons show a message
  without changing any data.
- `src/pages.ts` defines the other routes, labels, icons, and descriptions.
- `src/index.css` imports Tailwind CSS and defines shared styles.

Unknown paths redirect to `/`. When deploying, configure the host to serve
`index.html` for app routes so direct links work on refresh.