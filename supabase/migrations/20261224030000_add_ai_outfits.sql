-- MVP 2b: outfits with AI, what the user asked for in her own words, and likes.

alter table public.looks
  add column prompt text check (char_length(btrim(prompt)) between 1 and 200),
  add column liked boolean not null default false;

grant update (liked) on public.looks to authenticated;

-- Same as before, plus the prompt. Calls without it keep working.
drop function public.create_looks(text, text, boolean, text, jsonb, boolean);

create function public.create_looks(
  occasion text,
  weather text,
  is_rainy boolean,
  source text,
  -- One array of garment ids per look.
  outfits jsonb,
  saved boolean default false,
  prompt text default null
)
returns uuid[]
language plpgsql
security invoker
set search_path = ''
as $$
declare
  outfit jsonb;
  new_look_id uuid;
  look_ids uuid[] := '{}';
begin
  for outfit in select value from jsonb_array_elements(outfits) with ordinality order by ordinality
  loop
    insert into public.looks (occasion, weather, is_rainy, source, saved, prompt)
    values (
      create_looks.occasion, create_looks.weather, create_looks.is_rainy,
      create_looks.source, create_looks.saved, create_looks.prompt
    )
    returning id into new_look_id;

    insert into public.look_items (look_id, garment_id, position)
    select new_look_id, item.value::uuid, item.ordinality - 1
    from jsonb_array_elements_text(outfit) with ordinality as item;

    look_ids := look_ids || new_look_id;
  end loop;
  return look_ids;
end;
$$;

revoke execute on function public.create_looks from public, anon;
grant execute on function public.create_looks to authenticated;

-- look_results --------------------------------------------------------------

-- Rules against AI: how many of the outfits shown were saved and liked. Only for
-- the dashboard; the app can't read it.
create view public.look_results
with (security_invoker = true)
as
select
  source,
  count(*) as shown,
  count(*) filter (where saved) as saved,
  count(*) filter (where liked) as liked,
  round(100.0 * count(*) filter (where saved) / count(*), 1) as saved_percent,
  round(100.0 * count(*) filter (where liked) / count(*), 1) as liked_percent
from public.looks
group by source;

revoke all on public.look_results from anon, authenticated;

-- ai_usage ------------------------------------------------------------------

-- AI requests per user, feature and day. Only the Edge Functions touch it.
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  feature text not null check (feature in ('outfits', 'garments')),
  used_on date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  uses integer not null default 1,
  primary key (user_id, feature, used_on)
);

-- Without policies: nobody reaches it from the app.
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant all on public.ai_usage to service_role;

-- Counts one more use. Returns false, without counting it, once at the limit.
create function public.count_ai_use(user_id uuid, feature text, daily_limit integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.ai_usage as usage (user_id, feature)
  values (count_ai_use.user_id, count_ai_use.feature)
  on conflict on constraint ai_usage_pkey do update set uses = usage.uses + 1
  where usage.uses < count_ai_use.daily_limit;
  return found;
end;
$$;

revoke execute on function public.count_ai_use from public, anon, authenticated;
grant execute on function public.count_ai_use to service_role;
