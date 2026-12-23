-- MVP 1: private storage for garment photos.
-- Paths are {user_id}/{photo_id}/photo.jpg and {user_id}/{photo_id}/thumb.jpg.
-- The app shrinks photos before uploading, so 1 MB is a generous limit.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('garment-photos', 'garment-photos', false, 1048576, array['image/jpeg']);

create policy "Users can view their own garment photos"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'garment-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can add their own garment photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'garment-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own garment photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'garment-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- No update policy: a new photo gets a new path instead of replacing the file.
