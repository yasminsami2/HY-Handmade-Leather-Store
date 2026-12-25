begin;

alter table public.categories
  add column if not exists display_order integer not null default 0;

with preferred(slug, display_order) as (
  values
    ('womens-bags', 0),
    ('tote-bags', 1),
    ('crossbody-bags', 2),
    ('mens-wallets', 3),
    ('womens-wallets', 4),
    ('leather-belts', 5),
    ('card-holders', 6),
    ('laptop-sleeves', 7),
    ('passport-holders', 8),
    ('accessories', 9),
    ('custom-products', 10)
)
update public.categories as category
set display_order = preferred.display_order
from preferred
where category.slug = preferred.slug;

with remaining as (
  select slug, row_number() over (order by name, slug) + 10 as display_order
  from public.categories
  where slug not in (
    'womens-bags', 'tote-bags', 'crossbody-bags', 'mens-wallets', 'womens-wallets',
    'leather-belts', 'card-holders', 'laptop-sleeves', 'passport-holders', 'accessories', 'custom-products'
  )
)
update public.categories as category
set display_order = remaining.display_order
from remaining
where category.slug = remaining.slug;

create index if not exists categories_display_order_idx
  on public.categories (display_order, name);

create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(12, 2) not null check (discount_value > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (discount_type <> 'percentage' or discount_value <= 100)
);

create table if not exists public.offer_products (
  offer_id uuid not null references public.offers(id) on delete cascade,
  product_id text not null references public.products(id) on delete restrict,
  primary key (offer_id, product_id)
);

create index if not exists offer_products_product_id_idx
  on public.offer_products (product_id);
create index if not exists offers_schedule_idx
  on public.offers (enabled, starts_at, ends_at);

alter table public.offers enable row level security;
alter table public.offer_products enable row level security;

drop policy if exists "Public can read offer schedules" on public.offers;
create policy "Public can read offer schedules" on public.offers
  for select to anon, authenticated using (true);
drop policy if exists "Admin roles can manage offers" on public.offers;
create policy "Admin roles can manage offers" on public.offers
  for all to authenticated using (public.is_cms_admin()) with check (public.is_cms_admin());

drop policy if exists "Public can read offer products" on public.offer_products;
create policy "Public can read offer products" on public.offer_products
  for select to anon, authenticated using (true);
drop policy if exists "Admin roles can manage offer products" on public.offer_products;
create policy "Admin roles can manage offer products" on public.offer_products
  for all to authenticated using (public.is_cms_admin()) with check (public.is_cms_admin());

grant select on public.offers, public.offer_products to anon, authenticated;
grant insert, update, delete on public.offers, public.offer_products to authenticated;

create or replace function public.save_admin_offer(
  p_id uuid,
  p_name text,
  p_discount_type text,
  p_discount_value numeric,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_enabled boolean,
  p_product_ids text[]
)
returns uuid
language plpgsql
security invoker
set search_path = public, auth
as $$
declare
  v_product_count integer;
  v_offer_id uuid;
begin
  if not public.is_cms_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) not between 1 and 120 then
    raise exception 'Offer name must be between 1 and 120 characters.' using errcode = '22023';
  end if;
  if p_discount_type not in ('percentage', 'fixed') or p_discount_value <= 0 then
    raise exception 'Choose a valid discount type and amount.' using errcode = '22023';
  end if;
  if p_discount_type = 'percentage' and p_discount_value > 100 then
    raise exception 'Percentage discounts cannot exceed 100%%.' using errcode = '22023';
  end if;
  if p_ends_at <= p_starts_at then
    raise exception 'The end time must be after the start time.' using errcode = '22023';
  end if;
  if coalesce(cardinality(p_product_ids), 0) = 0 or cardinality(p_product_ids) > 200 then
    raise exception 'Select between 1 and 200 products.' using errcode = '22023';
  end if;
  if (select count(distinct chosen.product_id) from unnest(p_product_ids) as chosen(product_id)) <> cardinality(p_product_ids) then
    raise exception 'Select each product only once.' using errcode = '22023';
  end if;

  select count(*) into v_product_count
  from public.products
  where id = any(p_product_ids) and deleted_at is null;
  if v_product_count <> cardinality(p_product_ids) then
    raise exception 'One or more selected products are unavailable.' using errcode = 'P0002';
  end if;
  if p_discount_type = 'fixed' and exists (
    select 1 from public.products
    where id = any(p_product_ids) and deleted_at is null and price <= p_discount_value
  ) then
    raise exception 'A fixed discount must be lower than each selected product price.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(8246117, 1);
  if p_enabled and exists (
    select 1
    from public.offers as other_offer
    join public.offer_products as assignment on assignment.offer_id = other_offer.id
    where other_offer.enabled
      and other_offer.id <> p_id
      and other_offer.starts_at < p_ends_at
      and other_offer.ends_at > p_starts_at
      and assignment.product_id = any(p_product_ids)
  ) then
    raise exception 'These products already have an enabled offer during part of this time range.' using errcode = '23P01';
  end if;

  insert into public.offers (id, name, discount_type, discount_value, starts_at, ends_at, enabled, updated_at)
  values (p_id, trim(p_name), p_discount_type, p_discount_value, p_starts_at, p_ends_at, p_enabled, now())
  on conflict (id) do update set
    name = excluded.name,
    discount_type = excluded.discount_type,
    discount_value = excluded.discount_value,
    starts_at = excluded.starts_at,
    ends_at = excluded.ends_at,
    enabled = excluded.enabled,
    updated_at = now()
  returning id into v_offer_id;

  delete from public.offer_products where offer_id = v_offer_id;
  insert into public.offer_products (offer_id, product_id)
  select v_offer_id, chosen.product_id from unnest(p_product_ids) as chosen(product_id);
  return v_offer_id;
end;
$$;

revoke all on function public.save_admin_offer(uuid, text, text, numeric, timestamptz, timestamptz, boolean, text[]) from public, anon;
grant execute on function public.save_admin_offer(uuid, text, text, numeric, timestamptz, timestamptz, boolean, text[]) to authenticated;

comment on table public.offers is
  'Scheduled percentage or fixed EGP discounts. Active status is computed from starts_at and ends_at at read time.';

commit;
