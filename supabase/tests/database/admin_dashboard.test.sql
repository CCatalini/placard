-- The admin panel: who gets in, and what it tells about each account.
begin;
create extension if not exists pgtap with schema extensions;
select plan(22);

-- The local database may already have accounts: the totals are compared with these.
create temp table before as select
  (select count(*) from auth.users) as accounts,
  (select count(*) from public.garments) as garments;
grant select on before to authenticated;

insert into auth.users (id, email, created_at, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin-panel@example.com', now(), '{}'),
  ('00000000-0000-0000-0000-0000000000a2', 'ana-panel@example.com', now() - interval '10 days',
    '{"full_name": "Ana Panel", "shares_usage": true, "welcomed_at": "2026-12-01"}'),
  ('00000000-0000-0000-0000-0000000000a3', 'bea-panel@example.com', now() - interval '10 days',
    '{"full_name": "Bea Panel", "shares_usage": false, "welcomed_at": "2026-12-01"}');
insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000a1');
insert into public.garments (user_id, category) values
  ('00000000-0000-0000-0000-0000000000a2', 'top'),
  ('00000000-0000-0000-0000-0000000000a3', 'top');

-- Signed out.
set local role anon;
select throws_ok('select public.admin_dashboard(7)', '42501', null, 'signed out: no panel');
select throws_ok('select public.is_admin()', '42501', null, 'signed out: cannot even ask');
select throws_ok('select public.admin_garment_total()', '42501', null, 'signed out: no garments');

-- An ordinary account.
set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a2", "role": "authenticated"}';
select is(public.is_admin(), false, 'Ana is not an admin');
select throws_ok('select public.admin_dashboard(7)', '42501', 'not_admin', 'Ana has no panel');
select throws_ok('select public.admin_garment_total()', '42501', 'not_admin', 'nor the garments');
select throws_ok('select * from public.admins', '42501', null, 'nor the list of admins');
select throws_ok(
  $$insert into public.admins (user_id) values ('00000000-0000-0000-0000-0000000000a2')$$,
  '42501', null, 'and she cannot make herself one');
select throws_ok('select * from public.account_activity', '42501', null, 'nor the activity');

-- The admin.
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}';
select is(public.is_admin(), true, 'the admin is an admin');
select throws_ok('select public.admin_dashboard(5000)', '22023', 'bad_period', 'only known periods');
select is(
  (public.admin_dashboard(7) #>> '{accounts,total}')::int,
  (select accounts::int + 3 from before), 'counts every account');
select is(
  public.admin_garment_total(), (select garments + 2 from before), 'counts everyone''s garments');
select is(jsonb_array_length(public.admin_dashboard(7) -> 'series'), 7, 'by day');
select is(jsonb_array_length(public.admin_dashboard(84) -> 'series'), 12, 'by week');
select is(
  (select sum((bucket ->> 'joined')::int)
    from jsonb_array_elements(public.admin_dashboard(30) -> 'series') as bucket),
  (public.admin_dashboard(30) #>> '{accounts,new}')::bigint, 'the chart adds up to the total');
select ok((public.admin_dashboard(7) #>> '{active,today}')::int >= 2, 'totals include Bea');
select ok((public.admin_dashboard(7) #>> '{returning,came_back}')::int >= 2, 'both came back');

create temp view members as
  select value from jsonb_array_elements(public.admin_dashboard(7) -> 'members');
select is(
  (select value ->> 'garments' from members
    where value ->> 'id' = '00000000-0000-0000-0000-0000000000a2'),
  '1', 'Ana shares her usage: there is detail');
select is(
  (select jsonb_strip_nulls(value) - array['id', 'joined_on'] from members
    where value ->> 'id' = '00000000-0000-0000-0000-0000000000a3'),
  '{"shares_usage": false}'::jsonb, 'Bea does not: no detail');
select unalike(public.admin_dashboard(7)::text, '%Panel%', 'no names');
select unalike(public.admin_dashboard(7)::text, '%@%', 'no emails');

select * from finish();
rollback;
