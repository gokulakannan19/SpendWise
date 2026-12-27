create function public.delete_my_account(confirmation text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  claims jsonb := auth.jwt();
  current_seconds bigint := floor(extract(epoch from statement_timestamp()));
begin
  if confirmation is distinct from 'DELETE' then
    raise exception 'Deletion confirmation required' using errcode = '22023';
  end if;

  -- A renewed token has a new issue time, but is not a new password login.
  if owner_id is null or not exists (
    select from jsonb_array_elements(claims -> 'amr') as method
    where method ->> 'method' = 'password'
      and (method ->> 'timestamp')::bigint between current_seconds - 300 and current_seconds
  ) or not exists (
    select from auth.sessions
    where user_id = owner_id and id = (claims ->> 'session_id')::uuid
  ) then
    raise exception 'Recent password login required' using errcode = 'PT401';
  end if;

  -- All six SpendWise tables cascade from auth.users in this same transaction.
  delete from auth.users where id = owner_id;
  if not found then
    raise exception 'Account not found' using errcode = 'P0002';
  end if;
  return true;
end;
$$;

revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
