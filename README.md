# SpendWise

SpendWise is a planned progressive web app (PWA) for tracking personal expenses
and visualizing spending trends.

## Project status

The repository currently contains project documentation only. There is no
application to install, run, or test yet.

## Planned technology stack

| Purpose | Technology |
| --- | --- |
| User interface | React, TypeScript, and Tailwind CSS |
| Development and builds | Vite |
| Authentication | Supabase Auth |
| Database | Supabase PostgreSQL with Row Level Security |
| Browser storage | IndexedDB via Dexie.js |
| Spending charts | Recharts |

## Local configuration

Keep local settings in `.env.local`. Vite exposes `VITE_` variables to the
browser, so use only a Supabase publishable key in the frontend. Never put a
Supabase secret or service role key in client code.