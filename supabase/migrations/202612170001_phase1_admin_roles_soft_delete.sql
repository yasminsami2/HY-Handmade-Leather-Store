begin;

-- Admin roles are assigned to authenticated user IDs by a trusted operator.
-- Public sign-up and access to CMS_ADMIN_EMAIL do not create an admin role.
create table if not exists public.cms_admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role = 'admin'),
  created_at timestamptz not null default now()
);

alter table public.cms_admin_roles enable row level security;
revoke all on public.cms_admin_roles from public, anon, authenticated;
grant select on public.cms_admin_roles to authenticated;

drop policy if exists "Admin users can read own role" on public.cms_admin_roles;
create policy "Admin users can read own role" on public.cms_admin_roles
  for select to authenticated using (user_id = auth.uid());

-- Preserve previously linked administrators, but do not promote unclaimed email allowlist rows.
insert into public.cms_admin_roles (user_id, role)
select user_id, 'admin'
from public.cms_admins
where user_id is not null
on conflict (user_id) do nothing;

create or replace function public.is_cms_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.cms_admin_roles
    where user_id = auth.uid()
      and role = 'admin'
  );
$$;

revoke all on function public.is_cms_admin() from public, anon;
grant execute on function public.is_cms_admin() to anon, authenticated;

drop function if exists public.claim_cms_admin();

alter table public.products
  add column if not exists deleted_at timestamptz;

comment on table public.cms_admin_roles is
  'Admin membership. Grant roles to auth.users IDs using a trusted Supabase operator; authenticated users cannot assign roles.';

comment on column public.products.deleted_at is
  'Soft deletion timestamp. Product rows are retained so existing references remain valid.';

commit;
