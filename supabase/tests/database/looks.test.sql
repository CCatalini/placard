-- Two users, Ana and Bea: each one must only reach her own looks.
begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bea@example.com');
insert into public.garments (id, user_id, category) values
  ('10000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'top'),
  ('20000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'bottom'),
  ('30000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'dress'),
  ('10000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000b', 'dress');

-- Ana -----------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select is(
  cardinality(public.create_looks('uni', 'mild', false, 'rules',
    '[["20000000-0000-0000-0000-00000000000a", "10000000-0000-0000-0000-00000000000a"],
      ["30000000-0000-0000-0000-00000000000a"]]')),
  2, 'Ana stores two looks');
select results_eq(
  $$select garment_id from public.look_items
    where look_id in (select look_id from public.look_items where position = 1) order by position$$,
  $$values ('20000000-0000-0000-0000-00000000000a'::uuid), ('10000000-0000-0000-0000-00000000000a')$$,
  'the garments keep their order');
select is((select count(*) from public.looks where saved), 0::bigint, 'looks start unsaved');
select isnt_empty('update public.looks set saved = true returning id', 'Ana saves her looks');
select throws_ok(
  $$update public.looks set source = 'ai'$$,
  '42501', null, 'only saved can change');
select throws_ok(
  $$select public.create_looks('gym', 'mild', false, 'rules', '[[]]')$$,
  '23514', null, 'unknown occasion is rejected');
select throws_ok(
  $$select public.create_looks(null, null, false, 'ai', '[[]]')$$,
  '23514', null, 'only the looks she builds herself go without an occasion');
select throws_ok(
  $$select public.create_looks('uni', 'mild', false, 'rules',
    '[["10000000-0000-0000-0000-00000000000b"]]')$$,
  '23503', null, 'Ana cannot use Bea''s garment');
select is((select count(*) from public.looks), 2::bigint, 'a failed look leaves nothing behind');
select is(
  cardinality(public.create_looks(null, null, false, 'manual',
    '[["10000000-0000-0000-0000-00000000000a"]]', true)),
  1, 'looks she builds herself have no occasion or weather');

-- Bea -----------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select is_empty('select * from public.looks', 'Bea does not see Ana''s looks');
select is_empty('select * from public.look_items', 'Bea does not see Ana''s look items');
select is_empty('update public.looks set saved = false returning id', 'Bea cannot change Ana''s looks');
select throws_ok(
  $$insert into public.looks (user_id, occasion, weather, source)
    values ('00000000-0000-0000-0000-00000000000a', 'uni', 'mild', 'rules')$$,
  '42501', null, 'Bea cannot add looks as Ana');

-- Signed out ----------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select throws_ok('select * from public.looks', '42501', null, 'signed-out visitors cannot read looks');
select throws_ok(
  $$select public.create_looks('uni', 'mild', false, 'rules', '[]')$$,
  '42501', null, 'signed-out visitors cannot create looks');

-- Deleting ------------------------------------------------------------------

reset role;
delete from public.garments where id = '10000000-0000-0000-0000-00000000000a';
select is((select count(*) from public.look_items), 2::bigint, 'deleting a garment takes it out of its looks');
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
select is((select count(*) from public.looks), 0::bigint, 'deleting the account deletes its looks');

select * from finish();
rollback;
