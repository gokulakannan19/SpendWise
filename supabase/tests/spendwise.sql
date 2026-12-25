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
  table_name text;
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
      values (owner_id, category, 'expense', 10, 'weekly', current_date, current_date);
    insert into public.savings_goals (user_id, name, target_amount)
      values (owner_id, 'Travel', 500);

    if owner_id = user_a then food_a := category; else food_b := category; end if;
  end loop;

  perform set_config('request.jwt.claim.sub', user_a::text, true);
  foreach table_name in array array['categories', 'transactions', 'budgets', 'recurring_transactions', 'savings_goals'] loop
    execute format('select count(*) from public.%I', table_name) into affected;
    if affected <> 1 then raise exception 'Expected one visible row in %', table_name; end if;

    execute format('update public.%I set id = id where user_id = $1', table_name) using user_a;
    get diagnostics affected = row_count;
    if affected <> 1 then raise exception 'Cannot update own %', table_name; end if;

    begin
      execute format('update public.%I set user_id = $1 where user_id = $2', table_name) using user_b, user_a;
      raise exception 'Transferred ownership of %', table_name;
    exception when insufficient_privilege then null;
    end;

    execute format('select count(*) from public.%I where user_id = $1', table_name) into affected using user_b;
    if affected <> 0 then raise exception 'Can read another user''s %', table_name; end if;

    execute format('update public.%I set id = id where user_id = $1', table_name) using user_b;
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

  -- Delete dependent rows before their categories.
  foreach table_name in array array['transactions', 'budgets', 'recurring_transactions', 'savings_goals', 'categories'] loop
    execute format('delete from public.%I where user_id = $1', table_name) using user_a;
    get diagnostics affected = row_count;
    if affected = 0 then raise exception 'Cannot delete own %', table_name; end if;
  end loop;
end;
$$;

rollback;
