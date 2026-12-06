-- 0001: skema inti Apotik Lumen (PRD §5.4)
create extension if not exists pgcrypto;

-- ---------- enums ----------
create type user_role       as enum ('CUSTOMER','PEGAWAI','KURIR','ADMIN');
create type drug_class      as enum ('BEBAS','BEBAS_TERBATAS','KERAS','NON_OBAT');
create type payment_method  as enum ('SIMULATED','COD','TRANSFER');
create type payment_status  as enum ('UNPAID','PENDING_CONFIRMATION','PAID','REFUNDED');
create type rx_status       as enum ('NOT_REQUIRED','PENDING','APPROVED','REJECTED');
create type order_status    as enum ('PENDING_PAYMENT','AWAITING_REVIEW','PROCESSING','PACKED',
  'ASSIGNED','PICKED_UP','ON_DELIVERY','DELIVERED','DELIVERY_FAILED','CANCELLED');
create type movement_type   as enum ('INBOUND','SALE','CANCEL_RETURN','OPNAME_ADJUST','MANUAL_ADJUST','EXPIRED_WRITEOFF');
create type opname_status   as enum ('DRAFT','PENDING_APPROVAL','APPLIED','REJECTED');

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  phone text,
  role user_role not null default 'CUSTOMER',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  recipient text not null,
  phone text not null,
  street text not null,
  district text not null,
  city text not null,
  postal_code text not null,
  notes text,
  is_default boolean not null default false
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  slug text unique not null
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  name text not null,
  slug text unique not null,
  description text not null,
  composition text,
  dosage text,
  warning text,
  manufacturer text,
  drug_class drug_class not null,
  requires_rx boolean not null default false,
  price integer not null check (price >= 0),
  cost_price integer check (cost_price >= 0),
  unit text not null,
  reorder_level integer not null default 10,
  is_active boolean not null default true,
  category_id uuid not null references public.categories(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rx_matches_class check (requires_rx = (drug_class = 'KERAS'))
);
create index products_category_idx on public.products(category_id);
create index products_active_idx on public.products(is_active);
create index products_name_idx on public.products(name);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  sort_order int not null default 0,
  is_primary boolean not null default false
);
create unique index one_primary_image on public.product_images(product_id) where is_primary;

create table public.stock_batches (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  batch_no text not null,
  quantity int not null check (quantity >= 0),
  expiry_date date not null,
  received_at timestamptz not null default now(),
  unique (product_id, batch_no)
);
create index stock_batches_product_expiry_idx on public.stock_batches(product_id, expiry_date);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id),
  batch_id uuid references public.stock_batches(id),
  type movement_type not null,
  qty_change int not null,
  ref_type text,
  ref_id uuid,
  note text,
  actor_id uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index stock_movements_product_idx on public.stock_movements(product_id, created_at desc);
create index stock_movements_created_idx on public.stock_movements(created_at desc);

create table public.cart_items (
  user_id uuid references public.profiles(id) on delete cascade,
  product_id uuid references public.products(id),
  qty int not null check (qty > 0),
  primary key (user_id, product_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  customer_id uuid not null references public.profiles(id),
  courier_id uuid references public.profiles(id),
  address_snapshot jsonb not null,
  subtotal int not null,
  shipping_fee int not null,
  discount int not null default 0,
  total int not null,
  status order_status not null default 'PENDING_PAYMENT',
  payment_method payment_method not null,
  payment_status payment_status not null default 'UNPAID',
  payment_proof_path text,
  rx_status rx_status not null default 'NOT_REQUIRED',
  rx_file_path text,
  rx_reject_reason text,
  cancel_reason text,
  fail_reason text,
  proof_photo_path text,
  received_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_customer_idx on public.orders(customer_id, created_at desc);
create index orders_courier_idx on public.orders(courier_id, status);
create index orders_status_idx on public.orders(status, created_at);
create index orders_created_idx on public.orders(created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  name_snapshot text not null,
  price_snapshot int not null,
  qty int not null check (qty > 0),
  allocations jsonb not null
);
create index order_items_order_idx on public.order_items(order_id);
create index order_items_product_idx on public.order_items(product_id);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status order_status not null,
  note text,
  actor_id uuid references public.profiles(id),
  actor_role user_role,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events(order_id, created_at);

create table public.opname_sessions (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  status opname_status not null default 'DRAFT',
  scope jsonb not null,
  note text,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  total_abs_diff_value int,
  approved_by uuid references public.profiles(id),
  approved_at timestamptz,
  reject_reason text
);

create table public.opname_items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.opname_sessions(id) on delete cascade,
  product_id uuid not null references public.products(id),
  batch_id uuid not null references public.stock_batches(id),
  system_qty_snapshot int not null,
  system_qty_at_submit int,
  physical_qty int,
  reason text,
  note text,
  drifted boolean not null default false,
  unique (session_id, batch_id)
);
create index opname_items_session_idx on public.opname_items(session_id);

create table public.shipping_zones (
  id uuid primary key default gen_random_uuid(),
  district text unique not null,
  fee int not null,
  eta_minutes int not null
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  actor_role user_role,
  action text not null,
  entity text not null,
  entity_id uuid,
  meta jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on public.audit_logs(created_at desc);

create table public.settings (
  key text primary key,
  value text not null
);

insert into public.settings(key, value) values
  ('free_shipping_min','150000'),
  ('default_shipping_fee','15000'),
  ('safe_expiry_days','30'),
  ('near_expiry_days','60'),
  ('max_qty_keras','3'),
  ('opname_approval_threshold','500000'),
  ('popular_window_days','30'),
  ('store_name','APOTIK LUMEN'),
  ('store_address','Jl. Kesehatan No. 12, Jakarta Selatan'),
  ('store_phone','021-555-0123'),
  ('dummy_bank_account','Bank Demo Nusantara 1234567890 a.n. Apotik Lumen Demo')
on conflict (key) do nothing;

-- ---------- helper functions ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, phone, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)),
    nullif(new.raw_user_meta_data->>'phone',''),
    'CUSTOMER'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- guard trigger: status & stok hanya lewat RPC ----------
create or replace function public.guard_orders_status()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and new.status is distinct from old.status then
    raise exception 'ORDER_STATUS_DIRECT_UPDATE: status pesanan hanya boleh diubah lewat RPC';
  end if;
  if current_user in ('authenticated','anon')
     and new.courier_id is distinct from old.courier_id then
    raise exception 'ORDER_COURIER_DIRECT_UPDATE: kurir hanya boleh di-assign lewat RPC';
  end if;
  return new;
end;
$$;
create trigger orders_guard before update on public.orders
  for each row execute function public.guard_orders_status();

create or replace function public.guard_stock_quantity()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and new.quantity is distinct from old.quantity then
    raise exception 'STOCK_DIRECT_UPDATE: stok hanya boleh diubah lewat RPC';
  end if;
  return new;
end;
$$;
create trigger stock_batches_guard before update on public.stock_batches
  for each row execute function public.guard_stock_quantity();

create or replace function public.guard_profile_role()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon')
     and (new.role is distinct from old.role or new.is_active is distinct from old.is_active) then
    raise exception 'PROFILE_ROLE_DIRECT_UPDATE: peran hanya boleh diubah admin lewat RPC';
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_role();
