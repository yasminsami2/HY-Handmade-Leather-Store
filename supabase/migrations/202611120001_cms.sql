create extension if not exists pgcrypto;

create table if not exists public.cms_admins (
  email text primary key,
  user_id uuid unique references auth.users(id) on delete cascade
);

insert into public.cms_admins (email)
values ('hyhandemade@gmail.com')
on conflict (email) do nothing;

create or replace function public.is_cms_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.cms_admins
    where user_id = auth.uid()
      and lower(email) = lower(auth.jwt() ->> 'email')
  );
$$;

create or replace function public.claim_cms_admin()
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  affected_rows integer;
begin
  update public.cms_admins
  set user_id = auth.uid()
  where lower(email) = lower(auth.jwt() ->> 'email')
    and (user_id is null or user_id = auth.uid());
  get diagnostics affected_rows = row_count;
  return affected_rows > 0;
end;
$$;

revoke all on function public.is_cms_admin() from public, anon;
revoke all on function public.claim_cms_admin() from public, anon;
grant execute on function public.is_cms_admin() to anon, authenticated;
grant execute on function public.claim_cms_admin() to authenticated;

create table if not exists public.products (
  id text primary key,
  name text not null,
  slug text not null unique,
  category text not null,
  description text not null default '',
  leather_type text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  discount_price numeric(12, 2) check (discount_price is null or discount_price >= 0),
  images text[] not null default '{}',
  colors jsonb not null default '[]'::jsonb,
  sizes text[] not null default '{}',
  sku text not null,
  stock integer not null default 0 check (stock >= 0),
  featured boolean not null default false,
  best_seller boolean not null default false,
  new_arrival boolean not null default false,
  published boolean not null default false,
  specifications jsonb not null default '[]'::jsonb,
  video_urls text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  slug text primary key,
  name text not null,
  description text not null default '',
  image text not null default '',
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.collections (
  slug text primary key,
  name text not null,
  description text not null default '',
  category_slugs text[] not null default '{}',
  image text not null default '',
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.site_content (
  content_key text primary key,
  content jsonb not null default '{}'::jsonb,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.cms_media (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  public_url text not null,
  file_name text not null,
  media_type text not null check (media_type in ('image', 'video')),
  mime_type text not null,
  file_size bigint not null check (file_size > 0),
  created_at timestamptz not null default now()
);

alter table public.cms_admins enable row level security;
alter table public.products enable row level security;
alter table public.categories enable row level security;
alter table public.collections enable row level security;
alter table public.site_content enable row level security;
alter table public.cms_media enable row level security;

drop policy if exists "Admin can read own CMS membership" on public.cms_admins;
create policy "Admin can read own CMS membership" on public.cms_admins
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Public can read published products" on public.products;
create policy "Public can read published products" on public.products
  for select to anon, authenticated using (published or public.is_cms_admin());
drop policy if exists "Admin can manage products" on public.products;
create policy "Admin can manage products" on public.products
  for all to authenticated using (public.is_cms_admin()) with check (public.is_cms_admin());

drop policy if exists "Public can read published categories" on public.categories;
create policy "Public can read published categories" on public.categories
  for select to anon, authenticated using (published or public.is_cms_admin());
drop policy if exists "Admin can manage categories" on public.categories;
create policy "Admin can manage categories" on public.categories
  for all to authenticated using (public.is_cms_admin()) with check (public.is_cms_admin());

drop policy if exists "Public can read published collections" on public.collections;
create policy "Public can read published collections" on public.collections
  for select to anon, authenticated using (published or public.is_cms_admin());
drop policy if exists "Admin can manage collections" on public.collections;
create policy "Admin can manage collections" on public.collections
  for all to authenticated using (public.is_cms_admin()) with check (public.is_cms_admin());

drop policy if exists "Public can read published content" on public.site_content;
create policy "Public can read published content" on public.site_content
  for select to anon, authenticated using (published or public.is_cms_admin());
drop policy if exists "Admin can manage site content" on public.site_content;
create policy "Admin can manage site content" on public.site_content
  for all to authenticated using (public.is_cms_admin()) with check (public.is_cms_admin());

drop policy if exists "Admin can manage media records" on public.cms_media;
create policy "Admin can manage media records" on public.cms_media
  for all to authenticated using (public.is_cms_admin()) with check (public.is_cms_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'cms-media',
  'cms-media',
  true,
  104857600,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read CMS media" on storage.objects;
create policy "Public can read CMS media" on storage.objects
  for select to anon, authenticated using (bucket_id = 'cms-media');
drop policy if exists "Admin can upload CMS media" on storage.objects;
create policy "Admin can upload CMS media" on storage.objects
  for insert to authenticated with check (bucket_id = 'cms-media' and public.is_cms_admin());
drop policy if exists "Admin can update CMS media" on storage.objects;
create policy "Admin can update CMS media" on storage.objects
  for update to authenticated using (bucket_id = 'cms-media' and public.is_cms_admin())
  with check (bucket_id = 'cms-media' and public.is_cms_admin());
drop policy if exists "Admin can delete CMS media" on storage.objects;
create policy "Admin can delete CMS media" on storage.objects
  for delete to authenticated using (bucket_id = 'cms-media' and public.is_cms_admin());

grant select on public.products, public.categories, public.collections, public.site_content to anon, authenticated;
grant insert, update, delete on public.products, public.categories, public.collections, public.site_content to authenticated;
grant select on public.cms_admins to authenticated;
grant select, insert, update, delete on public.cms_media to authenticated;
