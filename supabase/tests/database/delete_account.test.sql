-- Deleting an account takes every row with it, and nobody else's.
begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bea@example.com');

insert into public.garments (id, user_id, category) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'dress'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'dress');
insert into public.wear_logs (user_id, garment_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1');
insert into public.looks (id, user_id, occasion, weather, source) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', 'uni', 'hot', 'rules');
insert into public.look_items (look_id, garment_id, user_id, position) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a1',
   '00000000-0000-0000-0000-00000000000a', 0);
insert into public.ai_usage (user_id, feature) values
  ('00000000-0000-0000-0000-00000000000a', 'outfits');

select lives_ok(
  $$delete from auth.users where id = '00000000-0000-0000-0000-00000000000a'$$,
  'an account with data can be deleted');
select is(
  (select count(*) from public.profiles where id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*) from public.garments where user_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*) from public.wear_logs where user_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*) from public.looks where user_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*) from public.look_items where user_id = '00000000-0000-0000-0000-00000000000a')
    + (select count(*) from public.ai_usage where user_id = '00000000-0000-0000-0000-00000000000a'),
  0::bigint, 'nothing of Ana is left');
select is(
  (select count(*) from public.garments where user_id = '00000000-0000-0000-0000-00000000000b'),
  1::bigint, 'Bea keeps her garment');

select * from finish();
rollback;
