-- ===========================================================================
-- DeckMyCar — Supabase schema
-- ---------------------------------------------------------------------------
-- Run this in the Supabase SQL editor to create the production schema.
-- Nothing in the app assumes these tables exist until the env vars in
-- .env.example are filled in; see docs/SETUP.md.
--
-- Security model:
--   * Public (anon) role may READ published products and categories only.
--   * Customers may read their OWN orders, nothing else.
--   * Supplier cost, SKU and URL live in a separate table that the anon role
--     has no grant on at all, so supplier data cannot leak through the API
--     even if a query is written carelessly.
--   * Writes to orders go through a security-definer function, so a browser
--     cannot set its own prices or totals.
-- ===========================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Categories
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  slug         text primary key,
  name         text not null,
  name_ar      text not null,
  tagline      text,
  tagline_ar   text,
  image_url    text,
  sort_order   int  not null default 100,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Products (customer-visible fields only)
-- ---------------------------------------------------------------------------
create type stock_status as enum ('in_stock', 'low_stock', 'out_of_stock', 'preorder');
create type fitment_kind as enum ('universal', 'vehicle_specific', 'unspecified');

create table if not exists public.products (
  -- Text, not uuid, on purpose. A product's id in this catalogue is a
  -- meaningful string that already exists elsewhere: "dmc-0001" for a
  -- seeded product, "imp-<slug>" for an imported one. Those ids are
  -- written into orders placed before the move and into the importer's
  -- update-by-id. Reassigning them at migration time would orphan both.
  id                 text primary key,
  slug               text unique not null,
  name               text not null,
  name_ar            text,
  category_slug      text not null references public.categories (slug),
  brand              text not null,
  price_qar          numeric(10, 2) not null check (price_qar >= 0),
  -- Only ever set where the item genuinely sold at this price.
  compare_at_qar     numeric(10, 2) check (compare_at_qar is null or compare_at_qar > price_qar),
  short_description  text,
  short_description_ar text,
  description        text,
  features           jsonb not null default '[]'::jsonb,
  specs              jsonb not null default '[]'::jsonb,
  fitment_kind       fitment_kind not null default 'unspecified',
  fitment_note       text,
  fitment_vehicles   jsonb not null default '[]'::jsonb,
  images             jsonb not null default '[]'::jsonb,
  -- One .mp4 or .webm, shown first in the gallery. Null for most products.
  video              text,
  stock              stock_status not null default 'in_stock',
  featured           boolean not null default false,
  best_seller        boolean not null default false,
  -- Maintained by trigger from delivered order lines. Never written by hand.
  units_sold         int not null default 0,
  is_demo            boolean not null default false,
  published          boolean not null default true,
  -- Reviews from the supplier's listing, cached here rather than fetched
  -- per page view: a free CJ account allows one request a second. Not this
  -- shop's own customers, so the storefront shows them in their own section
  -- and never counts them into the shop's rating.
  supplier_reviews   jsonb not null default '[]'::jsonb,
  listed_at          timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists products_category_idx on public.products (category_slug);
create index if not exists products_published_idx on public.products (published) where published;
create index if not exists products_search_idx on public.products
  using gin (to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, '')));

-- ---------------------------------------------------------------------------
-- Supplier data — PRIVATE. No anon grant, ever.
-- ---------------------------------------------------------------------------
create table if not exists public.product_suppliers (
  product_id      text primary key references public.products (id) on delete cascade,
  supplier_name   text not null,
  supplier_sku    text not null,
  supplier_url    text,
  cost_qar        numeric(10, 2) not null check (cost_qar >= 0),
  lead_time_days  int,
  updated_at      timestamptz not null default now()
);

-- Margin is derived, never stored, so it can't drift from cost and price.
create or replace view public.product_margins as
select
  p.id                                                as product_id,
  p.slug,
  p.name,
  p.price_qar,
  s.cost_qar,
  (p.price_qar - s.cost_qar)                          as margin_qar,
  case when p.price_qar > 0
       then round(((p.price_qar - s.cost_qar) / p.price_qar) * 100, 1)
       else null end                                  as margin_percent
from public.products p
join public.product_suppliers s on s.product_id = p.id;

-- Without this the view runs with its creator's rights, and the anon role
-- can read supplier cost straight through it, past the deliberate absence
-- of a policy on product_suppliers. Verified: as anon, both the table and
-- this view return zero rows.
alter view public.product_margins set (security_invoker = on);

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table if not exists public.customers (
  id             uuid primary key default gen_random_uuid(),
  auth_user_id   uuid unique references auth.users (id) on delete set null,
  full_name      text not null,
  email          text not null,
  phone          text not null,
  default_address jsonb,
  created_at     timestamptz not null default now()
);

create unique index if not exists customers_email_idx on public.customers (lower(email));

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create type order_status as enum (
  'placed', 'confirmed', 'processing', 'shipped',
  'out_for_delivery', 'delivered', 'cancelled'
);
create type payment_method as enum ('cod', 'card', 'apple_pay');
create type payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type fulfilment_status as enum (
  'not_ordered', 'ordered_from_supplier', 'supplier_shipped', 'received', 'dispatched'
);

create table if not exists public.orders (
  id              uuid primary key default gen_random_uuid(),
  reference       text unique not null,
  customer_id     uuid references public.customers (id) on delete set null,
  address         jsonb not null,
  subtotal_qar    numeric(10, 2) not null,
  delivery_qar    numeric(10, 2) not null default 0,
  discount_qar    numeric(10, 2) not null default 0,
  cod_fee_qar     numeric(10, 2) not null default 0,
  tax_qar         numeric(10, 2) not null default 0,
  total_qar       numeric(10, 2) not null,
  payment_method  payment_method not null,
  payment_status  payment_status not null default 'pending',
  status          order_status not null default 'placed',
  fulfilment      fulfilment_status not null default 'not_ordered',
  discount_code   text,
  tracking_ref    text,
  notes           text,
  -- The order placed with the supplier to fulfil this one: their order id,
  -- status, what it costs us and which lines were not sent. Admin-only,
  -- like every other supplier field.
  supplier_order  jsonb,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists orders_customer_idx on public.orders (customer_id);
create index if not exists orders_status_idx on public.orders (status);

create table if not exists public.order_lines (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders (id) on delete cascade,
  product_id    text references public.products (id) on delete set null,
  name          text not null,
  slug          text not null,
  unit_price_qar numeric(10, 2) not null,
  quantity      int not null check (quantity > 0),
  line_total_qar numeric(10, 2) not null,
  -- Snapshot so fulfilment still works if the product is later edited.
  supplier_sku  text
);

create table if not exists public.order_events (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders (id) on delete cascade,
  status     order_status not null,
  note       text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Reviews — only ever created from a delivered order.
-- ---------------------------------------------------------------------------
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  text not null references public.products (id) on delete cascade,
  order_id    uuid references public.orders (id) on delete set null,
  author_name text not null,
  rating      int not null check (rating between 1 and 5),
  title       text,
  body        text,
  verified_purchase boolean not null default false,
  approved    boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists reviews_product_idx on public.reviews (product_id) where approved;

-- ---------------------------------------------------------------------------
-- Marketing
-- ---------------------------------------------------------------------------
create type discount_kind as enum ('percent', 'fixed', 'free_delivery');

create table if not exists public.discount_codes (
  code          text primary key,
  kind          discount_kind not null,
  value         numeric(10, 2) not null default 0,
  min_subtotal  numeric(10, 2) not null default 0,
  expires_at    timestamptz,
  usage_limit   int,
  times_used    int not null default 0,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.newsletter_subscribers (
  email         text primary key,
  locale        text not null default 'en',
  subscribed_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create table if not exists public.promo_banners (
  id         uuid primary key default gen_random_uuid(),
  headline   text not null,
  subhead    text,
  cta_label  text,
  cta_href   text,
  active     boolean not null default false,
  sort_order int not null default 100
);

-- ---------------------------------------------------------------------------
-- Store settings — a single row.
-- ---------------------------------------------------------------------------
create table if not exists public.store_settings (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Supplier credentials
--
-- CJ's access tokens last 180 days and their token endpoint allows one call
-- per second, so they are stored rather than re-fetched. No policy grants
-- any role access to this table: it is reachable only with the service role
-- key, which lives on the server and never reaches a browser.
-- ---------------------------------------------------------------------------
create table if not exists public.supplier_credentials (
  supplier   text primary key,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Admin roles
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  auth_user_id uuid primary key references auth.users (id) on delete cascade,
  role         text not null default 'admin' check (role in ('admin', 'staff')),
  created_at   timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where auth_user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------------
-- Keep units_sold honest: derived from delivered orders only.
-- ---------------------------------------------------------------------------
create or replace function public.recount_units_sold()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products p
  set units_sold = coalesce(sub.total, 0)
  from (
    select ol.product_id, sum(ol.quantity) as total
    from public.order_lines ol
    join public.orders o on o.id = ol.order_id
    where o.status = 'delivered'
    group by ol.product_id
  ) sub
  where p.id = sub.product_id;
  return null;
end;
$$;

-- A trigger function has no business being callable over the REST API.
revoke all on function public.recount_units_sold() from public, anon, authenticated;

drop trigger if exists orders_recount_units on public.orders;
create trigger orders_recount_units
after update of status on public.orders
for each statement
execute function public.recount_units_sold();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.categories            enable row level security;
alter table public.products              enable row level security;
alter table public.product_suppliers     enable row level security;
alter table public.customers             enable row level security;
alter table public.orders                enable row level security;
alter table public.order_lines           enable row level security;
alter table public.order_events          enable row level security;
alter table public.reviews               enable row level security;
alter table public.discount_codes        enable row level security;
alter table public.newsletter_subscribers enable row level security;
alter table public.promo_banners         enable row level security;
alter table public.store_settings        enable row level security;
alter table public.admin_users           enable row level security;
alter table public.supplier_credentials  enable row level security;

-- Public read of the catalogue.
create policy "categories readable" on public.categories
  for select using (true);

create policy "published products readable" on public.products
  for select using (published);

create policy "approved reviews readable" on public.reviews
  for select using (approved);

create policy "active banners readable" on public.promo_banners
  for select using (active);

create policy "settings readable" on public.store_settings
  for select using (true);

-- Supplier data: deliberately NO select policy for anon/authenticated.
-- Only the service role (which bypasses RLS) and admins can read it.
create policy "admins manage suppliers" on public.product_suppliers
  for all using (public.is_admin()) with check (public.is_admin());

-- Customers see only themselves.
create policy "customers see self" on public.customers
  for select using (auth_user_id = auth.uid() or public.is_admin());

create policy "customers update self" on public.customers
  for update using (auth_user_id = auth.uid()) with check (auth_user_id = auth.uid());

-- Orders: a customer reads their own; admins read all.
create policy "customers see own orders" on public.orders
  for select using (
    public.is_admin()
    or customer_id in (select id from public.customers where auth_user_id = auth.uid())
  );

create policy "customers see own order lines" on public.order_lines
  for select using (
    public.is_admin()
    or order_id in (
      select o.id from public.orders o
      join public.customers c on c.id = o.customer_id
      where c.auth_user_id = auth.uid()
    )
  );

create policy "customers see own order events" on public.order_events
  for select using (
    public.is_admin()
    or order_id in (
      select o.id from public.orders o
      join public.customers c on c.id = o.customer_id
      where c.auth_user_id = auth.uid()
    )
  );

-- Admin write access across the board.
create policy "admins manage products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage categories" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage orders" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage order lines" on public.order_lines
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage order events" on public.order_events
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage reviews" on public.reviews
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage discounts" on public.discount_codes
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage subscribers" on public.newsletter_subscribers
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage banners" on public.promo_banners
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins manage settings" on public.store_settings
  for all using (public.is_admin()) with check (public.is_admin());
create policy "admins read admin list" on public.admin_users
  for select using (public.is_admin());

-- Anyone may subscribe to the newsletter, but not read the list.
create policy "anyone may subscribe" on public.newsletter_subscribers
  for insert with check (true);

-- ---------------------------------------------------------------------------
-- Order placement. Prices are read from the products table server-side, so a
-- browser cannot dictate what anything costs.
-- ---------------------------------------------------------------------------
create or replace function public.place_order(
  p_address   jsonb,
  p_lines     jsonb,   -- [{ "product_id": text, "quantity": int }]
  p_payment   payment_method,
  p_discount  text default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order     public.orders;
  v_reference text;
  v_subtotal  numeric(10,2) := 0;
  v_line      jsonb;
  v_product   public.products;
  v_qty       int;
begin
  if jsonb_array_length(p_lines) = 0 then
    raise exception 'Order must contain at least one line';
  end if;

  v_reference := 'DMC-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 6));

  insert into public.orders (reference, address, subtotal_qar, total_qar, payment_method, discount_code)
  values (v_reference, p_address, 0, 0, p_payment, p_discount)
  returning * into v_order;

  for v_line in select * from jsonb_array_elements(p_lines)
  loop
    select * into v_product from public.products
      where id = (v_line ->> 'product_id') and published;
    if not found then
      raise exception 'Product % is not available', v_line ->> 'product_id';
    end if;
    if v_product.stock = 'out_of_stock' then
      raise exception 'Product % is out of stock', v_product.slug;
    end if;

    v_qty := greatest(1, least(99, (v_line ->> 'quantity')::int));

    -- A scalar subquery, so a product with no supplier row simply gets a
    -- null SKU. The previous right join could match the wrong supplier row
    -- when a product had none of its own.
    insert into public.order_lines
      (order_id, product_id, name, slug, unit_price_qar, quantity, line_total_qar, supplier_sku)
    values (
      v_order.id, v_product.id, v_product.name, v_product.slug,
      v_product.price_qar, v_qty, v_product.price_qar * v_qty,
      (select s.supplier_sku from public.product_suppliers s where s.product_id = v_product.id)
    );

    v_subtotal := v_subtotal + (v_product.price_qar * v_qty);
  end loop;

  update public.orders
     set subtotal_qar = v_subtotal,
         total_qar    = v_subtotal + delivery_qar + cod_fee_qar + tax_qar - discount_qar
   where id = v_order.id
   returning * into v_order;

  insert into public.order_events (order_id, status, note)
  values (v_order.id, 'placed', 'Order received');

  -- Count the use, so a code's usage_limit is enforced against real orders.
  if p_discount is not null then
    update public.discount_codes
       set times_used = times_used + 1
     where lower(code) = lower(p_discount);
  end if;

  return v_order;
end;
$$;

-- Counting a discount's use by reading then writing loses one of two
-- orders that land together, and a usage_limit that undercounts is a
-- limit that does not hold.
create or replace function public.increment_discount_use(p_code text)
returns void
language sql
security definer
set search_path = public
as $$
  update public.discount_codes
     set times_used = times_used + 1
   where lower(code) = lower(p_code);
$$;

revoke all on function public.increment_discount_use(text) from public, anon, authenticated;

revoke all on function public.place_order(jsonb, jsonb, payment_method, text) from public;
grant execute on function public.place_order(jsonb, jsonb, payment_method, text) to anon, authenticated;
