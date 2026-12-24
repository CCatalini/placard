-- Uses of a whole outfit, to tell the ones she wears from the ideas she only saved.
-- Until now "Lo uso hoy" in an outfit only logged a use of each garment.

create table public.look_wears (
  look_id uuid not null,
  user_id uuid not null default auth.uid(),
  -- The day in Buenos Aires, like in wear_logs.
  worn_on date not null default (now() at time zone 'America/Argentina/Buenos_Aires')::date,
  -- One use per outfit per day.
  primary key (look_id, worn_on),
  -- Including user_id ensures that the look belongs to whoever logs the use.
  foreign key (look_id, user_id) references public.looks (id, user_id) on delete cascade
);

create index look_wears_user_id_worn_on_idx on public.look_wears (user_id, worn_on desc);

alter table public.look_wears enable row level security;

create policy "Users can view their own look wears"
  on public.look_wears for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Users can add their own look wears"
  on public.look_wears for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Users can delete their own look wears"
  on public.look_wears for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Tells the uses that came with an outfit from the ones logged garment by garment,
-- so undoing the outfit doesn't take away the second ones.
alter table public.wear_logs add column from_look boolean not null default false;

-- wear_look / unwear_look ---------------------------------------------------

-- Logs the use of an outfit and of its garments in a single transaction. Both
-- functions run with the permissions of the caller: RLS applies.
create function public.wear_look(look_id uuid, day date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.look_wears (look_id, worn_on)
  values (wear_look.look_id, wear_look.day)
  on conflict on constraint look_wears_pkey do nothing;

  insert into public.wear_logs (garment_id, worn_on, from_look)
  select item.garment_id, wear_look.day, true
  from public.look_items as item
  where item.look_id = wear_look.look_id
  on conflict on constraint wear_logs_garment_id_worn_on_key do nothing;
end;
$$;

create function public.unwear_look(look_id uuid, day date)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  delete from public.look_wears as wear
  where wear.look_id = unwear_look.look_id and wear.worn_on = unwear_look.day;

  delete from public.wear_logs as log
  using public.look_items as item
  where item.look_id = unwear_look.look_id
    and log.garment_id = item.garment_id
    and log.worn_on = unwear_look.day
    and log.from_look
    -- Another outfit of that day may share the garment.
    and not exists (
      select 1
      from public.look_wears as other_wear
      join public.look_items as other_item on other_item.look_id = other_wear.look_id
      where other_wear.worn_on = unwear_look.day
        and other_item.garment_id = item.garment_id
    );
end;
$$;

-- API privileges ------------------------------------------------------------

revoke all on public.look_wears from anon, authenticated;
grant select, insert, delete on public.look_wears to authenticated;
grant all on public.look_wears to service_role;

revoke execute on function public.wear_look, public.unwear_look from public, anon;
grant execute on function public.wear_look, public.unwear_look to authenticated;
