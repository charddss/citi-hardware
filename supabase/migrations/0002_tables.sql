-- 0002: core tables
-- Idempotent: uses "create table if not exists".

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text not null default '',
  role public.user_role not null default 'customer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  brand text not null default '',
  category_id uuid references public.categories(id) on delete restrict,
  image_url text not null default '',
  unit text not null default 'piece',
  price numeric(12,2) not null check (price >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  is_sample boolean not null default false,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null unique references public.products(id) on delete cascade,
  physical_stock integer not null default 0 check (physical_stock >= 0),
  allocated_stock integer not null default 0 check (allocated_stock >= 0),
  updated_at timestamptz not null default now(),
  constraint inventory_allocated_lte_physical check (allocated_stock <= physical_stock)
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete restrict,
  movement_type public.movement_type not null,
  quantity integer not null check (quantity > 0),
  previous_stock integer not null,
  new_stock integer not null,
  previous_allocated integer not null default 0,
  new_allocated integer not null default 0,
  reference_type text not null default '',
  reference_id text not null default '',
  notes text not null default '',
  performed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  quotation_number text not null unique,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  status public.quotation_status not null default 'pending',
  customer_notes text not null default '',
  administrator_notes text not null default '',
  customer_name text not null default '',
  customer_email text not null default '',
  customer_phone text not null default '',
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  total_amount numeric(12,2) not null default 0 check (total_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz
);

create table if not exists public.quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references public.quotations(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name text not null default '',
  quantity integer not null check (quantity > 0),
  quoted_unit_price numeric(12,2) not null check (quoted_unit_price >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0)
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  reservation_number text not null unique,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  status public.reservation_status not null default 'pending',
  customer_notes text not null default '',
  administrator_notes text not null default '',
  pickup_instructions text not null default '',
  customer_name text not null default '',
  customer_email text not null default '',
  customer_phone text not null default '',
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  expires_at timestamptz,
  ready_for_pickup_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz
);

create table if not exists public.reservation_items (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  product_name_snapshot text not null,
  quantity integer not null check (quantity > 0),
  unit_price_snapshot numeric(12,2) not null check (unit_price_snapshot >= 0),
  subtotal numeric(12,2) not null check (subtotal >= 0)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.settings (
  key text primary key,
  value text not null default '',
  description text not null default '',
  updated_at timestamptz not null default now()
);
