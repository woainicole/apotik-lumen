-- 0006: admin RPC + penyempurnaan policy

-- customer boleh melihat profil kurir yang mengantar pesanannya
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
using (
  id = auth.uid()
  or public.is_staff()
  or (public.current_role() = 'KURIR' and exists (
        select 1 from public.orders o where o.customer_id = profiles.id and o.courier_id = auth.uid()))
  or (public.current_role() = 'CUSTOMER' and exists (
        select 1 from public.orders o where o.courier_id = profiles.id and o.customer_id = auth.uid()))
);

create or replace function public.admin_set_role(p_user_id uuid, p_role user_role)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_role() <> 'ADMIN' then raise exception 'AKSES_DITOLAK: hanya admin'; end if;
  if p_user_id = auth.uid() and p_role <> 'ADMIN' then
    raise exception 'AKSES_DITOLAK: admin tidak dapat menurunkan perannya sendiri';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
  perform public._audit('ADMIN_SET_ROLE', 'profiles', p_user_id, jsonb_build_object('role', p_role));
end;
$$;
revoke all on function public.admin_set_role(uuid,user_role) from public, anon;
grant execute on function public.admin_set_role(uuid,user_role) to authenticated;

create or replace function public.admin_set_active(p_user_id uuid, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_role() <> 'ADMIN' then raise exception 'AKSES_DITOLAK: hanya admin'; end if;
  if p_user_id = auth.uid() and not p_active then
    raise exception 'AKSES_DITOLAK: admin tidak dapat menonaktifkan dirinya sendiri';
  end if;
  update public.profiles set is_active = p_active where id = p_user_id;
  perform public._audit('ADMIN_SET_ACTIVE', 'profiles', p_user_id, jsonb_build_object('is_active', p_active));
end;
$$;
revoke all on function public.admin_set_active(uuid,boolean) from public, anon;
grant execute on function public.admin_set_active(uuid,boolean) to authenticated;

-- audit untuk perubahan master data
create or replace function public.audit_master_change(p_action text, p_entity text, p_entity_id uuid, p_meta jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.current_role() <> 'ADMIN' then raise exception 'AKSES_DITOLAK: hanya admin'; end if;
  perform public._audit(p_action, p_entity, p_entity_id, p_meta);
end;
$$;
revoke all on function public.audit_master_change(text,text,uuid,jsonb) from public, anon;
grant execute on function public.audit_master_change(text,text,uuid,jsonb) to authenticated;

-- seed / demo: izinkan admin memicu auto-cancel dari dashboard
create index if not exists notifications_created_idx on public.notifications(created_at desc);
create index if not exists opname_sessions_status_idx on public.opname_sessions(status, created_at desc);

-- audit ekspor laporan (dipanggil route handler server)
create or replace function public.log_report_export(
  p_type text, p_format text, p_from date, p_to date, p_rows int
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'AKSES_DITOLAK: hanya pegawai/admin'; end if;
  perform public._audit('REPORT_EXPORT', 'reports', null,
    jsonb_build_object('type', p_type, 'format', p_format, 'from', p_from, 'to', p_to, 'rows', p_rows));
end;
$$;
revoke all on function public.log_report_export(text,text,date,date,int) from public, anon;
grant execute on function public.log_report_export(text,text,date,date,int) to authenticated;
