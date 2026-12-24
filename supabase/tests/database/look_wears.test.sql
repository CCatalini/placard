-- Uses of outfits. Two users, Ana and Bea: each one must only reach her own.
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bea@example.com');
insert into public.garments (id, user_id, category) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'top'),
  ('20000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'bottom'),
  ('30000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'top');
insert into public.looks (id, user_id, occasion, weather, source) values
  ('a1000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a', 'uni', 'mild', 'rules'),
  ('a2000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-00000000000a', 'uni', 'mild', 'rules');
-- Both share the bottom.
insert into public.look_items (look_id, garment_id, user_id, position) values
  ('a1000000-0000-0000-0000-000000000000', '10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 0),
  ('a1000000-0000-0000-0000-000000000000', '20000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 1),
  ('a2000000-0000-0000-0000-000000000000', '30000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 0),
  ('a2000000-0000-0000-0000-000000000000', '20000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 1);

-- Ana -----------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

-- She logged the first top on its own page.
insert into public.wear_logs (garment_id, worn_on)
values ('10000000-0000-0000-0000-00000000000a', '2026-12-20');

select lives_ok(
  $$select public.wear_look('a1000000-0000-0000-0000-000000000000', '2026-12-20')$$,
  'Ana wears an outfit');
select lives_ok(
  $$select public.wear_look('a1000000-0000-0000-0000-000000000000', '2026-12-20')$$,
  'wearing it twice in a day is fine');
select is((select count(*) from public.look_wears), 1::bigint, 'and counts once');
select is((select count(*) from public.wear_logs), 2::bigint, 'its garments are worn too');

select public.wear_look('a2000000-0000-0000-0000-000000000000', '2026-12-20');
select is((select count(*) from public.wear_logs), 3::bigint, 'a shared garment counts once');

select public.unwear_look('a1000000-0000-0000-0000-000000000000', '2026-12-20');
select is((select count(*) from public.look_wears), 1::bigint, 'undoing takes away the use of that outfit');
select is((select count(*) from public.wear_logs), 3::bigint,
  'but not the use logged by hand, nor the one shared with another outfit');

select public.unwear_look('a2000000-0000-0000-0000-000000000000', '2026-12-20');
select results_eq(
  'select garment_id from public.wear_logs',
  $$values ('10000000-0000-0000-0000-00000000000a'::uuid)$$,
  'undoing both leaves only the use logged by hand');

select public.wear_look('a1000000-0000-0000-0000-000000000000', '2026-12-21');

-- Bea -----------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select is_empty('select * from public.look_wears', 'Bea does not see Ana''s uses');
select throws_ok(
  $$select public.wear_look('a1000000-0000-0000-0000-000000000000', '2026-12-22')$$,
  '23503', null, 'Bea cannot wear Ana''s outfit');
select public.unwear_look('a1000000-0000-0000-0000-000000000000', '2026-12-21');
select is_empty('delete from public.look_wears returning look_id', 'Bea cannot delete Ana''s uses');

-- Signed out ----------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select throws_ok('select * from public.look_wears', '42501', null, 'signed-out visitors cannot read uses');
select throws_ok(
  $$select public.wear_look('a1000000-0000-0000-0000-000000000000', '2026-12-22')$$,
  '42501', null, 'signed-out visitors cannot wear outfits');

reset role;
select is((select count(*) from public.look_wears), 1::bigint, 'Ana''s use is still there');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*) from public.look_wears), 0::bigint, 'deleting the account deletes its uses');

select * from finish();
rollback;
