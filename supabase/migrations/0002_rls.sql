-- 0002: RBAC helper, RLS semua tabel, storage policies (PRD §5.6)

create or replace function public.current_role()
returns user_role
language sql stable security definer set search_path = public as $$
  select p.role from public.profiles p
  where p.id = auth.uid() and p.is_active = true;
$$;
revoke all on function public.current_role() from public, anon;
grant execute on function public.current_role() to authenticated;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role() in ('PEGAWAI','ADMIN'), false);
$$;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- ---------- view stok publik (tanpa data batch) ----------
create or replace view public.v_product_stock as
select b.product_id,
       coalesce(sum(b.quantity) filter (
         where b.expiry_date > (current_date + coalesce(
           (select nullif(value,'')::int from public.settings where key = 'safe_expiry_days'), 30))
       ), 0)::int as sellable_qty,
       min(b.expiry_date) filter (where b.quantity > 0) as nearest_expiry
from public.stock_batches b
group by b.product_id;
grant select on public.v_product_stock to anon, authenticated;

create or replace view public.v_public_settings as
select key, value from public.settings
where key in ('free_shipping_min','default_shipping_fee','safe_expiry_days','near_expiry_days',
              'max_qty_keras','opname_approval_threshold','popular_window_days',
              'store_name','store_address','store_phone','dummy_bank_account');
grant select on public.v_public_settings to anon, authenticated;

-- ---------- enable RLS ----------
alter table public.profiles        enable row level security;
alter table public.addresses       enable row level security;
alter table public.categories      enable row level security;
alter table public.products        enable row level security;
alter table public.product_images  enable row level security;
alter table public.stock_batches   enable row level security;
alter table public.stock_movements enable row level security;
alter table public.cart_items      enable row level security;
alter table public.orders          enable row level security;
alter table public.order_items     enable row level security;
alter table public.order_events    enable row level security;
alter table public.opname_sessions enable row level security;
alter table public.opname_items    enable row level security;
alter table public.shipping_zones  enable row level security;
alter table public.notifications   enable row level security;
alter table public.audit_logs      enable row level security;
alter table public.settings        enable row level security;

-- ---------- profiles ----------
create policy profiles_select on public.profiles for select to authenticated
using (
  id = auth.uid()
  or public.is_staff()
  or (public.current_role() = 'KURIR' and exists (
        select 1 from public.orders o where o.customer_id = profiles.id and o.courier_id = auth.uid()))
);
create policy profiles_update_self on public.profiles for update to authenticated
using (id = auth.uid()) with check (id = auth.uid());

-- ---------- addresses ----------
create policy addresses_own on public.addresses for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- categories ----------
create policy categories_select on public.categories for select to anon, authenticated using (true);
create policy categories_admin_write on public.categories for all to authenticated
using (public.current_role() = 'ADMIN') with check (public.current_role() = 'ADMIN');

-- ---------- products ----------
create policy products_select on public.products for select to anon, authenticated
using (is_active or public.is_staff());
create policy products_staff_insert on public.products for insert to authenticated
with check (public.is_staff());
create policy products_staff_update on public.products for update to authenticated
using (public.is_staff()) with check (public.is_staff());

-- ---------- product_images ----------
create policy product_images_select on public.product_images for select to anon, authenticated using (true);
create policy product_images_staff_all on public.product_images for all to authenticated
using (public.is_staff()) with check (public.is_staff());

-- ---------- stock (staff only, baca) ----------
create policy stock_batches_staff_select on public.stock_batches for select to authenticated
using (public.is_staff());
create policy stock_movements_staff_select on public.stock_movements for select to authenticated
using (public.is_staff());

-- ---------- cart ----------
create policy cart_own on public.cart_items for all to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- orders ----------
create policy orders_select on public.orders for select to authenticated
using (
  customer_id = auth.uid()
  or courier_id = auth.uid()
  or public.is_staff()
);
create policy order_items_select on public.order_items for select to authenticated
using (exists (
  select 1 from public.orders o where o.id = order_items.order_id
  and (o.customer_id = auth.uid() or o.courier_id = auth.uid() or public.is_staff())
));
create policy order_events_select on public.order_events for select to authenticated
using (exists (
  select 1 from public.orders o where o.id = order_events.order_id
  and (o.customer_id = auth.uid() or o.courier_id = auth.uid() or public.is_staff())
));

-- ---------- opname (staff) ----------
create policy opname_sessions_staff on public.opname_sessions for select to authenticated
using (public.is_staff());
create policy opname_items_staff on public.opname_items for select to authenticated
using (public.is_staff());

-- ---------- shipping zones ----------
create policy zones_select on public.shipping_zones for select to anon, authenticated using (true);
create policy zones_admin_write on public.shipping_zones for all to authenticated
using (public.current_role() = 'ADMIN') with check (public.current_role() = 'ADMIN');

-- ---------- notifications ----------
create policy notifications_own_select on public.notifications for select to authenticated
using (user_id = auth.uid());
create policy notifications_own_update on public.notifications for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

create or replace function public.guard_notification_update()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated','anon') and (
     new.title is distinct from old.title or new.body is distinct from old.body
     or new.link is distinct from old.link or new.user_id is distinct from old.user_id) then
    raise exception 'NOTIFICATION_READ_ONLY: hanya status baca yang boleh diubah';
  end if;
  return new;
end;
$$;
create trigger notifications_guard before update on public.notifications
  for each row execute function public.guard_notification_update();

-- ---------- audit & settings ----------
create policy audit_admin_select on public.audit_logs for select to authenticated
using (public.current_role() = 'ADMIN');
create policy settings_admin_all on public.settings for all to authenticated
using (public.current_role() = 'ADMIN') with check (public.current_role() = 'ADMIN');

-- ---------- storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images','product-images', true, 2097152, array['image/jpeg','image/png','image/webp','image/svg+xml']),
  ('prescriptions','prescriptions', false, 3145728, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('payment-proofs','payment-proofs', false, 3145728, array['image/jpeg','image/png','image/webp','application/pdf']),
  ('delivery-proofs','delivery-proofs', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy product_images_read on storage.objects for select to anon, authenticated
using (bucket_id = 'product-images');
create policy product_images_staff_write on storage.objects for all to authenticated
using (bucket_id = 'product-images' and public.is_staff())
with check (bucket_id = 'product-images' and public.is_staff());

create policy prescriptions_owner_read on storage.objects for select to authenticated
using (
  bucket_id = 'prescriptions'
  and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff())
);
create policy prescriptions_owner_write on storage.objects for insert to authenticated
with check (bucket_id = 'prescriptions' and (storage.foldername(name))[1] = auth.uid()::text);

create policy payment_proofs_read on storage.objects for select to authenticated
using (
  bucket_id = 'payment-proofs' and (
    public.is_staff()
    or exists (select 1 from public.orders o
               where o.id::text = (storage.foldername(name))[1] and o.customer_id = auth.uid())
  )
);
create policy payment_proofs_write on storage.objects for insert to authenticated
with check (
  bucket_id = 'payment-proofs'
  and exists (select 1 from public.orders o
              where o.id::text = (storage.foldername(name))[1] and o.customer_id = auth.uid())
);

create policy delivery_proofs_read on storage.objects for select to authenticated
using (
  bucket_id = 'delivery-proofs' and (
    public.is_staff()
    or exists (select 1 from public.orders o
               where o.id::text = (storage.foldername(name))[1]
                 and (o.customer_id = auth.uid() or o.courier_id = auth.uid()))
  )
);
create policy delivery_proofs_write on storage.objects for insert to authenticated
with check (
  bucket_id = 'delivery-proofs'
  and exists (select 1 from public.orders o
              where o.id::text = (storage.foldername(name))[1]
                and o.courier_id = auth.uid() and o.status in ('ASSIGNED','PICKED_UP','ON_DELIVERY'))
);
