-- MVP 2a: outfits. The app calls them "outfits"; the tables keep the name of the
-- data model. Every outfit shown is stored, so we can measure how many get saved.

create table public.looks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  occasion text not null check (occasion in ('uni', 'work', 'night', 'weekend', 'event')),
  weather text not null check (weather in ('cold', 'mild', 'hot')),
  is_rainy boolean not null default false,
  source text not null check (source in ('rules', 'ai')),
  saved boolean not null default false,
  created_at timestamptz not null default now(),
  -- Target of the composite foreign key in look_items.
  unique (id, user_id)
);

create index looks_saved_idx on public.looks (user_id, created_at desc) where saved;

alter table public.looks enable row level security;

create policy "Users can view their own looks"
  on public.looks for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own looks"
  on public.looks for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can update their own looks"
  on public.looks for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- look_items ----------------------------------------------------------------

create table public.look_items (
  look_id uuid not null,
  garment_id uuid not null,
  user_id uuid not null default auth.uid(),
  position smallint not null check (position >= 0),
  primary key (look_id, garment_id),
  -- Including user_id ensures that the look and the garment have the same owner.
  foreign key (look_id, user_id) references public.looks (id, user_id) on delete cascade,
  foreign key (garment_id, user_id) references public.garments (id, user_id) on delete cascade
);

create index look_items_garment_id_idx on public.look_items (garment_id);

alter table public.look_items enable row level security;

create policy "Users can view their own look items"
  on public.look_items for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own look items"
  on public.look_items for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- create_looks --------------------------------------------------------------

-- Stores looks with their garments in a single transaction, so none is left
-- half saved. Returns the ids in the order of the argument. It runs with the
-- permissions of the caller: RLS applies.
create function public.create_looks(
  occasion text,
  weather text,
  is_rainy boolean,
  source text,
  -- One array of garment ids per look.
  outfits jsonb,
  saved boolean default false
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
    insert into public.looks (occasion, weather, is_rainy, source, saved)
    values (
      create_looks.occasion, create_looks.weather, create_looks.is_rainy,
      create_looks.source, create_looks.saved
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

-- API privileges ------------------------------------------------------------

revoke all on public.looks, public.look_items from anon, authenticated;
grant select, insert on public.looks, public.look_items to authenticated;
-- The only thing that changes in a look is whether it is saved.
grant update (saved) on public.looks to authenticated;
grant all on public.looks, public.look_items to service_role;

revoke execute on function public.create_looks from public, anon;
grant execute on function public.create_looks to authenticated;
