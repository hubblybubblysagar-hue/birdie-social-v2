-- Idempotent policy setup for profile media storage bucket.
-- Update bucket_id if you use a non-default bucket name.
-- Default bucket: profile-media

do $$
begin
  if not exists (
    select 1
    from storage.buckets
    where id = 'profile-media'
  ) then
    insert into storage.buckets (id, name, public)
    values ('profile-media', 'profile-media', true);
  else
    update storage.buckets
    set public = true,
        file_size_limit = 31457280,
        allowed_mime_types = array[
          'image/jpeg',
          'image/jpg',
          'image/png',
          'image/webp',
          'video/mp4',
          'video/quicktime',
          'video/webm'
        ]
    where id = 'profile-media';
  end if;
end $$;

alter table storage.objects enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'profile_media_public_read'
  ) then
    create policy profile_media_public_read
      on storage.objects
      for select
      to public
      using (bucket_id = 'profile-media');
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'profile_media_authenticated_insert'
  ) then
    create policy profile_media_authenticated_insert
      on storage.objects
      for insert
      to authenticated
      with check (bucket_id = 'profile-media');
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'profile_media_owner_update'
  ) then
    create policy profile_media_owner_update
      on storage.objects
      for update
      to authenticated
      using (bucket_id = 'profile-media' and owner = auth.uid())
      with check (bucket_id = 'profile-media' and owner = auth.uid());
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'profile_media_owner_delete'
  ) then
    create policy profile_media_owner_delete
      on storage.objects
      for delete
      to authenticated
      using (bucket_id = 'profile-media' and owner = auth.uid());
  end if;
end $$;
