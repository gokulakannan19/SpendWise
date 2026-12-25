begin;

-- A finished schedule keeps its final date, so resuming must require a later one.
alter table public.recurring_transactions
  add column last_recorded_date date,
  add constraint recurring_unrecorded_date check (not is_active or next_run_date > last_recorded_date);

create function public.record_recurring_transaction(p_id uuid, p_scheduled_date date, p_details jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  schedule public.recurring_transactions%rowtype;
  following date;
  month_start date;
  finished boolean;
  transaction_id uuid;
begin
  select * into schedule from public.recurring_transactions
  where id = p_id and user_id = auth.uid()
  for update;

  -- Recheck the confirmed occurrence after waiting for any concurrent writer.
  if not found or not schedule.is_active
    or schedule.next_run_date is distinct from p_scheduled_date
    or (to_jsonb(schedule) @> p_details) is not true then
    raise exception 'Schedule changed or unavailable' using errcode = 'P0002';
  end if;
  if p_scheduled_date > schedule.end_date then
    raise exception 'Scheduled date is after the end date' using errcode = '22008';
  end if;

  case schedule.frequency
    when 'daily' then following := p_scheduled_date + 1;
    when 'weekly' then following := p_scheduled_date + 7;
    when 'monthly', 'yearly' then
      -- Clamp the original day to the target month's last day, not the previous run's day.
      month_start := date_trunc('month', p_scheduled_date::timestamp)::date
        + case when schedule.frequency = 'monthly' then interval '1 month' else interval '1 year' end;
      following := least(
        month_start + (extract(day from schedule.start_date)::int - 1),
        (month_start + interval '1 month')::date - 1
      );
  end case;
  finished := schedule.end_date is not null and following > schedule.end_date;

  insert into public.transactions (user_id, category_id, type, amount, description, transaction_date)
  values (schedule.user_id, schedule.category_id, schedule.type, schedule.amount, schedule.description, p_scheduled_date)
  returning id into transaction_id;

  update public.recurring_transactions
  set last_recorded_date = p_scheduled_date,
      next_run_date = case when finished then p_scheduled_date else following end,
      is_active = not finished
  where id = schedule.id and user_id = auth.uid();
  if not found then
    raise exception 'Schedule update failed' using errcode = 'P0002';
  end if;
  return transaction_id;
end;
$$;

revoke execute on function public.record_recurring_transaction(uuid, date, jsonb) from public, anon;
grant execute on function public.record_recurring_transaction(uuid, date, jsonb) to authenticated;

commit;
