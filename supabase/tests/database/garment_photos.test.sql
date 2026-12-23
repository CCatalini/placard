-- Two users, Ana and Bea: each one must only reach the photos in her own folder.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ana@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'bea@example.com');

select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'garment-photos'$$,
  $$values (false, 1048576::bigint, array['image/jpeg'])$$,
  'the bucket is private and only takes small JPEGs');

-- Ana -----------------------------------------------------------------------

set local role authenticated;
set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000a", "role": "authenticated"}';

select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('garment-photos', '00000000-0000-0000-0000-00000000000a/1/photo.jpg')$$,
  'Ana adds a photo to her folder');
select is(
  (select count(*) from storage.objects where bucket_id = 'garment-photos'),
  1::bigint, 'Ana sees her photo');

-- Bea -----------------------------------------------------------------------

set local request.jwt.claims = '{"sub": "00000000-0000-0000-0000-00000000000b", "role": "authenticated"}';

select is_empty(
  $$select * from storage.objects where bucket_id = 'garment-photos'$$,
  'Bea does not see Ana''s photo');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('garment-photos', '00000000-0000-0000-0000-00000000000a/2/photo.jpg')$$,
  '42501', null, 'Bea cannot add photos to Ana''s folder');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('garment-photos', 'photo.jpg')$$,
  '42501', null, 'photos outside a user folder are rejected');

-- Signed out ----------------------------------------------------------------

set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select is_empty(
  $$select * from storage.objects where bucket_id = 'garment-photos'$$,
  'signed-out visitors do not see photos');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('garment-photos', '00000000-0000-0000-0000-00000000000a/3/photo.jpg')$$,
  '42501', null, 'signed-out visitors cannot add photos');

select * from finish();
rollback;
