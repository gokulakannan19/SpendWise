create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (name ~ '[^[:space:]]'),
  type text not null check (type in ('income', 'expense')),
  icon text,
  color text,
  created_at timestamptz not null default now(),
  unique (user_id, type, name),
  -- Child tables reference all three fields so ownership and type cannot drift.
  unique (user_id, id, type)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12,2) not null check (amount > 0 and amount <> 'NaN'),
  description text,
  transaction_date date not null,
  payment_method text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, category_id, type) references public.categories(user_id, id, type)
);

-- Supports both owner filtering and each user's date range / latest transactions.
create index transactions_user_date_idx on public.transactions (user_id, transaction_date desc);

create function public.set_transaction_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

create trigger transactions_updated_at
before update on public.transactions
for each row execute function public.set_transaction_updated_at();

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid,
  -- A NULL category skips the foreign key. Otherwise the category must be an expense.
  category_type text generated always as ('expense'::text) stored,
  amount numeric(12,2) not null check (amount > 0 and amount <> 'NaN'),
  month integer not null check (month between 1 and 12),
  year integer not null check (year between 1900 and 2100),
  created_at timestamptz not null default now(),
  foreign key (user_id, category_id, category_type) references public.categories(user_id, id, type),
  -- Treat NULL as one overall budget per user and month (PostgreSQL 15+).
  unique nulls not distinct (user_id, year, month, category_id)
);

create table public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid not null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(12,2) not null check (amount > 0 and amount <> 'NaN'),
  description text,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  start_date date not null,
  end_date date check (end_date >= start_date),
  next_run_date date not null check (next_run_date >= start_date),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (user_id, category_id, type) references public.categories(user_id, id, type)
);

create index recurring_transactions_user_idx on public.recurring_transactions (user_id);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (name ~ '[^[:space:]]'),
  target_amount numeric(12,2) not null check (target_amount > 0 and target_amount <> 'NaN'),
  current_amount numeric(12,2) not null default 0 check (current_amount >= 0 and current_amount <> 'NaN'),
  target_date date,
  created_at timestamptz not null default now()
);

create index savings_goals_user_idx on public.savings_goals (user_id);

alter table public.categories enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_transactions enable row level security;
alter table public.savings_goals enable row level security;

-- Limit table privileges to operations covered by RLS (not TRUNCATE).
revoke all on public.categories, public.transactions, public.budgets,
  public.recurring_transactions, public.savings_goals from public, anon, authenticated;
grant select, insert, update, delete on public.categories, public.transactions, public.budgets,
  public.recurring_transactions, public.savings_goals to authenticated;

-- USING restricts existing rows; WITH CHECK validates new and updated rows.
create policy own_categories on public.categories for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy own_transactions on public.transactions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy own_budgets on public.budgets for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy own_recurring_transactions on public.recurring_transactions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy own_savings_goals on public.savings_goals for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
