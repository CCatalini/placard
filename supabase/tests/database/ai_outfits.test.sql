-- What the AI outfits add: prompt, likes, results and the daily limit.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana-ai@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bea-ai@example.com');
insert into public.garments (id, user_id, category) values
  ('30000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a', 'dress');

-- Ana -----------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$select public.create_looks('uni', 'hot', false, 'ai',
    '[["30000000-0000-0000-0000-00000000000a"]]', prompt => 'algo cómodo')$$,
  'an AI look keeps its prompt');
select results_eq('select prompt, liked from public.looks',
  $$values ('algo cómodo'::text, false)$$, 'looks start without a like');
select isnt_empty('update public.looks set liked = true returning id', 'Ana likes her look');
select throws_ok($$update public.looks set prompt = 'x'$$, '42501', null, 'the prompt cannot change');
select throws_ok(
  $$select public.create_looks('uni', 'hot', false, 'ai', '[[]]', prompt => repeat('a', 201))$$,
  '23514', null, 'a long prompt is rejected');
select throws_ok('select * from public.look_results', '42501', null, 'the app cannot read the results');
select throws_ok('select * from public.ai_usage', '42501', null, 'the app cannot read the AI usage');
select throws_ok(
  $$select public.count_ai_use('00000000-0000-0000-0000-00000000000b', 'outfits', 1)$$,
  '42501', null, 'the app cannot use up someone''s limit');

-- Edge Functions ------------------------------------------------------------

set local role service_role;

select is(public.count_ai_use('00000000-0000-0000-0000-00000000000a', 'outfits', 2), true, 'first use');
select is(public.count_ai_use('00000000-0000-0000-0000-00000000000a', 'outfits', 2), true, 'second use');
select is(public.count_ai_use('00000000-0000-0000-0000-00000000000a', 'outfits', 2), false, 'over the limit');
select is(public.count_ai_use('00000000-0000-0000-0000-00000000000a', 'garments', 2), true,
  'each feature has its own limit');

select * from finish();
rollback;
