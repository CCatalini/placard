-- How many garments there are now, of every account. Deleted ones don't count.
-- The panel divides it by the accounts that admin_dashboard counts.
create function public.admin_garment_total()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  return (select count(*) from public.garments);
end;
$$;

revoke execute on function public.admin_garment_total() from public, anon;
grant execute on function public.admin_garment_total() to authenticated;
