-- 0004: stock opname (PRD §7.6)

create or replace function public._apply_opname(p_session_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_item record;
  v_diff int;
  v_type movement_type;
begin
  for v_item in
    select oi.*, p.name from public.opname_items oi
    join public.products p on p.id = oi.product_id
    where oi.session_id = p_session_id
  loop
    v_diff := coalesce(v_item.physical_qty, 0) - coalesce(v_item.system_qty_at_submit, v_item.system_qty_snapshot);
    if v_diff <> 0 then
      v_type := case when lower(coalesce(v_item.reason,'')) in ('kedaluwarsa','expired','kadaluarsa')
                     then 'EXPIRED_WRITEOFF'::movement_type else 'OPNAME_ADJUST'::movement_type end;
      update public.stock_batches set quantity = v_item.physical_qty where id = v_item.batch_id;
      insert into public.stock_movements(product_id, batch_id, type, qty_change, ref_type, ref_id, note, actor_id)
      values (v_item.product_id, v_item.batch_id, v_type, v_diff, 'OPNAME', p_session_id,
              concat_ws(' — ', v_item.reason, v_item.note), auth.uid());
    end if;
  end loop;

  update public.opname_sessions
  set status = 'APPLIED', approved_at = coalesce(approved_at, now())
  where id = p_session_id;

  perform public._audit('OPNAME_APPLIED', 'opname_sessions', p_session_id, '{}'::jsonb);
end;
$$;
revoke all on function public._apply_opname(uuid) from public, anon, authenticated;

create or replace function public.create_opname(p_scope jsonb, p_note text default null)
returns public.opname_sessions language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_code text;
  v_date text := to_char(now() at time zone 'Asia/Jakarta','YYYYMMDD');
  v_seq int;
  v_type text := upper(coalesce(p_scope->>'type','ALL'));
  v_ids uuid[];
  v_session public.opname_sessions%rowtype;
  v_conflict text;
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  if v_type not in ('ALL','CATEGORY','PRODUCTS') then
    raise exception 'CAKUPAN_TIDAK_VALID: gunakan ALL, CATEGORY, atau PRODUCTS';
  end if;

  if v_type <> 'ALL' then
    if jsonb_typeof(p_scope->'ids') is distinct from 'array' or jsonb_array_length(p_scope->'ids') = 0 then
      raise exception 'CAKUPAN_TIDAK_VALID: pilih minimal satu id';
    end if;
    select array_agg(value::uuid) into v_ids from jsonb_array_elements_text(p_scope->'ids');
  end if;

  -- satu batch hanya boleh ada di satu sesi aktif
  select s.code into v_conflict
  from public.opname_items oi
  join public.opname_sessions s on s.id = oi.session_id
  join public.stock_batches b on b.id = oi.batch_id
  where s.status in ('DRAFT','PENDING_APPROVAL')
    and (
      v_type = 'ALL'
      or (v_type = 'CATEGORY' and b.product_id in (select id from public.products where category_id = any(v_ids)))
      or (v_type = 'PRODUCTS' and b.product_id = any(v_ids))
    )
  limit 1;
  if v_conflict is not null then
    raise exception 'SESI_GANDA: batch sudah tercakup di sesi aktif %', v_conflict;
  end if;

  perform pg_advisory_xact_lock(hashtext('lumen_opname_code'));
  select count(*) + 1 into v_seq from public.opname_sessions where code like 'OPN-' || v_date || '-%';
  loop
    v_code := 'OPN-' || v_date || '-' || lpad(v_seq::text, 3, '0');
    exit when not exists (select 1 from public.opname_sessions where code = v_code);
    v_seq := v_seq + 1;
  end loop;

  insert into public.opname_sessions(code, status, scope, note, created_by)
  values (v_code, 'DRAFT', p_scope, p_note, auth.uid())
  returning * into v_session;

  insert into public.opname_items(session_id, product_id, batch_id, system_qty_snapshot)
  select v_session.id, b.product_id, b.id, b.quantity
  from public.stock_batches b
  join public.products p on p.id = b.product_id
  where (v_type = 'ALL')
     or (v_type = 'CATEGORY' and p.category_id = any(v_ids))
     or (v_type = 'PRODUCTS' and b.product_id = any(v_ids));

  perform public._audit('OPNAME_CREATE', 'opname_sessions', v_session.id,
    jsonb_build_object('scope', p_scope));
  return v_session;
end;
$$;
revoke all on function public.create_opname(jsonb,text) from public, anon;
grant execute on function public.create_opname(jsonb,text) to authenticated;

create or replace function public.save_opname_items(p_session_id uuid, p_items jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_session public.opname_sessions%rowtype;
  v_item jsonb;
  v_physical int;
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  select * into v_session from public.opname_sessions where id = p_session_id for update;
  if not found then raise exception 'SESI_TIDAK_DITEMUKAN: sesi opname tidak ada'; end if;
  if v_session.status <> 'DRAFT' then raise exception 'SESI_TERKUNCI: sesi sudah disubmit dan tidak bisa diubah'; end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_physical := (v_item->>'physical_qty')::int;
    if v_physical is not null and v_physical < 0 then
      raise exception 'STOK_NEGATIF: qty fisik tidak boleh negatif';
    end if;

    update public.opname_items set
      physical_qty = v_physical,
      reason = nullif(trim(v_item->>'reason'),''),
      note = nullif(trim(v_item->>'note'),'')
    where id = (v_item->>'item_id')::uuid and session_id = p_session_id;

    if not found then raise exception 'ITEM_TIDAK_VALID: item bukan bagian dari sesi ini'; end if;
  end loop;
end;
$$;
revoke all on function public.save_opname_items(uuid,jsonb) from public, anon;
grant execute on function public.save_opname_items(uuid,jsonb) to authenticated;

create or replace function public.submit_opname(p_session_id uuid, p_confirm_drift boolean default false)
returns public.opname_sessions language plpgsql security definer set search_path = public as $$
declare
  v_session public.opname_sessions%rowtype;
  v_item record;
  v_current int;
  v_diff int;
  v_total int := 0;
  v_drift_count int := 0;
  v_threshold int := public._setting_int('opname_approval_threshold', 500000);
  v_price int;
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  select * into v_session from public.opname_sessions where id = p_session_id for update;
  if not found then raise exception 'SESI_TIDAK_DITEMUKAN: sesi opname tidak ada'; end if;
  if v_session.status <> 'DRAFT' then raise exception 'SESI_TERKUNCI: sesi sudah disubmit'; end if;
  if not exists (select 1 from public.opname_items where session_id = p_session_id) then
    raise exception 'SESI_KOSONG: tidak ada batch dalam cakupan sesi ini';
  end if;

  if exists (select 1 from public.opname_items where session_id = p_session_id and physical_qty is null) then
    raise exception 'BELUM_LENGKAP: semua item wajib diisi qty fisiknya';
  end if;

  for v_item in select * from public.opname_items where session_id = p_session_id loop
    select quantity into v_current from public.stock_batches where id = v_item.batch_id for update;
    if v_current is null then raise exception 'BATCH_HILANG: batch tidak ditemukan'; end if;

    update public.opname_items
    set system_qty_at_submit = v_current,
        drifted = (v_current <> v_item.system_qty_snapshot)
    where id = v_item.id;

    if v_current <> v_item.system_qty_snapshot then v_drift_count := v_drift_count + 1; end if;

    v_diff := v_item.physical_qty - v_current;
    if v_diff <> 0 and coalesce(trim(v_item.reason),'') = '' then
      raise exception 'ALASAN_WAJIB: item % selisih % tanpa alasan', v_item.batch_id, v_diff;
    end if;

    select coalesce(cost_price, price) into v_price from public.products where id = v_item.product_id;
    v_total := v_total + abs(v_diff) * coalesce(v_price, 0);
  end loop;

  if v_drift_count > 0 and not p_confirm_drift then
    raise exception 'DRIFT_PERLU_KONFIRMASI: % item berubah sejak snapshot, konfirmasi ulang diperlukan', v_drift_count;
  end if;

  update public.opname_sessions
  set submitted_at = now(), total_abs_diff_value = v_total,
      status = case when v_total <= v_threshold then 'APPLIED'::opname_status
                    else 'PENDING_APPROVAL'::opname_status end
  where id = p_session_id;

  if v_total <= v_threshold then
    perform public._apply_opname(p_session_id);
  else
    insert into public.notifications(user_id, title, body, link)
    select p.id, 'Opname menunggu approval',
           'Sesi ' || v_session.code || ' memiliki selisih ' || v_total || ' dan perlu persetujuan admin.',
           '/admin/opname'
    from public.profiles p where p.role = 'ADMIN' and p.is_active;
    perform public._audit('OPNAME_SUBMIT_PENDING', 'opname_sessions', p_session_id,
      jsonb_build_object('total_abs_diff_value', v_total));
  end if;

  select * into v_session from public.opname_sessions where id = p_session_id;
  return v_session;
end;
$$;
revoke all on function public.submit_opname(uuid,boolean) from public, anon;
grant execute on function public.submit_opname(uuid,boolean) to authenticated;

create or replace function public.approve_opname(p_session_id uuid)
returns public.opname_sessions language plpgsql security definer set search_path = public as $$
declare v_session public.opname_sessions%rowtype;
begin
  if public.current_role() <> 'ADMIN' then raise exception 'AKSES_DITOLAK: hanya admin yang boleh menyetujui opname'; end if;
  select * into v_session from public.opname_sessions where id = p_session_id for update;
  if not found then raise exception 'SESI_TIDAK_DITEMUKAN: sesi opname tidak ada'; end if;
  if v_session.status <> 'PENDING_APPROVAL' then raise exception 'STATUS_TIDAK_VALID: sesi tidak menunggu approval'; end if;

  update public.opname_sessions set approved_by = auth.uid(), approved_at = now() where id = p_session_id;
  perform public._apply_opname(p_session_id);
  perform public._notify(v_session.created_by, 'Opname disetujui',
    'Sesi ' || v_session.code || ' telah disetujui dan stok diperbarui.', '/pegawai/opname/' || p_session_id);
  perform public._audit('OPNAME_APPROVE', 'opname_sessions', p_session_id, '{}'::jsonb);

  select * into v_session from public.opname_sessions where id = p_session_id;
  return v_session;
end;
$$;
revoke all on function public.approve_opname(uuid) from public, anon;
grant execute on function public.approve_opname(uuid) to authenticated;

create or replace function public.reject_opname(p_session_id uuid, p_reason text)
returns public.opname_sessions language plpgsql security definer set search_path = public as $$
declare v_session public.opname_sessions%rowtype;
begin
  if public.current_role() <> 'ADMIN' then raise exception 'AKSES_DITOLAK: hanya admin yang boleh menolak opname'; end if;
  if coalesce(trim(p_reason),'') = '' then raise exception 'ALASAN_WAJIB: isi alasan penolakan'; end if;
  select * into v_session from public.opname_sessions where id = p_session_id for update;
  if not found then raise exception 'SESI_TIDAK_DITEMUKAN: sesi opname tidak ada'; end if;
  if v_session.status <> 'PENDING_APPROVAL' then raise exception 'STATUS_TIDAK_VALID: sesi tidak menunggu approval'; end if;

  update public.opname_sessions
  set status = 'REJECTED', reject_reason = p_reason, approved_by = auth.uid(), approved_at = now()
  where id = p_session_id;

  perform public._notify(v_session.created_by, 'Opname ditolak',
    'Sesi ' || v_session.code || ' ditolak: ' || p_reason || '. Stok tidak diubah.', '/pegawai/opname/' || p_session_id);
  perform public._audit('OPNAME_REJECT', 'opname_sessions', p_session_id, jsonb_build_object('reason', p_reason));

  select * into v_session from public.opname_sessions where id = p_session_id;
  return v_session;
end;
$$;
revoke all on function public.reject_opname(uuid,text) from public, anon;
grant execute on function public.reject_opname(uuid,text) to authenticated;
