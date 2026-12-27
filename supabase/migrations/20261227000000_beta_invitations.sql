create table public.beta_invitations (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email <> ''),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  is_active boolean not null default true
);

alter table public.beta_invitations enable row level security;
revoke all on public.beta_invitations from public, anon, authenticated, service_role, supabase_auth_admin;

create function public.normalize_beta_invitation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.email := lower(regexp_replace(new.email, '^[[:space:]]+|[[:space:]]+$', '', 'g'));
  return new;
end;
$$;

revoke execute on function public.normalize_beta_invitation()
  from public, anon, authenticated, service_role, supabase_auth_admin;

create trigger normalize_beta_invitation
before insert or update of email on public.beta_invitations
for each row execute function public.normalize_beta_invitation();

grant usage on schema public to supabase_auth_admin;
grant select (email) on public.beta_invitations to supabase_auth_admin;

create policy "Auth can read eligible invitations"
on public.beta_invitations for select to supabase_auth_admin
using (is_active and (expires_at is null or expires_at > statement_timestamp()));

create function public.before_user_created(event jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  signup_email text := lower(regexp_replace(event #>> '{user,email}', '^[[:space:]]+|[[:space:]]+$', '', 'g'));
begin
  -- Never approve if the caller bypasses the eligibility policy.
  if row_security_active('public.beta_invitations'::regclass)
    and exists (select 1 from public.beta_invitations where email = signup_email) then
    return '{}'::jsonb;
  end if;

  return '{"error":{"http_code":403,"message":"Registration is currently limited to invited beta users."}}'::jsonb;
end;
$$;

revoke execute on function public.before_user_created(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.before_user_created(jsonb) to supabase_auth_admin;
