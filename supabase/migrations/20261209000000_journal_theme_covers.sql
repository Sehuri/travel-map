begin;

create table if not exists public.journal_theme_covers (
  theme_id text primary key references public.journal_theme_catalog(id),
  album_url text,
  object_path text unique,
  check ((album_url is null) <> (object_path is null)),
  check (album_url is null or (
    length(album_url) <= 1800 and (
      album_url ~ '^(\./)?photos/[^?#]+$' or
      album_url ~ '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/public/city-photos/[^?#]+$'
    )
  )),
  check (object_path is null or (
    split_part(object_path, '/', 1) = theme_id and
    object_path ~ '^[a-z-]+/[0-9a-f-]{36}\.webp$'
  ))
);

alter table public.journal_theme_covers enable row level security;
revoke all on public.journal_theme_covers from public, anon, authenticated;
grant select on public.journal_theme_covers to anon, authenticated;
grant insert, update, delete on public.journal_theme_covers to authenticated;

drop policy if exists journal_theme_covers_read on public.journal_theme_covers;
create policy journal_theme_covers_read on public.journal_theme_covers
  for select to anon, authenticated using (true);
drop policy if exists journal_theme_covers_owner on public.journal_theme_covers;
create policy journal_theme_covers_owner on public.journal_theme_covers
  for all to authenticated
  using (public.is_current_user_owner()) with check (public.is_current_user_owner());

-- This bucket stores only photos intentionally published as theme covers.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('journal-theme-covers', 'journal-theme-covers', true, 5242880, array['image/webp'])
on conflict (id) do nothing;

drop policy if exists journal_theme_cover_objects_insert on storage.objects;
create policy journal_theme_cover_objects_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'journal-theme-covers'
    and public.is_current_user_owner()
    and name ~ '^[a-z-]+/[0-9a-f-]{36}\.webp$'
  );

drop policy if exists journal_theme_cover_objects_read_owner on storage.objects;
create policy journal_theme_cover_objects_read_owner on storage.objects
  for select to authenticated using (
    bucket_id = 'journal-theme-covers' and public.is_current_user_owner()
  );

drop policy if exists journal_theme_cover_objects_delete on storage.objects;
create policy journal_theme_cover_objects_delete on storage.objects
  for delete to authenticated using (
    bucket_id = 'journal-theme-covers'
    and public.is_current_user_owner()
    and not exists (
      select 1 from public.journal_theme_covers where object_path = storage.objects.name
    )
  );

notify pgrst, 'reload schema';
commit;
