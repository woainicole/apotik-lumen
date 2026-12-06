-- 0008: perbaikan hasil tes RLS live
-- Policy products_select berlaku untuk anon dan memanggil public.is_staff().
-- Fungsi ini security definer dan mengembalikan false untuk anon, jadi aman
-- diberikan hak eksekusi ke anon (bukan current_role()).
grant execute on function public.is_staff() to anon;
