-- MVP 1: profiles, garments and wear logs.
-- Every table has RLS: each user can only reach her own rows.

-- profiles ------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),
  neighborhood text check (char_length(neighborhood) between 1 and 60),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Creates the profile on sign-up. It must never raise: an error here would
-- block the sign-up itself. Google sends the name in the user metadata.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(
      btrim(left(btrim(coalesce(
        new.raw_user_meta_data ->> 'full_name',
        new.raw_user_meta_data ->> 'name'
      )), 60)),
      ''
    )
  );
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts created before this migration.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- garments ------------------------------------------------------------------

create table public.garments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  category text not null
    check (category in ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory')),
  color_name text check (char_length(color_name) between 1 and 30),
  color_hex text check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  -- A garment can suit several seasons (jeans, for example).
  seasons text[] not null check (
    cardinality(seasons) > 0
    and array_position(seasons, null) is null
    and seasons <@ array['summer', 'mid', 'winter']
  ),
  -- 1 = relaxed, 2 = smart casual, 3 = elegant
  formality smallint not null check (formality between 1 and 3),
  photo_path text,
  thumb_path text,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  -- Target of the composite foreign key in wear_logs.
  unique (id, user_id)
);

create index garments_user_id_created_at_idx
  on public.garments (user_id, created_at desc);

alter table public.garments enable row level security;

create policy "Users can view their own garments"
  on public.garments for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own garments"
  on public.garments for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own garments"
  on public.garments for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own garments"
  on public.garments for delete to authenticated
  using ((select auth.uid()) = user_id);

-- wear_logs -----------------------------------------------------------------

create table public.wear_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  garment_id uuid not null,
  -- The database clock is UTC: after 21:00 in Buenos Aires, current_date is
  -- already tomorrow.
  worn_on date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  -- One use per garment per day, so tapping "Lo uso hoy" twice counts once.
  unique (garment_id, worn_on),
  -- Including user_id ensures the garment belongs to whoever logs the use.
  -- RLS alone doesn't, because foreign key checks bypass it.
  foreign key (garment_id, user_id)
    references public.garments (id, user_id) on delete cascade
);

create index wear_logs_user_id_worn_on_idx
  on public.wear_logs (user_id, worn_on desc);

alter table public.wear_logs enable row level security;

create policy "Users can view their own wear logs"
  on public.wear_logs for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own wear logs"
  on public.wear_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own wear logs"
  on public.wear_logs for delete to authenticated
  using ((select auth.uid()) = user_id);

-- garment_usage -------------------------------------------------------------

-- security_invoker makes the view apply the RLS of whoever queries it. Without
-- it, the view would run as its owner and show everyone's garments.
create view public.garment_usage
with (security_invoker = true) as
select
  g.id as garment_id,
  g.user_id,
  count(w.id)::integer as wear_count,
  max(w.worn_on) as last_worn_on
from public.garments g
left join public.wear_logs w on w.garment_id = g.id
group by g.id;

-- API privileges ------------------------------------------------------------

-- Explicit, so they don't depend on the project's default privileges.
-- Signed-out visitors (anon) get nothing.
revoke all on public.profiles, public.garments, public.wear_logs, public.garment_usage
  from anon, authenticated;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.garments to authenticated;
grant select, insert, delete on public.wear_logs to authenticated;
grant select on public.garment_usage to authenticated;

grant all on public.profiles, public.garments, public.wear_logs to service_role;
grant select on public.garment_usage to service_role;
