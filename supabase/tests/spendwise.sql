-- Run as postgres in a disposable Supabase project. All fixtures are rolled back.
begin;

insert into auth.users (id) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

set local role authenticated;

do $$
declare
  user_a constant uuid := 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  user_b constant uuid := 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  owner_id uuid;
  category uuid;
  food_a uuid;
  food_b uuid;
  salary uuid;
  schedule_id uuid;
  other_schedule uuid;
  recorded_id uuid;
  table_name text;
  editable_column text;
  goal uuid;
  goal_a uuid;
  goal_b uuid;
  deposit_id uuid;
  affected integer;
  invalid_amount numeric;
  invalid_name text;
  invalid_year integer;
begin
  -- Seed one row per table through the actual authenticated policies.
  foreach owner_id in array array[user_a, user_b] loop
    perform set_config('request.jwt.claim.sub', owner_id::text, true);
    insert into public.categories (user_id, name, type)
      values (owner_id, 'Food', 'expense') returning id into category;
    insert into public.transactions (user_id, category_id, type, amount, transaction_date)
      values (owner_id, category, 'expense', 25, current_date);
    insert into public.budgets (user_id, amount, month, year)
      values (owner_id, 100, 1, 2026);
    insert into public.recurring_transactions
      (user_id, category_id, type, amount, frequency, start_date, next_run_date)
      values (owner_id, category, 'expense', 10, 'weekly', current_date, current_date)
      returning id into other_schedule;
    insert into public.savings_goals (user_id, name, target_amount)
      values (owner_id, 'Travel', 500) returning id into goal;
    if owner_id = user_a then goal_a := goal; else goal_b := goal; end if;
    insert into public.savings_contributions (user_id, goal_id, amount, contribution_date)
      values (owner_id, goal, 600.25, current_date);

    if owner_id = user_a then food_a := category; else food_b := category; end if;
  end loop;

  perform set_config('request.jwt.claim.sub', user_a::text, true);
  foreach table_name in array array['categories', 'transactions', 'budgets', 'recurring_transactions', 'savings_goals'] loop
    execute format('select count(*) from public.%I', table_name) into affected;
    if affected <> 1 then raise exception 'Expected one visible row in %', table_name; end if;

    editable_column := case when table_name = 'savings_goals' then 'name' else 'id' end;
    execute format('update public.%I set %I = %I where user_id = $1', table_name, editable_column, editable_column) using user_a;
    get diagnostics affected = row_count;
    if affected <> 1 then raise exception 'Cannot update own %', table_name; end if;

    begin
      execute format('update public.%I set user_id = $1 where user_id = $2', table_name) using user_b, user_a;
      raise exception 'Transferred ownership of %', table_name;
    exception when insufficient_privilege then null;
    end;

    execute format('select count(*) from public.%I where user_id = $1', table_name) into affected using user_b;
    if affected <> 0 then raise exception 'Can read another user''s %', table_name; end if;

    execute format('update public.%I set %I = %I where user_id = $1', table_name, editable_column, editable_column) using user_b;
    get diagnostics affected = row_count;
    if affected <> 0 then raise exception 'Can update another user''s %', table_name; end if;

    execute format('delete from public.%I where user_id = $1', table_name) using user_b;
    get diagnostics affected = row_count;
    if affected <> 0 then raise exception 'Can delete another user''s %', table_name; end if;
  end loop;

  -- Catch only the expected database error. Unexpected success fails the test.
  begin
    insert into public.categories (user_id, name, type) values (user_b, 'Other', 'expense');
    raise exception 'Inserted a category for another user';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.transactions (user_id, category_id, type, amount, transaction_date)
      values (user_b, food_b, 'expense', 10, current_date);
    raise exception 'Inserted a transaction for another user';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.budgets (user_id, amount, month, year) values (user_b, 100, 2, 2026);
    raise exception 'Inserted a budget for another user';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.recurring_transactions
      (user_id, category_id, type, amount, frequency, start_date, next_run_date)
      values (user_b, food_b, 'expense', 10, 'daily', current_date, current_date);
    raise exception 'Inserted a recurring transaction for another user';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.savings_goals (user_id, name, target_amount) values (user_b, 'Invalid', 1);
    raise exception 'Inserted a goal for another user';
  exception when insufficient_privilege then null;
  end;

  foreach invalid_name in array array['', '   ', E'\t\n'] loop
    begin
      update public.categories set name = invalid_name where user_id = user_a;
      raise exception 'Accepted blank category name';
    exception when check_violation then null;
    end;
    begin
      update public.savings_goals set name = invalid_name where user_id = user_a;
      raise exception 'Accepted blank savings goal name';
    exception when check_violation then null;
    end;
  end loop;

  foreach invalid_year in array array[1899, 2101] loop
    begin
      update public.budgets set year = invalid_year where user_id = user_a;
      raise exception 'Accepted invalid budget year %', invalid_year;
    exception when check_violation then null;
    end;
  end loop;
  insert into public.budgets (user_id, amount, month, year)
    values (user_a, 100, 1, 1900), (user_a, 100, 1, 2100);
  begin
    update public.recurring_transactions set next_run_date = start_date - 1 where user_id = user_a;
    raise exception 'Accepted next run before start date';
  exception when check_violation then null;
  end;
  begin
    update public.recurring_transactions set end_date = start_date - 1 where user_id = user_a;
    raise exception 'Accepted end date before start date';
  exception when check_violation then null;
  end;
  begin
    insert into public.categories (user_id, name, type) values (user_a, 'Invalid', 'transfer');
    raise exception 'Accepted invalid category type';
  exception when check_violation then null;
  end;
  begin
    insert into public.categories (user_id, name, type) values (user_a, 'Food', 'expense');
    raise exception 'Accepted duplicate expense category';
  exception when unique_violation then null;
  end;
  begin
    delete from public.categories where id = food_a;
    raise exception 'Deleted a referenced category';
  exception when foreign_key_violation then null;
  end;

  -- A repeat setup must not change the existing category, even with different defaults.
  update public.categories set icon = 'Bag', color = '#123456' where id = food_a;
  insert into public.categories (user_id, name, type, icon, color)
    values (user_a, 'Food', 'expense', 'Utensils', '#ea580c')
    on conflict (user_id, type, name) do nothing;
  if not exists (select 1 from public.categories where id = food_a and icon = 'Bag' and color = '#123456') then
    raise exception 'Category setup replaced customizations';
  end if;
  insert into public.categories (user_id, name, type) values (user_a, 'Food', 'income');
  update public.categories set name = 'Food allowance' where name = 'Food' and type = 'income';
  delete from public.categories where name = 'Food allowance' and type = 'income';
  if not found then raise exception 'Failed to rename and delete an unused category'; end if;

  foreach invalid_amount in array array[0, -1, 'NaN'::numeric] loop
    begin
      update public.transactions set amount = invalid_amount where user_id = user_a;
      raise exception 'Accepted invalid transaction amount %', invalid_amount;
    exception when check_violation then null;
    end;
  end loop;
  begin
    update public.transactions set category_id = food_b where user_id = user_a;
    raise exception 'Accepted another user''s category';
  exception when foreign_key_violation then null;
  end;
  begin
    update public.transactions set type = 'income' where user_id = user_a;
    raise exception 'Accepted a transaction type mismatch';
  exception when foreign_key_violation then null;
  end;
  begin
    update public.recurring_transactions set category_id = food_b where user_id = user_a;
    raise exception 'Accepted another user''s recurring category';
  exception when foreign_key_violation then null;
  end;
  begin
    update public.recurring_transactions set type = 'income' where user_id = user_a;
    raise exception 'Accepted a recurring type mismatch';
  exception when foreign_key_violation then null;
  end;

  insert into public.categories (user_id, name, type) values (user_a, 'Salary', 'income') returning id into salary;
  insert into public.budgets (user_id, category_id, amount, month, year) values (user_a, food_a, 50, 1, 2026);
  begin
    insert into public.budgets (user_id, amount, month, year) values (user_a, 200, 1, 2026);
    raise exception 'Accepted duplicate overall budget';
  exception when unique_violation then null;
  end;
  begin
    insert into public.budgets (user_id, category_id, amount, month, year) values (user_a, food_a, 10, 1, 2026);
    raise exception 'Accepted duplicate category budget';
  exception when unique_violation then null;
  end;
  begin
    insert into public.budgets (user_id, category_id, amount, month, year) values (user_a, salary, 10, 1, 2026);
    raise exception 'Accepted income category for budget';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.budgets (user_id, category_id, amount, month, year) values (user_a, food_b, 10, 1, 2026);
    raise exception 'Accepted another user''s budget category';
  exception when foreign_key_violation then null;
  end;

  if (select count(*) from public.savings_contributions) <> 1 then
    raise exception 'Expected only own contribution';
  end if;
  select id into strict deposit_id from public.savings_contributions where goal_id = goal_a;
  insert into public.savings_contributions (user_id, goal_id, amount, contribution_date)
    values (user_a, goal_a, -100.25, current_date);
  begin
    insert into public.savings_contributions (user_id, goal_id, amount, contribution_date)
      values (user_a, goal_b, 1, current_date);
    raise exception 'Accepted another user''s goal';
  exception when foreign_key_violation then null;
  end;
  begin
    insert into public.savings_contributions (user_id, goal_id, amount, contribution_date)
      values (user_b, goal_b, 1, current_date);
    raise exception 'Contributed as another user';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.savings_contributions (id, user_id, goal_id, amount, contribution_date)
      values (deposit_id, user_a, goal_a, 10, current_date);
    raise exception 'Accepted duplicate contribution';
  exception when unique_violation then null;
  end;
  foreach invalid_amount in array array[0, -500.01, 'NaN'::numeric] loop
    begin
      insert into public.savings_contributions (user_id, goal_id, amount, contribution_date)
        values (user_a, goal_a, invalid_amount, current_date);
      raise exception 'Accepted invalid contribution %', invalid_amount;
    exception when check_violation then null;
    end;
  end loop;
  begin
    update public.savings_goals set current_amount = 900 where id = goal_a;
    raise exception 'Allowed direct balance update';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.savings_goals (user_id, name, target_amount, current_amount)
      values (user_a, 'Invalid', 100, 90);
    raise exception 'Allowed initial balance without contributions';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.savings_contributions where id = deposit_id;
    raise exception 'Allowed contribution deletion';
  exception when insufficient_privilege then null;
  end;
  if (select current_amount from public.savings_goals where id = goal_a) is distinct from 500
    or (select sum(amount) from public.savings_contributions where goal_id = goal_a) is distinct from 500
    or (select count(*) from public.savings_contributions) <> 2 then
    raise exception 'Savings history and balance inconsistent';
  end if;

  begin
    perform public.record_recurring_transaction(other_schedule, current_date, '{}');
    raise exception 'Recorded another user''s recurrence';
  exception when no_data_found then null;
  end;

  insert into public.recurring_transactions
    (user_id, category_id, type, amount, description, frequency, start_date, next_run_date, end_date)
    values (user_a, food_a, 'expense', 25.50, 'Lunch', 'monthly', '2024-01-31', '2024-01-31', '2024-03-31')
    returning id into schedule_id;
  begin
    perform public.record_recurring_transaction(schedule_id, '2024-01-31', '{"amount":30}');
    raise exception 'Accepted stale confirmation';
  exception when no_data_found then null;
  end;
  recorded_id := public.record_recurring_transaction(schedule_id, '2024-01-31', '{"amount":25.5}');
  if not exists (select from public.transactions where id = recorded_id and user_id = user_a
    and transaction_date = '2024-01-31' and type = 'expense' and category_id = food_a
    and description = 'Lunch' and amount = 25.50) then
    raise exception 'Recorded incorrect expense';
  end if;
  begin
    perform public.record_recurring_transaction(schedule_id, '2024-01-31', '{}');
    raise exception 'Recorded the same occurrence twice';
  exception when no_data_found then null;
  end;
  perform public.record_recurring_transaction(schedule_id, '2024-02-29', '{}');
  perform public.record_recurring_transaction(schedule_id, '2024-03-31', '{}');
  if not exists (select from public.recurring_transactions where id = schedule_id and not is_active
    and next_run_date = '2024-03-31' and last_recorded_date = '2024-03-31') then
    raise exception 'Did not finish on the inclusive end date';
  end if;
  begin
    update public.recurring_transactions set is_active = true where id = schedule_id;
    raise exception 'Reactivated an already recorded occurrence';
  exception when check_violation then null;
  end;

  insert into public.recurring_transactions
    (user_id, category_id, type, amount, frequency, start_date, next_run_date)
    values (user_a, salary, 'income', 100, 'yearly', '2024-02-29', '2024-02-29')
    returning id into schedule_id;
  recorded_id := public.record_recurring_transaction(schedule_id, '2024-02-29', '{}');
  if not exists (select from public.transactions where id = recorded_id and type = 'income'
    and category_id = salary and amount = 100 and transaction_date = '2024-02-29')
    or not exists (select from public.recurring_transactions where id = schedule_id and next_run_date = '2025-02-28') then
    raise exception 'Incorrect yearly income recording';
  end if;

  -- Delete dependent rows before their categories.
  foreach table_name in array array['transactions', 'budgets', 'recurring_transactions', 'savings_goals', 'categories'] loop
    execute format('delete from public.%I where user_id = $1', table_name) using user_a;
    get diagnostics affected = row_count;
    if affected = 0 then raise exception 'Cannot delete own %', table_name; end if;
  end loop;
  if exists (select from public.savings_contributions) then
    raise exception 'Deleting a goal left orphan contributions';
  end if;
  insert into public.categories (user_id, name, type) values (user_a, 'Keep', 'income');
end;
$$;

reset role;
insert into auth.sessions (id, user_id)
values ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

set local role authenticated;
do $$
declare
  claims jsonb := '{"session_id":"cccccccc-cccc-4ccc-8ccc-cccccccccccc"}';
  seconds bigint := floor(extract(epoch from statement_timestamp()));
begin
  perform set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', true);
  perform set_config('request.jwt.claims', (claims || jsonb_build_object('amr', jsonb_build_array(
    jsonb_build_object('method', 'password', 'timestamp', seconds - 301)
  )))::text, true);
  begin
    perform public.delete_my_account('DELETE');
    raise exception 'Accepted stale login';
  exception when sqlstate 'PT401' then null;
  end;

  perform set_config('request.jwt.claims', (claims || jsonb_build_object('amr', jsonb_build_array(
    jsonb_build_object('method', 'password', 'timestamp', seconds)
  )))::text, true);
  begin
    perform public.delete_my_account(null);
    raise exception 'Accepted missing confirmation';
  exception when invalid_parameter_value then null;
  end;
  if public.delete_my_account('DELETE') is not true then
    raise exception 'Did not confirm successful deletion';
  end if;
end;
$$;

reset role;
do $$
declare
  table_name text;
  remaining integer;
begin
  if exists (select from auth.users where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
    or not exists (select from public.categories where user_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    or has_function_privilege('anon', 'public.delete_my_account(text)', 'execute') then
    raise exception 'Account deletion or access control failed';
  end if;
  foreach table_name in array array['categories', 'transactions', 'budgets', 'recurring_transactions',
                                    'savings_goals', 'savings_contributions'] loop
    execute format('select count(*) from public.%I where user_id = $1', table_name)
      into remaining using 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'::uuid;
    if remaining <> 0 then raise exception 'Deletion left records in %', table_name; end if;
  end loop;
end;
$$;

rollback;
