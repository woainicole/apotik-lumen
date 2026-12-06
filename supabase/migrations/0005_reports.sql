-- 0005: produk terpopuler + fungsi laporan (PRD §7.5)

create or replace function public._require_staff()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: laporan ini hanya untuk pegawai/admin'; end if;
end;
$$;
create or replace function public._require_admin()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if public.current_role() <> 'ADMIN' then raise exception 'AKSES_DITOLAK: laporan ini hanya untuk admin'; end if;
end;
$$;
revoke all on function public._require_staff() from public, anon, authenticated;
revoke all on function public._require_admin() from public, anon, authenticated;

create or replace function public.popular_products(p_days int default null, p_lim int default null)
returns table(product_id uuid, name text, qty_sold bigint, revenue bigint, order_count bigint)
language plpgsql stable security definer set search_path = public as $$
declare
  v_days int := coalesce(p_days, public._setting_int('popular_window_days', 30));
  v_lim int := coalesce(p_lim, 8);
  v_staff boolean := public.is_staff();
begin
  return query
  select p.id,
         p.name,
         coalesce(sum(oi.qty), 0)::bigint as qty_sold,
         case when v_staff then coalesce(sum(oi.qty * oi.price_snapshot), 0)::bigint else null end as revenue,
         case when v_staff then count(distinct o.id)::bigint else null end as order_count
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  join public.products p on p.id = oi.product_id
  where o.created_at >= now() - make_interval(days => greatest(v_days, 1))
    and o.status not in ('CANCELLED','PENDING_PAYMENT')
    and p.is_active
  group by p.id, p.name
  order by 3 desc, 4 desc nulls last, p.name asc
  limit greatest(v_lim, 1);
end;
$$;
revoke all on function public.popular_products(int,int) from public;
grant execute on function public.popular_products(int,int) to anon, authenticated;

-- R1 — penjualan harian (ADMIN)
create or replace function public.report_sales(p_from date, p_to date)
returns table(period date, order_count bigint, items_sold bigint, subtotal bigint,
              shipping_fee bigint, discount bigint, total bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return query
  with ord as (
    select o.id, (o.created_at at time zone 'Asia/Jakarta')::date as d,
           o.subtotal, o.shipping_fee, o.discount, o.total
    from public.orders o
    where o.status not in ('CANCELLED','PENDING_PAYMENT')
      and (o.created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
  ), items as (
    select oi.order_id, sum(oi.qty)::bigint as q from public.order_items oi group by oi.order_id
  )
  select o.d,
         count(*)::bigint,
         coalesce(sum(i.q), 0)::bigint,
         coalesce(sum(o.subtotal), 0)::bigint,
         coalesce(sum(o.shipping_fee), 0)::bigint,
         coalesce(sum(o.discount), 0)::bigint,
         coalesce(sum(o.total), 0)::bigint
  from ord o left join items i on i.order_id = o.id
  group by o.d order by o.d;
end;
$$;
revoke all on function public.report_sales(date,date) from public, anon;
grant execute on function public.report_sales(date,date) to authenticated;

-- R2 — daftar pesanan (staf; total disembunyikan untuk pegawai)
create or replace function public.report_orders(p_from date, p_to date)
returns table(code text, created_at timestamptz, customer text, status order_status,
              payment_method payment_method, payment_status payment_status,
              total bigint, courier text)
language plpgsql stable security definer set search_path = public as $$
declare v_admin boolean := public.current_role() = 'ADMIN';
begin
  perform public._require_staff();
  return query
  select o.code, o.created_at, cp.full_name, o.status, o.payment_method, o.payment_status,
         case when v_admin then o.total::bigint else null end,
         kr.full_name
  from public.orders o
  join public.profiles cp on cp.id = o.customer_id
  left join public.profiles kr on kr.id = o.courier_id
  where (o.created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
  order by o.created_at desc;
end;
$$;
revoke all on function public.report_orders(date,date) from public, anon;
grant execute on function public.report_orders(date,date) to authenticated;

-- R3 — produk terlaris (staf; omzet hanya admin)
create or replace function public.report_top_products(p_from date, p_to date)
returns table(rank bigint, sku text, name text, category text, qty_sold bigint,
              revenue bigint, order_count bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_admin boolean := public.current_role() = 'ADMIN';
begin
  perform public._require_staff();
  return query
  select dense_rank() over (order by sum(oi.qty) desc) as rank,
         p.sku, p.name, c.name,
         sum(oi.qty)::bigint,
         case when v_admin then sum(oi.qty * oi.price_snapshot)::bigint else null end,
         count(distinct o.id)::bigint
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  join public.products p on p.id = oi.product_id
  join public.categories c on c.id = p.category_id
  where o.status not in ('CANCELLED','PENDING_PAYMENT')
    and (o.created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
  group by p.id, p.sku, p.name, c.name
  order by 5 desc, p.name;
end;
$$;
revoke all on function public.report_top_products(date,date) from public, anon;
grant execute on function public.report_top_products(date,date) to authenticated;

-- R4 — stok saat ini (staf; nilai stok hanya admin)
create or replace function public.report_stock()
returns table(sku text, name text, category text, total_qty bigint, sellable_qty bigint,
              reorder_level int, status text, stock_value bigint)
language plpgsql stable security definer set search_path = public as $$
declare v_admin boolean := public.current_role() = 'ADMIN';
begin
  perform public._require_staff();
  return query
  with agg as (
    select b.product_id,
           sum(b.quantity)::bigint as total_qty,
           sum(b.quantity) filter (where b.expiry_date > current_date + public._setting_int('safe_expiry_days',30))::bigint as sellable_qty,
           min(b.expiry_date) filter (where b.quantity > 0) as nearest_expiry,
           sum(b.quantity * coalesce(p.cost_price, p.price))::bigint as stock_value
    from public.stock_batches b join public.products p on p.id = b.product_id
    group by b.product_id
  )
  select p.sku, p.name, c.name,
         coalesce(a.total_qty,0), coalesce(a.sellable_qty,0), p.reorder_level,
         case
           when coalesce(a.total_qty,0) = 0 then 'HABIS'
           when a.nearest_expiry is not null and a.nearest_expiry < current_date then 'KEDALUWARSA'
           when a.nearest_expiry is not null and a.nearest_expiry <= current_date + public._setting_int('near_expiry_days',60) then 'NEAR_EXPIRY'
           when coalesce(a.total_qty,0) < p.reorder_level then 'LOW'
           else 'AMAN'
         end,
         case when v_admin then coalesce(a.stock_value,0) else null end
  from public.products p
  join public.categories c on c.id = p.category_id
  left join agg a on a.product_id = p.id
  where p.is_active
  order by p.name;
end;
$$;
revoke all on function public.report_stock() from public, anon;
grant execute on function public.report_stock() to authenticated;

-- R5 — batch & kedaluwarsa
create or replace function public.report_expiry(p_from date, p_to date)
returns table(sku text, name text, batch_no text, quantity int, expiry_date date, days_left int)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_staff();
  return query
  select p.sku, p.name, b.batch_no, b.quantity, b.expiry_date, (b.expiry_date - current_date)::int
  from public.stock_batches b join public.products p on p.id = b.product_id
  where b.quantity > 0
    and b.expiry_date between p_from and p_to
  order by b.expiry_date asc, p.name;
end;
$$;
revoke all on function public.report_expiry(date,date) from public, anon;
grant execute on function public.report_expiry(date,date) to authenticated;

-- R6 — riwayat opname
create or replace function public.report_opname(p_from date, p_to date)
returns table(session_code text, session_date timestamptz, employee text, product text, batch_no text,
              system_qty int, physical_qty int, diff int, reason text, status opname_status)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_staff();
  return query
  select s.code, s.created_at, pr.full_name, p.name, b.batch_no,
         coalesce(oi.system_qty_at_submit, oi.system_qty_snapshot), oi.physical_qty,
         (oi.physical_qty - coalesce(oi.system_qty_at_submit, oi.system_qty_snapshot)),
         oi.reason, s.status
  from public.opname_items oi
  join public.opname_sessions s on s.id = oi.session_id
  join public.profiles pr on pr.id = s.created_by
  join public.products p on p.id = oi.product_id
  join public.stock_batches b on b.id = oi.batch_id
  where (s.created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
  order by s.created_at desc, p.name;
end;
$$;
revoke all on function public.report_opname(date,date) from public, anon;
grant execute on function public.report_opname(date,date) to authenticated;

-- R7 — performa kurir (ADMIN)
create or replace function public.report_courier(p_from date, p_to date)
returns table(courier text, delivered bigint, failed bigint, avg_minutes numeric, cod_total bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_admin();
  return query
  with picked as (
    select order_id, min(created_at) as t from public.order_events where status = 'PICKED_UP' group by order_id
  ), delivered as (
    select order_id, min(created_at) as t from public.order_events where status = 'DELIVERED' group by order_id
  )
  select pr.full_name,
         count(*) filter (where o.status = 'DELIVERED')::bigint,
         count(*) filter (where o.status = 'DELIVERY_FAILED')::bigint,
         round(avg(extract(epoch from (d.t - pk.t)) / 60.0) filter (where o.status = 'DELIVERED'), 1),
         coalesce(sum(o.total) filter (where o.status = 'DELIVERED' and o.payment_method = 'COD'), 0)::bigint
  from public.profiles pr
  left join public.orders o on o.courier_id = pr.id
       and (o.created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
  left join picked pk on pk.order_id = o.id
  left join delivered d on d.order_id = o.id
  where pr.role = 'KURIR'
  group by pr.id, pr.full_name
  order by 2 desc, pr.full_name;
end;
$$;
revoke all on function public.report_courier(date,date) from public, anon;
grant execute on function public.report_courier(date,date) to authenticated;

-- R8 — mutasi stok
create or replace function public.report_movements(p_from date, p_to date)
returns table(created_at timestamptz, sku text, product text, batch_no text, type movement_type,
              qty_change int, ref_type text, actor text)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public._require_staff();
  return query
  select m.created_at, p.sku, p.name, b.batch_no, m.type, m.qty_change, m.ref_type, pr.full_name
  from public.stock_movements m
  join public.products p on p.id = m.product_id
  left join public.stock_batches b on b.id = m.batch_id
  left join public.profiles pr on pr.id = m.actor_id
  where (m.created_at at time zone 'Asia/Jakarta')::date between p_from and p_to
  order by m.created_at desc;
end;
$$;
revoke all on function public.report_movements(date,date) from public, anon;
grant execute on function public.report_movements(date,date) to authenticated;

-- realtime publication
do $$
begin
  begin
    alter publication supabase_realtime add table public.orders;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.order_events;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.notifications;
  exception when duplicate_object then null;
  end;
end $$;
