-- =====================================================================
-- Dirghayu Astro — 0003 storage
-- Buckets
--   media           PUBLIC  — images used on the website (admin-managed)
--   review-uploads  PRIVATE — optional customer photos; copied to `media`
--                             by an admin only when the review is approved
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('media', 'media', true, 5242880,
     array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']),
  ('review-uploads', 'review-uploads', false, 3145728,
     array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------- media (public bucket) ----------
-- Public files are served by public URL without a policy; this SELECT policy
-- only allows listing in the admin media library.
create policy media_objects_admin_list on storage.objects
  for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

create policy media_objects_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));

create policy media_objects_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'media' and (select public.is_admin()))
  with check (bucket_id = 'media' and (select public.is_admin()));

create policy media_objects_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

-- ---------- review-uploads (private bucket) ----------
-- Customers never write here directly: the /api/review function uploads with
-- the service role. Admins may view (signed URLs) and delete.
create policy review_uploads_admin_read on storage.objects
  for select to authenticated
  using (bucket_id = 'review-uploads' and (select public.is_admin()));

create policy review_uploads_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'review-uploads' and (select public.is_admin()));
