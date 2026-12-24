-- What comes with a garment added from a photo, and the results of the AI.
begin;
create extension if not exists pgtap with schema extensions;
select plan(9);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bea@example.com');

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$insert into public.garments
      (name, category, color_name, seasons, formality, embedding, ai_details, photo_warnings)
    values
      ('Jean', 'bottom', 'Azul', '{summer,mid}', 1, array_fill(0.1::real, array[128]),
        '{"name": "Jean", "category": "bottom", "color_name": "Celeste", "seasons": ["summer", "mid"], "formality": 1}',
        '{}'),
      (null, 'top', null, null, null, null,
        '{"name": null, "category": "dress", "color_name": null, "seasons": null, "formality": 2}',
        '{dark}'),
      ('Saco', 'outerwear', 'Negro', null, null, null, null, '{}')$$,
  'Ana adds garments with what the app saw in the photo');
select lives_ok(
  $$insert into public.garments (category) values ('shoes')$$,
  'none of it is required');
select throws_ok(
  $$insert into public.garments (category, embedding) values ('top', '{0.1,0.2}')$$,
  '23514', null, 'an embedding of another size is rejected');
select throws_ok(
  $$insert into public.garments (category, ai_details) values ('top', '"top"')$$,
  '23514', null, 'the suggestion has to be an object');
select throws_ok(
  'select * from public.ai_accuracy',
  '42501', null, 'the app cannot read the results');

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';
select is_empty('select embedding from public.garments', 'Bea does not see what Ana''s garments look like');

reset role;
select results_eq(
  'select garments, with_ai from public.ai_accuracy',
  'values (3::bigint, 2::bigint)', 'garments added without this feature are not counted');
select results_eq(
  'select name_percent, category_percent, color_percent, seasons_percent, formality_percent from public.ai_accuracy',
  'values (100.0, 50.0, 50.0, 100.0, 50.0)', 'compares each detail with the suggestion, blanks included');
select is(
  (select warned_percent from public.ai_accuracy), 33.3, 'counts the photos used despite a warning');

select * from finish();
rollback;
