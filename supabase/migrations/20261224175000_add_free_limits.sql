-- Limits of the free version: 50 garments per user, and AI requests that failed
-- don't count for the daily limit.

create function public.check_garment_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- One at a time per user: garments saved together can't go over the limit.
  perform pg_advisory_xact_lock(hashtextextended('garment_limit:' || new.user_id, 0));
  if (select count(*) from public.garments where user_id = new.user_id) >= 50 then
    -- The app looks for this message.
    raise exception 'garment_limit' using hint = 'The free version allows 50 garments.';
  end if;
  return new;
end;
$$;

revoke execute on function public.check_garment_limit() from public, anon, authenticated;

create trigger garments_limit
  before insert on public.garments
  for each row execute function public.check_garment_limit();

-- AI usage ------------------------------------------------------------------

create function public.refund_ai_use(user_id uuid, feature text)
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.ai_usage as usage
  set uses = usage.uses - 1
  where usage.user_id = refund_ai_use.user_id
    and usage.feature = refund_ai_use.feature
    and usage.used_on = (now() at time zone 'America/Argentina/Buenos_Aires')::date
    and usage.uses > 0;
$$;

create function public.ai_uses_today(user_id uuid, feature text)
returns integer
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(sum(usage.uses), 0)::integer
  from public.ai_usage as usage
  where usage.user_id = ai_uses_today.user_id
    and usage.feature = ai_uses_today.feature
    and usage.used_on = (now() at time zone 'America/Argentina/Buenos_Aires')::date;
$$;

revoke execute on function public.refund_ai_use, public.ai_uses_today
  from public, anon, authenticated;
grant execute on function public.refund_ai_use, public.ai_uses_today to service_role;
