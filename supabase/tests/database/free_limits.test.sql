-- The limits of the free version.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana-limits@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bea-limits@example.com');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$insert into public.garments (category) select 'top' from generate_series(1, 50)$$,
  'Ana adds 50 garments');
select throws_ok(
  $$insert into public.garments (category) values ('top')$$,
  'P0001', 'garment_limit', 'but not one more');
delete from public.garments where id = (select id from public.garments limit 1);
select lives_ok(
  $$insert into public.garments (category) values ('top')$$, 'after deleting one she can');
select throws_ok(
  $$select public.refund_ai_use('00000000-0000-0000-0000-00000000000a', 'outfits')$$,
  '42501', null, 'the app cannot refund itself');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select lives_ok(
  $$insert into public.garments (category) values ('top')$$, 'each user has her own limit');

set local role service_role;
select is(public.ai_uses_today('00000000-0000-0000-0000-00000000000a', 'outfits'), 0, 'no uses yet');
select public.count_ai_use('00000000-0000-0000-0000-00000000000a', 'outfits', 1);
select is(public.ai_uses_today('00000000-0000-0000-0000-00000000000a', 'outfits'), 1, 'one use');
select public.refund_ai_use('00000000-0000-0000-0000-00000000000a', 'outfits');
select is(public.ai_uses_today('00000000-0000-0000-0000-00000000000a', 'outfits'), 0, 'refunded');
select is(public.count_ai_use('00000000-0000-0000-0000-00000000000a', 'outfits', 1), true,
  'a refunded use can be used again');

select * from finish();
rollback;
