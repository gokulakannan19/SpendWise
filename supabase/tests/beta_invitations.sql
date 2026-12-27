-- Run as postgres on disposable staging after the migration.
begin;

insert into public.beta_invitations (email, expires_at, is_active) values
  (E'\t Beta@Example.invalid ', null, true),
  ('future@example.invalid', now() + interval '1 day', true),
  ('expired@example.invalid', now(), true),
  ('inactive@example.invalid', null, false);

do $$
declare
  client_role text;
begin
  begin
    insert into public.beta_invitations (email) values ('beta@example.invalid');
    raise exception 'Normalized duplicate accepted';
  exception when unique_violation then
    null;
  end;

  foreach client_role in array array['anon', 'authenticated', 'service_role'] loop
    if has_any_column_privilege(client_role, 'public.beta_invitations', 'SELECT, INSERT, UPDATE')
      or has_table_privilege(client_role, 'public.beta_invitations', 'DELETE, TRUNCATE')
      or has_function_privilege(client_role, 'public.before_user_created(jsonb)', 'EXECUTE') then
      raise exception 'Unexpected invitation privileges for %', client_role;
    end if;
  end loop;
end;
$$;

set local role supabase_auth_admin;

do $$
declare
  event jsonb;
  denial constant jsonb := '{"error":{"http_code":403,"message":"Registration is currently limited to invited beta users."}}';
begin
  if public.before_user_created('{"user":{"email":" BETA@example.INVALID "}}') is distinct from '{}'::jsonb
    or public.before_user_created('{"user":{"email":"future@example.invalid"}}') is distinct from '{}'::jsonb then
    raise exception 'Valid invitation rejected';
  end if;

  for event in select value from jsonb_array_elements('[
    {},
    {"user":{"email":" "}},
    {"user":{"email":"missing@example.invalid","user_metadata":{"email":"beta@example.invalid"}}},
    {"user":{"email":"expired@example.invalid"}},
    {"user":{"email":"inactive@example.invalid"}}
  ]') loop
    if public.before_user_created(event) is distinct from denial then
      raise exception 'Expected uniform signup denial';
    end if;
  end loop;
end;
$$;

rollback;
