# SpendWise

SpendWise is a personal expense tracker built with React and TypeScript.
The initial version includes a dashboard, responsive navigation, and light
and dark themes. Transactions, Budgets, Analytics, Goals, and Settings are
placeholder pages. Data storage, authentication, and offline PWA support
are not implemented yet.

## Getting started

With Node.js 22 LTS and npm installed, run these commands from the project root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. No environment variables are required.
Run `npm run build` to type-check and build the app, then `npm run preview`
to serve the production build locally.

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