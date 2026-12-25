begin;

alter table public.savings_goals add unique (user_id, id);

create table public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null,
  amount numeric(12,2) not null check (amount <> 0 and amount <> 'NaN'),
  note text,
  contribution_date date not null,
  created_at timestamptz not null default now(),
  foreign key (user_id, goal_id) references public.savings_goals(user_id, id) on delete cascade
);

create index savings_contributions_history_idx on public.savings_contributions
  (user_id, goal_id, contribution_date desc, created_at desc, id desc);

alter table public.savings_contributions enable row level security;
revoke all on public.savings_contributions from public, anon, authenticated;
grant select, insert on public.savings_contributions to authenticated;

create policy read_own_contributions on public.savings_contributions for select to authenticated
  using ((select auth.uid()) = user_id);
create policy add_own_contributions on public.savings_contributions for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Clients edit goal details only. The balance starts at zero and changes through inserts.
revoke insert, update on public.savings_goals from public, anon, authenticated;
grant insert (user_id, name, target_amount, target_date),
      update (name, target_amount, target_date) on public.savings_goals to authenticated;

-- Capture existing balances once, before the trigger exists. Do not change the goals.
insert into public.savings_contributions (user_id, goal_id, amount, note, contribution_date)
select user_id, id, current_amount, 'Opening balance', current_date
from public.savings_goals where current_amount > 0;

create function public.apply_savings_contribution()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Concurrent updates serialize on this goal. Its nonnegative check rejects overdrafts
  -- and rolls back the contribution in the same statement.
  update public.savings_goals
    set current_amount = current_amount + new.amount
    where id = new.goal_id and user_id = new.user_id;
  if not found then
    raise exception 'Savings goal not found' using errcode = '23503';
  end if;
  return new;
end;
$$;

revoke execute on function public.apply_savings_contribution() from public, anon, authenticated;
create trigger apply_savings_contribution
after insert on public.savings_contributions
for each row execute function public.apply_savings_contribution();

commit;
