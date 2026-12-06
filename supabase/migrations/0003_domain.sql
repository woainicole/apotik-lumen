-- 0003: domain inti — FEFO, order, state machine, pembayaran, stok (PRD §5.6, §6)

create or replace function public._setting_int(p_key text, p_default int)
returns int language sql stable security definer set search_path = public as $$
  select coalesce(nullif((select value from public.settings where key = p_key),'')::int, p_default);
$$;

create or replace function public._notify(p_user uuid, p_title text, p_body text, p_link text default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, title, body, link)
  values (p_user, p_title, p_body, p_link);
$$;

create or replace function public._audit(p_action text, p_entity text, p_entity_id uuid, p_meta jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.audit_logs(actor_id, actor_role, action, entity, entity_id, meta)
  values (auth.uid(), public.current_role(), p_action, p_entity, p_entity_id, p_meta);
$$;

revoke all on function public._setting_int(text,int) from public, anon, authenticated;
revoke all on function public._notify(uuid,text,text,text) from public, anon, authenticated;
revoke all on function public._audit(text,text,uuid,jsonb) from public, anon, authenticated;

-- ---------- FEFO ----------
create or replace function public.allocate_fefo(p_product_id uuid, p_qty int, p_ref_id uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_remaining int := p_qty;
  v_batch record;
  v_take int;
  v_alloc jsonb := '[]'::jsonb;
  v_safe int := public._setting_int('safe_expiry_days', 30);
  v_name text;
begin
  if p_qty <= 0 then raise exception 'QTY_INVALID: jumlah harus lebih dari 0'; end if;
  select name into v_name from public.products where id = p_product_id;

  for v_batch in
    select id, quantity from public.stock_batches
    where product_id = p_product_id
      and quantity > 0
      and expiry_date > current_date + v_safe
    order by expiry_date asc, received_at asc
    for update
  loop
    exit when v_remaining <= 0;
    v_take := least(v_batch.quantity, v_remaining);
    update public.stock_batches set quantity = quantity - v_take where id = v_batch.id;
    insert into public.stock_movements(product_id, batch_id, type, qty_change, ref_type, ref_id, note, actor_id)
    values (p_product_id, v_batch.id, 'SALE', -v_take, 'ORDER', p_ref_id, 'Alokasi FEFO', auth.uid());
    v_alloc := v_alloc || jsonb_build_object('batch_id', v_batch.id, 'qty', v_take);
    v_remaining := v_remaining - v_take;
  end loop;

  if v_remaining > 0 then
    raise exception 'STOK_TIDAK_CUKUP: stok % tidak mencukupi (kurang %)', coalesce(v_name,'produk'), v_remaining;
  end if;
  return v_alloc;
end;
$$;
revoke all on function public.allocate_fefo(uuid,int,uuid) from public, anon, authenticated;

-- ---------- create_order ----------
create or replace function public.create_order(
  p_address_id uuid,
  p_payment_method payment_method,
  p_rx_path text default null
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_addr public.addresses%rowtype;
  v_needs_rx boolean;
  v_max_keras int := public._setting_int('max_qty_keras', 3);
  v_subtotal int := 0;
  v_ship int := 0;
  v_free_min int := public._setting_int('free_shipping_min', 150000);
  v_default_ship int := public._setting_int('default_shipping_fee', 15000);
  v_total int := 0;
  v_code text;
  v_order_id uuid;
  v_item record;
  v_alloc jsonb;
  v_seq int;
  v_date text := to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD');
begin
  if public.current_role() is distinct from 'CUSTOMER' then
    raise exception 'AKSES_DITOLAK: hanya customer yang dapat membuat pesanan';
  end if;

  select * into v_addr from public.addresses where id = p_address_id and user_id = v_uid;
  if not found then raise exception 'ALAMAT_TIDAK_DITEMUKAN: pilih alamat pengiriman yang valid'; end if;

  if not exists (select 1 from public.cart_items where user_id = v_uid) then
    raise exception 'KERANJANG_KOSONG: keranjang Anda masih kosong';
  end if;

  select exists (
    select 1 from public.cart_items ci join public.products p on p.id = ci.product_id
    where ci.user_id = v_uid and p.requires_rx
  ) into v_needs_rx;

  if v_needs_rx and (p_rx_path is null or length(trim(p_rx_path)) = 0) then
    raise exception 'RESEP_WAJIB: pesanan berisi obat keras, unggah resep dokter terlebih dahulu';
  end if;

  if exists (
    select 1 from public.cart_items ci join public.products p on p.id = ci.product_id
    where ci.user_id = v_uid and p.drug_class = 'KERAS' and ci.qty > v_max_keras
  ) then
    raise exception 'MELEBIHI_BATAS_KERAS: maksimal % unit per produk obat keras', v_max_keras;
  end if;

  select coalesce(sum(p.price * ci.qty), 0)
    into v_subtotal
  from public.cart_items ci join public.products p on p.id = ci.product_id
  where ci.user_id = v_uid;

  select fee into v_ship from public.shipping_zones where district = v_addr.district;
  if v_ship is null then v_ship := v_default_ship; end if;
  if v_subtotal >= v_free_min then v_ship := 0; end if;
  v_total := v_subtotal + v_ship;

  perform pg_advisory_xact_lock(hashtext('lumen_order_code'));
  select count(*) + 1 into v_seq from public.orders where code like 'LMN-' || v_date || '-%';
  loop
    v_code := 'LMN-' || v_date || '-' || lpad(v_seq::text, 4, '0');
    exit when not exists (select 1 from public.orders where code = v_code);
    v_seq := v_seq + 1;
  end loop;

  insert into public.orders(code, customer_id, address_snapshot, subtotal, shipping_fee, discount, total,
                            status, payment_method, payment_status, rx_status, rx_file_path)
  values (v_code, v_uid, to_jsonb(v_addr), v_subtotal, v_ship, 0, v_total,
          'PENDING_PAYMENT', p_payment_method, 'UNPAID',
          case when v_needs_rx then 'PENDING'::rx_status else 'NOT_REQUIRED'::rx_status end,
          p_rx_path)
  returning id into v_order_id;

  for v_item in
    select ci.product_id, ci.qty, p.name, p.price
    from public.cart_items ci join public.products p on p.id = ci.product_id
    where ci.user_id = v_uid
    order by p.name
  loop
    v_alloc := public.allocate_fefo(v_item.product_id, v_item.qty, v_order_id);
    insert into public.order_items(order_id, product_id, name_snapshot, price_snapshot, qty, allocations)
    values (v_order_id, v_item.product_id, v_item.name, v_item.price, v_item.qty, v_alloc);
  end loop;

  delete from public.cart_items where user_id = v_uid;

  insert into public.order_events(order_id, status, note, actor_id, actor_role)
  values (v_order_id, 'PENDING_PAYMENT', 'Pesanan dibuat, menunggu pembayaran', v_uid, 'CUSTOMER');

  perform public._notify(v_uid, 'Pesanan ' || v_code || ' dibuat',
    'Selesaikan pembayaran agar pesanan diproses.', '/pesanan/' || v_order_id);
  perform public._audit('ORDER_CREATE', 'orders', v_order_id,
    jsonb_build_object('code', v_code, 'total', v_total, 'method', p_payment_method));

  -- COD langsung masuk antrean verifikasi (PRD §6.1)
  if p_payment_method = 'COD' then
    update public.orders set status = 'AWAITING_REVIEW' where id = v_order_id;
    insert into public.order_events(order_id, status, note, actor_id, actor_role)
    values (v_order_id, 'AWAITING_REVIEW', 'Metode COD dipilih, pesanan menunggu verifikasi', v_uid, 'CUSTOMER');
    insert into public.notifications(user_id, title, body, link)
    select p.id, 'Pesanan COD baru', 'Pesanan ' || v_code || ' menunggu verifikasi.', '/pegawai/pesanan'
    from public.profiles p where p.role in ('PEGAWAI','ADMIN') and p.is_active;
  end if;

  return jsonb_build_object('id', v_order_id, 'code', v_code, 'total', v_total);
end;
$$;
revoke all on function public.create_order(uuid,payment_method,text) from public, anon;
grant execute on function public.create_order(uuid,payment_method,text) to authenticated;

-- ---------- restore stock helper ----------
create or replace function public._restore_order_stock(p_order_id uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_item record;
  v_alloc record;
begin
  for v_item in select * from public.order_items where order_id = p_order_id loop
    for v_alloc in select * from jsonb_array_elements(v_item.allocations) as a(alloc) loop
      update public.stock_batches
        set quantity = quantity + (v_alloc.alloc->>'qty')::int
        where id = (v_alloc.alloc->>'batch_id')::uuid;
      insert into public.stock_movements(product_id, batch_id, type, qty_change, ref_type, ref_id, note, actor_id)
      values (v_item.product_id, (v_alloc.alloc->>'batch_id')::uuid, 'CANCEL_RETURN',
              (v_alloc.alloc->>'qty')::int, 'ORDER', p_order_id, p_note, auth.uid());
    end loop;
  end loop;
end;
$$;
revoke all on function public._restore_order_stock(uuid,text) from public, anon, authenticated;

-- ---------- transition_order ----------
create or replace function public.transition_order(
  p_order_id uuid,
  p_to order_status,
  p_payload jsonb default '{}'::jsonb
) returns public.orders language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders%rowtype;
  v_role user_role := public.current_role();
  v_uid uuid := auth.uid();
  v_allowed boolean := false;
  v_override boolean := false;
  v_courier uuid;
  v_note text;
  v_reason text;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'PESANAN_TIDAK_DITEMUKAN: pesanan tidak ada'; end if;
  if v_role is null then raise exception 'AKSES_DITOLAK: akun tidak aktif atau tidak terautentikasi'; end if;

  if v_role = 'CUSTOMER' and v_order.customer_id <> v_uid then
    raise exception 'AKSES_DITOLAK: pesanan ini bukan milik Anda';
  end if;
  if v_role = 'KURIR' and v_order.courier_id is distinct from v_uid then
    raise exception 'AKSES_DITOLAK: pesanan ini bukan tugas Anda';
  end if;

  if v_role = 'ADMIN' and coalesce(trim(p_payload->>'override_reason'),'') <> '' then
    v_override := true;
  end if;

  if v_role = 'CUSTOMER' then
    if p_to = 'CANCELLED' then
      v_allowed := v_order.status in ('PENDING_PAYMENT','AWAITING_REVIEW');
      if not v_allowed then raise exception 'TIDAK_BISA_BATAL: pesanan sudah diproses dan tidak dapat dibatalkan'; end if;
    elsif p_to = 'AWAITING_REVIEW' and v_order.status = 'PENDING_PAYMENT' then
      v_allowed := v_order.payment_status = 'PAID';
    end if;
  elsif v_role = 'KURIR' then
    v_allowed := (v_order.status = 'ASSIGNED' and p_to = 'PICKED_UP')
              or (v_order.status = 'PICKED_UP' and p_to = 'ON_DELIVERY')
              or (v_order.status = 'ON_DELIVERY' and p_to in ('DELIVERED','DELIVERY_FAILED'));
  elsif v_role in ('PEGAWAI','ADMIN') then
    v_allowed := (v_order.status = 'PENDING_PAYMENT' and p_to in ('AWAITING_REVIEW','CANCELLED'))
              or (v_order.status = 'AWAITING_REVIEW' and p_to in ('PROCESSING','CANCELLED'))
              or (v_order.status = 'PROCESSING' and p_to = 'PACKED')
              or (v_order.status = 'PACKED' and p_to = 'ASSIGNED')
              or (v_order.status = 'DELIVERY_FAILED' and p_to in ('ASSIGNED','CANCELLED'));
  end if;

  if not v_allowed and not v_override then
    raise exception 'TRANSISI_ILEGAL: tidak boleh dari % ke %', v_order.status, p_to;
  end if;

  if v_order.status = p_to then
    raise exception 'TRANSISI_ILEGAL: status sudah %', p_to;
  end if;

  -- syarat transisi
  if p_to = 'PROCESSING' and v_order.rx_status <> 'APPROVED' and exists (
    select 1 from public.order_items oi join public.products p on p.id = oi.product_id
    where oi.order_id = p_order_id and p.requires_rx
  ) then
    raise exception 'RESEP_BELUM_DISETUJUI: setujui resep dokter sebelum memproses pesanan';
  end if;

  if p_to = 'ASSIGNED' then
    v_courier := nullif(p_payload->>'courier_id','')::uuid;
    if v_courier is null then raise exception 'KURIR_WAJIB: pilih kurir terlebih dahulu'; end if;
    if not exists (select 1 from public.profiles where id = v_courier and role = 'KURIR' and is_active) then
      raise exception 'KURIR_TIDAK_VALID: kurir tidak aktif atau tidak ditemukan';
    end if;
  end if;

  if p_to = 'DELIVERED' and coalesce(trim(p_payload->>'received_by'),'') = '' then
    raise exception 'PENERIMA_WAJIB: isi nama penerima paket';
  end if;

  if p_to = 'DELIVERY_FAILED' and coalesce(trim(p_payload->>'fail_reason'),'') = '' then
    raise exception 'ALASAN_GAGAL_WAJIB: isi alasan pengiriman gagal';
  end if;

  v_note := nullif(trim(p_payload->>'note'),'');
  v_reason := nullif(trim(p_payload->>'reason'),'');

  -- efek samping
  if p_to = 'CANCELLED' then
    perform public._restore_order_stock(p_order_id, coalesce(v_reason, 'Pembatalan pesanan'));
  end if;

  if p_to = 'DELIVERED' and v_order.payment_method = 'COD' then
    update public.orders set payment_status = 'PAID' where id = p_order_id;
  end if;

  update public.orders set
    status = p_to,
    courier_id = case when p_to = 'ASSIGNED' then v_courier else courier_id end,
    cancel_reason = case when p_to = 'CANCELLED' then coalesce(v_reason, v_note, 'Dibatalkan') else cancel_reason end,
    fail_reason = case when p_to = 'DELIVERY_FAILED' then v_note else fail_reason end,
    proof_photo_path = coalesce(nullif(p_payload->>'proof_photo_path',''), proof_photo_path),
    received_by = coalesce(nullif(p_payload->>'received_by',''), received_by),
    payment_proof_path = coalesce(nullif(p_payload->>'payment_proof_path',''), payment_proof_path),
    rx_file_path = coalesce(nullif(p_payload->>'rx_file_path',''), rx_file_path),
    rx_status = case when nullif(p_payload->>'rx_file_path','') is not null then 'PENDING'::rx_status else rx_status end,
    rx_reject_reason = case when nullif(p_payload->>'rx_file_path','') is not null then null else rx_reject_reason end
  where id = p_order_id;

  insert into public.order_events(order_id, status, note, actor_id, actor_role)
  values (p_order_id, p_to,
          coalesce(v_note, case p_to
            when 'AWAITING_REVIEW' then 'Pembayaran diterima, menunggu verifikasi'
            when 'PROCESSING' then 'Pesanan sedang disiapkan'
            when 'PACKED' then 'Pesanan selesai dikemas'
            when 'ASSIGNED' then 'Kurir ditugaskan'
            when 'PICKED_UP' then 'Paket diambil kurir'
            when 'ON_DELIVERY' then 'Paket sedang diantar'
            when 'DELIVERED' then 'Paket diterima'
            when 'DELIVERY_FAILED' then 'Pengiriman gagal'
            when 'CANCELLED' then 'Pesanan dibatalkan'
            else p_to::text end),
          v_uid, v_role);

  if p_to = 'ASSIGNED' then
    perform public._notify(v_courier, 'Tugas pengiriman baru',
      'Pesanan ' || v_order.code || ' siap diantar.', '/kurir/tugas/' || p_order_id);
  end if;

  perform public._notify(v_order.customer_id, 'Status pesanan ' || v_order.code,
    'Pesanan Anda kini: ' || replace(p_to::text, '_', ' ') || '.', '/pesanan/' || p_order_id);

  if p_to in ('AWAITING_REVIEW','PROCESSING','PACKED') then
    insert into public.notifications(user_id, title, body, link)
    select p.id, 'Pesanan ' || v_order.code,
           'Pesanan berstatus ' || replace(p_to::text,'_',' ') || '.', '/pegawai/pesanan'
    from public.profiles p where p.role in ('PEGAWAI','ADMIN') and p.is_active;
  end if;

  perform public._audit('ORDER_TRANSITION', 'orders', p_order_id,
    jsonb_build_object('from', v_order.status, 'to', p_to, 'override', v_override,
                       'reason', v_reason, 'courier_id', v_courier));

  select * into v_order from public.orders where id = p_order_id;
  return v_order;
end;
$$;
revoke all on function public.transition_order(uuid,order_status,jsonb) from public, anon;
grant execute on function public.transition_order(uuid,order_status,jsonb) to authenticated;

-- ---------- pembayaran ----------
create or replace function public.pay_simulated(p_order_id uuid, p_success boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'PESANAN_TIDAK_DITEMUKAN: pesanan tidak ada'; end if;
  if v_order.customer_id <> auth.uid() then raise exception 'AKSES_DITOLAK: pesanan ini bukan milik Anda'; end if;
  if v_order.status <> 'PENDING_PAYMENT' then raise exception 'STATUS_TIDAK_VALID: pesanan tidak menunggu pembayaran'; end if;
  if v_order.payment_method <> 'SIMULATED' then raise exception 'METODE_TIDAK_VALID: pesanan ini bukan pembayaran simulasi'; end if;

  if p_success then
    update public.orders set payment_status = 'PAID' where id = p_order_id;
    perform public.transition_order(p_order_id, 'AWAITING_REVIEW',
      jsonb_build_object('note','Pembayaran simulasi berhasil'));
    return jsonb_build_object('ok', true);
  else
    insert into public.order_events(order_id, status, note, actor_id, actor_role)
    values (p_order_id, 'PENDING_PAYMENT', 'Pembayaran simulasi gagal, silakan coba lagi', auth.uid(), 'CUSTOMER');
    return jsonb_build_object('ok', false);
  end if;
end;
$$;
revoke all on function public.pay_simulated(uuid,boolean) from public, anon;
grant execute on function public.pay_simulated(uuid,boolean) to authenticated;

create or replace function public.confirm_transfer(p_order_id uuid)
returns public.orders language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype;
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'PESANAN_TIDAK_DITEMUKAN: pesanan tidak ada'; end if;
  if v_order.payment_method <> 'TRANSFER' then raise exception 'METODE_TIDAK_VALID: pesanan ini bukan transfer manual'; end if;
  if v_order.status <> 'PENDING_PAYMENT' then raise exception 'STATUS_TIDAK_VALID: pesanan tidak menunggu pembayaran'; end if;
  update public.orders set payment_status = 'PAID' where id = p_order_id;
  return public.transition_order(p_order_id, 'AWAITING_REVIEW',
    jsonb_build_object('note','Transfer manual dikonfirmasi'));
end;
$$;
revoke all on function public.confirm_transfer(uuid) from public, anon;
grant execute on function public.confirm_transfer(uuid) to authenticated;

create or replace function public.submit_transfer_proof(p_order_id uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'PESANAN_TIDAK_DITEMUKAN: pesanan tidak ada'; end if;
  if v_order.customer_id <> auth.uid() then raise exception 'AKSES_DITOLAK: pesanan ini bukan milik Anda'; end if;
  if v_order.payment_method <> 'TRANSFER' then raise exception 'METODE_TIDAK_VALID: pesanan ini bukan transfer manual'; end if;
  if v_order.status <> 'PENDING_PAYMENT' then raise exception 'STATUS_TIDAK_VALID: pesanan tidak menunggu pembayaran'; end if;
  update public.orders set payment_status = 'PENDING_CONFIRMATION', payment_proof_path = p_path
  where id = p_order_id;
  insert into public.order_events(order_id, status, note, actor_id, actor_role)
  values (p_order_id, 'PENDING_PAYMENT', 'Bukti transfer diunggah, menunggu konfirmasi pegawai', auth.uid(), 'CUSTOMER');
  insert into public.notifications(user_id, title, body, link)
  select p.id, 'Konfirmasi transfer', 'Pesanan ' || v_order.code || ' menunggu konfirmasi transfer.', '/pegawai/pesanan'
  from public.profiles p where p.role in ('PEGAWAI','ADMIN') and p.is_active;
end;
$$;
revoke all on function public.submit_transfer_proof(uuid,text) from public, anon;
grant execute on function public.submit_transfer_proof(uuid,text) to authenticated;

-- ---------- resep ----------
create or replace function public.review_prescription(p_order_id uuid, p_approve boolean, p_reason text default null)
returns public.orders language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype;
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'PESANAN_TIDAK_DITEMUKAN: pesanan tidak ada'; end if;
  if v_order.rx_status <> 'PENDING' then raise exception 'RESEP_TIDAK_VALID: tidak ada resep menunggu verifikasi'; end if;

  if p_approve then
    update public.orders set rx_status = 'APPROVED', rx_reject_reason = null where id = p_order_id;
    perform public._notify(v_order.customer_id, 'Resep disetujui',
      'Resep untuk pesanan ' || v_order.code || ' telah disetujui.', '/pesanan/' || p_order_id);
  else
    if coalesce(trim(p_reason),'') = '' then raise exception 'ALASAN_WAJIB: isi alasan penolakan resep'; end if;
    update public.orders set rx_status = 'REJECTED', rx_reject_reason = p_reason where id = p_order_id;
    perform public._notify(v_order.customer_id, 'Resep ditolak',
      'Resep pesanan ' || v_order.code || ' ditolak: ' || p_reason || '. Unggah ulang atau batalkan pesanan.',
      '/pesanan/' || p_order_id);
  end if;

  insert into public.order_events(order_id, status, note, actor_id, actor_role)
  values (p_order_id, v_order.status,
          case when p_approve then 'Resep dokter disetujui' else 'Resep dokter ditolak: ' || p_reason end,
          auth.uid(), public.current_role());
  perform public._audit('PRESCRIPTION_REVIEW', 'orders', p_order_id,
    jsonb_build_object('approve', p_approve, 'reason', p_reason));

  select * into v_order from public.orders where id = p_order_id;
  return v_order;
end;
$$;
revoke all on function public.review_prescription(uuid,boolean,text) from public, anon;
grant execute on function public.review_prescription(uuid,boolean,text) to authenticated;

create or replace function public.reupload_prescription(p_order_id uuid, p_path text)
returns void language plpgsql security definer set search_path = public as $$
declare v_order public.orders%rowtype;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'PESANAN_TIDAK_DITEMUKAN: pesanan tidak ada'; end if;
  if v_order.customer_id <> auth.uid() then raise exception 'AKSES_DITOLAK: pesanan ini bukan milik Anda'; end if;
  if v_order.rx_status not in ('PENDING','REJECTED') then raise exception 'RESEP_TIDAK_VALID: resep sudah diproses'; end if;
  update public.orders set rx_status = 'PENDING', rx_file_path = p_path, rx_reject_reason = null where id = p_order_id;
  insert into public.order_events(order_id, status, note, actor_id, actor_role)
  values (p_order_id, v_order.status, 'Resep dokter diunggah ulang', auth.uid(), 'CUSTOMER');
  insert into public.notifications(user_id, title, body, link)
  select p.id, 'Resep baru menunggu verifikasi', 'Pesanan ' || v_order.code || ' mengunggah ulang resep.', '/pegawai/resep'
  from public.profiles p where p.role in ('PEGAWAI','ADMIN') and p.is_active;
end;
$$;
revoke all on function public.reupload_prescription(uuid,text) from public, anon;
grant execute on function public.reupload_prescription(uuid,text) to authenticated;

-- ---------- assign courier ----------
create or replace function public.assign_courier(p_order_id uuid, p_courier_id uuid)
returns public.orders language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  return public.transition_order(p_order_id, 'ASSIGNED', jsonb_build_object('courier_id', p_courier_id));
end;
$$;
revoke all on function public.assign_courier(uuid,uuid) from public, anon;
grant execute on function public.assign_courier(uuid,uuid) to authenticated;

-- ---------- stok ----------
create or replace function public.receive_batch(
  p_product_id uuid, p_batch_no text, p_quantity int, p_expiry_date date, p_note text default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_batch_id uuid; v_existing int;
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  if p_quantity <= 0 then raise exception 'QTY_INVALID: jumlah barang masuk harus > 0'; end if;
  if p_expiry_date <= current_date then raise exception 'EXPIRED_INVALID: tanggal kedaluwarsa harus di masa depan'; end if;

  select id, quantity into v_batch_id, v_existing from public.stock_batches
  where product_id = p_product_id and batch_no = p_batch_no for update;

  if v_batch_id is null then
    insert into public.stock_batches(product_id, batch_no, quantity, expiry_date)
    values (p_product_id, p_batch_no, p_quantity, p_expiry_date)
    returning id into v_batch_id;
  else
    update public.stock_batches set quantity = quantity + p_quantity, expiry_date = p_expiry_date
    where id = v_batch_id;
  end if;

  insert into public.stock_movements(product_id, batch_id, type, qty_change, ref_type, note, actor_id)
  values (p_product_id, v_batch_id, 'INBOUND', p_quantity, 'BATCH', coalesce(p_note,'Barang masuk'), auth.uid());
  perform public._audit('STOCK_INBOUND', 'stock_batches', v_batch_id,
    jsonb_build_object('product_id', p_product_id, 'qty', p_quantity, 'batch', p_batch_no));
  return v_batch_id;
end;
$$;
revoke all on function public.receive_batch(uuid,text,int,date,text) from public, anon;
grant execute on function public.receive_batch(uuid,text,int,date,text) to authenticated;

create or replace function public.adjust_stock(p_batch_id uuid, p_new_qty int, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_batch public.stock_batches%rowtype; v_delta int;
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'ALASAN_WAJIB: isi alasan koreksi stok'; end if;
  if p_new_qty < 0 then raise exception 'STOK_NEGATIF: stok tidak boleh negatif'; end if;

  select * into v_batch from public.stock_batches where id = p_batch_id for update;
  if not found then raise exception 'BATCH_TIDAK_DITEMUKAN: batch tidak ada'; end if;
  v_delta := p_new_qty - v_batch.quantity;
  if v_delta = 0 then return; end if;

  update public.stock_batches set quantity = p_new_qty where id = p_batch_id;
  insert into public.stock_movements(product_id, batch_id, type, qty_change, ref_type, note, actor_id)
  values (v_batch.product_id, p_batch_id, 'MANUAL_ADJUST', v_delta, 'MANUAL', p_reason, auth.uid());
  perform public._audit('STOCK_ADJUST', 'stock_batches', p_batch_id,
    jsonb_build_object('from', v_batch.quantity, 'to', p_new_qty, 'reason', p_reason));
end;
$$;
revoke all on function public.adjust_stock(uuid,int,text) from public, anon;
grant execute on function public.adjust_stock(uuid,int,text) to authenticated;

-- ---------- auto-cancel ----------
create or replace function public.cancel_expired_orders()
returns int language plpgsql security definer set search_path = public as $$
declare v_order record; v_count int := 0;
begin
  if auth.uid() is not null and not public.is_staff() then
    raise exception 'AKSES_DITOLAK: hanya pegawai/admin';
  end if;
  for v_order in
    select * from public.orders
    where status = 'PENDING_PAYMENT' and created_at < now() - interval '24 hours'
    for update
  loop
    perform public._restore_order_stock(v_order.id, 'Batal otomatis: pembayaran kedaluwarsa');
    update public.orders set status = 'CANCELLED', cancel_reason = 'Pembayaran kedaluwarsa (>24 jam)'
    where id = v_order.id;
    insert into public.order_events(order_id, status, note, actor_id, actor_role)
    values (v_order.id, 'CANCELLED', 'Dibatalkan otomatis karena pembayaran melewati 24 jam', null, null);
    perform public._notify(v_order.customer_id, 'Pesanan dibatalkan otomatis',
      'Pesanan ' || v_order.code || ' dibatalkan karena pembayaran melewati 24 jam.', '/pesanan/' || v_order.id);
    perform public._audit('ORDER_AUTO_CANCEL', 'orders', v_order.id, '{}'::jsonb);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.cancel_expired_orders() from public, anon;
grant execute on function public.cancel_expired_orders() to authenticated;
