-- The admin panel (/admins in the app). The app is public, so who gets in and what
-- comes out is decided here, not in the screen.

-- admins --------------------------------------------------------------------

-- Rows are added by hand in the SQL editor: see "Panel de administración" in the README.
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Without policies or privileges: nobody reaches it from the app.
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;
grant all on public.admins to service_role;

-- security definer because the caller can't read public.admins. It only ever
-- answers about the caller.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- account_activity ----------------------------------------------------------

-- The days on which each account did something: added a garment, got or put
-- together an outfit, logged a use or asked the AI. Opening the app and only
-- looking doesn't count; that is in PostHog, for those who agreed to share it.
create view public.account_activity
with (security_invoker = true)
as
select user_id, (created_at at time zone 'America/Argentina/Buenos_Aires')::date as day
from public.garments
union
select user_id, (created_at at time zone 'America/Argentina/Buenos_Aires')::date from public.looks
union
select user_id, worn_on from public.wear_logs
union
select user_id, worn_on from public.look_wears
union
select user_id, used_on from public.ai_usage where uses > 0;

revoke all on public.account_activity from anon, authenticated;

-- admin_dashboard -----------------------------------------------------------

-- Everything the panel shows, for the last period_days days with today included.
-- Totals count every account. The detail of one account only comes out if she
-- agreed to share how she uses the app, and never with her name or email: that is
-- what the app promises her.
create function public.admin_dashboard(period_days integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  today constant date := (now() at time zone 'America/Argentina/Buenos_Aires')::date;
  first_day constant date := today - period_days + 1;
  -- Long periods are drawn by week.
  bucket_days constant integer := case when period_days > 31 then 7 else 1 end;
  -- Requests per day of the free version: dailyLimit in functions/build-outfits.
  outfit_requests_limit constant integer := 10;
begin
  if not public.is_admin() then
    raise exception 'not_admin' using errcode = '42501';
  end if;
  if period_days is null or period_days not in (7, 30, 84) then
    raise exception 'bad_period' using errcode = '22023';
  end if;

  return (
    with accounts as (
      select
        id,
        (created_at at time zone 'America/Argentina/Buenos_Aires')::date as joined_on,
        raw_user_meta_data ->> 'welcomed_at' is not null as is_welcomed,
        coalesce(raw_user_meta_data ->> 'shares_usage' = 'true', false) as shares_usage
      from auth.users
    ),
    activity as (
      select account.id, account.joined_on, activity.day
      from public.account_activity as activity
      join accounts as account on account.id = activity.user_id
      where activity.day <= today
    ),
    garment_counts as (
      select user_id, count(*) as garments from public.garments group by user_id
    )
    select jsonb_build_object(
      'today', today,
      'first_day', first_day,
      'bucket_days', bucket_days,

      'accounts', (
        select jsonb_build_object(
          'total', count(*),
          'new', count(*) filter (where joined_on >= first_day),
          'new_before', count(*) filter (
            where joined_on >= first_day - period_days and joined_on < first_day),
          'sharing_usage', count(*) filter (where shares_usage)
        ) from accounts
      ),

      'active', (
        select jsonb_build_object(
          'today', count(distinct id) filter (where day = today),
          'week', count(distinct id) filter (where day > today - 7),
          'period', count(distinct id) filter (where day >= first_day),
          'period_before', count(distinct id) filter (
            where day >= first_day - period_days and day < first_day)
        ) from activity
      ),

      -- Of the accounts that are at least a week old, how many did something a week
      -- or more after joining.
      'returning', (
        select jsonb_build_object(
          'total', count(*),
          'came_back', count(*) filter (where exists (
            select 1 from activity
            where activity.id = account.id and activity.day >= account.joined_on + 7))
        )
        from accounts as account where account.joined_on <= today - 7
      ),

      'series', (
        select jsonb_agg(jsonb_build_object(
          'day', bucket.start,
          'active', (
            select count(distinct id) from activity
            where day >= bucket.start and day < bucket.start + bucket_days),
          'joined', (
            select count(*) from accounts
            where joined_on >= bucket.start and joined_on < bucket.start + bucket_days)
        ) order by bucket.start)
        from (
          select first_day + step as start
          from generate_series(0, period_days - 1, bucket_days) as step
        ) as bucket
      ),

      -- How far each account got, whenever it joined.
      'steps', (
        select jsonb_build_object(
          'joined', count(*),
          'welcomed', count(*) filter (where is_welcomed),
          'garment', count(*) filter (where exists (
            select 1 from public.garments where user_id = accounts.id)),
          'outfit', count(*) filter (where exists (
            select 1 from public.looks where user_id = accounts.id)),
          'worn', count(*) filter (where exists (
            select 1 from public.wear_logs where user_id = accounts.id))
        ) from accounts
      ),

      'usage', jsonb_build_object(
        'garments_added', (
          select count(*) from public.garments
          where (created_at at time zone 'America/Argentina/Buenos_Aires')::date >= first_day),
        'garment_uses', (
          select count(*) from public.wear_logs where worn_on between first_day and today),
        'outfit_uses', (
          select count(*) from public.look_wears where worn_on between first_day and today),
        'ai_outfits', (
          select count(*) from public.looks
          where source = 'ai'
            and (created_at at time zone 'America/Argentina/Buenos_Aires')::date >= first_day),
        'ai_outfits_saved', (
          select count(*) from public.looks
          where source = 'ai' and saved
            and (created_at at time zone 'America/Argentina/Buenos_Aires')::date >= first_day),
        'manual_outfits', (
          select count(*) from public.looks
          where source = 'manual'
            and (created_at at time zone 'America/Argentina/Buenos_Aires')::date >= first_day),
        'ai_outfit_requests', (
          select coalesce(sum(uses), 0) from public.ai_usage
          where feature = 'outfits' and used_on between first_day and today),
        'ai_photo_requests', (
          select coalesce(sum(uses), 0) from public.ai_usage
          where feature = 'garments' and used_on between first_day and today)
      ),

      -- There are no premium accounts yet. These are the ones the free limits hold back.
      'premium', jsonb_build_object(
        'near_garment_limit', (select count(*) from garment_counts where garments >= 40),
        'reached_ai_limit', (
          select count(distinct user_id) from public.ai_usage
          where feature = 'outfits' and uses >= outfit_requests_limit
            and used_on between first_day and today)
      ),

      'members', (
        select coalesce(jsonb_agg(to_jsonb(member) order by
          member.last_active_on desc nulls last, member.joined_on desc, member.id), '[]')
        from (
          select
            account.id,
            account.joined_on,
            account.shares_usage,
            detail.last_active_on,
            detail.active_days,
            detail.garments,
            detail.saved_outfits
          from accounts as account
          left join lateral (
            select
              (select max(day) from activity where activity.id = account.id) as last_active_on,
              (select count(*) from activity
                where activity.id = account.id and day >= first_day) as active_days,
              (select count(*) from public.garments where user_id = account.id) as garments,
              (select count(*) from public.looks
                where user_id = account.id and saved) as saved_outfits
          ) as detail on account.shares_usage
          order by detail.last_active_on desc nulls last, account.joined_on desc, account.id
          limit 100
        ) as member
      )
    )
  );
end;
$$;

revoke execute on function public.admin_dashboard(integer) from public, anon;
grant execute on function public.admin_dashboard(integer) to authenticated;
