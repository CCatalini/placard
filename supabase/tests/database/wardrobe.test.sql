-- Two users, Ana and Bea: each one must only reach her own wardrobe.
begin;
create extension if not exists pgtap with schema extensions;
select plan(30);

-- Sign-up creates the profile -----------------------------------------------

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com', '{"full_name": "Ana"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bea@example.com', '{}'),
  ('00000000-0000-0000-0000-00000000000c', 'cleo@example.com',
    jsonb_build_object('name', repeat('x', 59) || ' ' || repeat('x', 40)));

select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000a'),
  'Ana', 'sign-up copies the name into the profile');
select is(
  (select count(*) from public.profiles
    where id = '00000000-0000-0000-0000-00000000000b' and display_name is null),
  1::bigint, 'sign-up without a name still creates the profile');
select is(
  (select display_name from public.profiles where id = '00000000-0000-0000-0000-00000000000c'),
  repeat('x', 59), 'a very long name is shortened instead of blocking the sign-up');

select is(
  (select count(*) from pg_class
    where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity),
  0::bigint, 'every public table has RLS enabled');

-- Ana -----------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$insert into public.garments (id, name, category, color_name, color_hex, seasons, formality) values
    ('10000000-0000-0000-0000-00000000000a', 'Jean recto', 'bottom', 'Azul', '#3c5a85', '{summer,mid,winter}', 1),
    ('20000000-0000-0000-0000-00000000000a', 'Tapado camel', 'outerwear', 'Camel', '#b88a5a', '{winter}', 3)$$,
  'Ana adds garments');
select lives_ok(
  $$insert into public.wear_logs (garment_id, worn_on) values
    ('10000000-0000-0000-0000-00000000000a', '2026-12-01'),
    ('10000000-0000-0000-0000-00000000000a', '2026-12-10')$$,
  'Ana logs two uses');
select throws_ok(
  $$insert into public.wear_logs (garment_id, worn_on)
    values ('10000000-0000-0000-0000-00000000000a', '2026-12-10')$$,
  '23505', null, 'the same garment counts once per day');
select results_eq(
  'select wear_count, last_worn_on from public.garment_usage order by wear_count desc',
  $$values (2, '2026-12-10'::date), (0, null)$$,
  'the view counts uses and includes garments never worn');

select throws_ok(
  $$insert into public.garments (name, category, seasons, formality) values ('X', 'hat', '{summer}', 1)$$,
  '23514', null, 'unknown category is rejected');
select lives_ok(
  $$with added as (insert into public.garments (category) values ('shoes') returning id)
    select * from added$$,
  'only the category is required');
select throws_ok(
  $$insert into public.garments (name, category, seasons, formality) values ('X', 'top', '{}', 1)$$,
  '23514', null, 'an empty list of seasons is rejected');
select throws_ok(
  $$insert into public.garments (name, category, seasons, formality) values ('X', 'top', '{summer,null}', 1)$$,
  '23514', null, 'a null season is rejected');
select throws_ok(
  $$insert into public.garments (name, category, color_hex, seasons, formality) values ('X', 'top', 'red', '{summer}', 1)$$,
  '23514', null, 'invalid color is rejected');

-- Bea -----------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select is_empty('select * from public.garments', 'Bea does not see Ana''s garments');
select is_empty('select * from public.wear_logs', 'Bea does not see Ana''s uses');
select is_empty('select * from public.garment_usage', 'Bea does not see Ana''s usage through the view');
select is((select count(*) from public.profiles), 1::bigint, 'Bea only sees her own profile');

select throws_ok(
  $$insert into public.garments (user_id, name, category, seasons, formality)
    values ('00000000-0000-0000-0000-00000000000a', 'X', 'top', '{summer}', 1)$$,
  '42501', null, 'Bea cannot add garments to Ana''s wardrobe');
select throws_ok(
  $$insert into public.wear_logs (garment_id) values ('10000000-0000-0000-0000-00000000000a')$$,
  '23503', null, 'Bea cannot log a use of Ana''s garment');
select throws_ok(
  $$insert into public.wear_logs (user_id, garment_id)
    values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-00000000000a')$$,
  '42501', null, 'Bea cannot log a use as Ana');

select is_empty($$update public.garments set name = 'X' returning id$$, 'Bea cannot edit Ana''s garments');
select is_empty('delete from public.garments returning id', 'Bea cannot delete Ana''s garments');
select is_empty('delete from public.wear_logs returning id', 'Bea cannot delete Ana''s uses');
select results_eq(
  $$update public.profiles set neighborhood = 'Palermo' returning id$$,
  $$values ('00000000-0000-0000-0000-00000000000b'::uuid)$$,
  'Bea can only edit her own profile');

insert into public.garments (name, category, seasons, formality) values ('Botas', 'shoes', '{winter}', 2);
select throws_ok(
  $$update public.garments set user_id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'Bea cannot hand her garment over to Ana');

-- Signed out ----------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select throws_ok('select * from public.garments', '42501', null, 'signed-out visitors cannot read garments');
select throws_ok('select * from public.garment_usage', '42501', null, 'signed-out visitors cannot read the view');

-- Deleting ------------------------------------------------------------------

reset role;
select is(
  (select count(*) from public.wear_logs where garment_id = '10000000-0000-0000-0000-00000000000a'),
  2::bigint, 'Ana''s uses are intact');
delete from public.garments where id = '10000000-0000-0000-0000-00000000000a';
select is((select count(*) from public.wear_logs), 0::bigint, 'deleting a garment deletes its uses');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is(
  (select count(*) from public.garments where user_id = '00000000-0000-0000-0000-00000000000a'),
  0::bigint, 'deleting the account deletes its garments');

select * from finish();
rollback;
