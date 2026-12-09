begin;

alter table public.journal_theme_covers
  add column if not exists journal_media_id uuid
    references public.journal_media(id) on delete cascade;

alter table public.journal_theme_covers
  drop constraint if exists journal_theme_covers_check,
  drop constraint if exists journal_theme_cover_one_source;
alter table public.journal_theme_covers
  add constraint journal_theme_cover_one_source
    check (num_nonnulls(album_url, object_path, journal_media_id) = 1);

-- Use the currently published version and the same theme precedence as the journal list.
create or replace function public.pj_theme_cover_photo_is_eligible(p_theme_id text, p_media_id uuid)
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.journal_media m
    join public.journal_entries e on e.id = m.entry_id
    join public.journal_versions v on v.id = e.published_version_id
    left join public.journal_theme_backfill b on b.version_id = v.id
    where m.id = p_media_id and m.ready
      and e.status = 'published' and e.visibility = 'public'
      and v.content->'photos' @> jsonb_build_array(jsonb_build_object('id', m.id::text))
      and case when v.content ?| array['primary_theme', 'secondary_theme']
        then p_theme_id in (v.content->>'primary_theme', v.content->>'secondary_theme')
        else p_theme_id in (b.primary_theme, b.secondary_theme)
      end
  )
$$;
revoke all on function public.pj_theme_cover_photo_is_eligible(text, uuid) from public;
grant execute on function public.pj_theme_cover_photo_is_eligible(text, uuid) to anon, authenticated;

drop policy if exists journal_theme_covers_read on public.journal_theme_covers;
create policy journal_theme_covers_read on public.journal_theme_covers
  for select to anon, authenticated using (
    journal_media_id is null or public.pj_theme_cover_photo_is_eligible(theme_id, journal_media_id)
  );

-- Owners can still replace or reset a setting if its source is no longer public.
drop policy if exists journal_theme_covers_owner on public.journal_theme_covers;
create policy journal_theme_covers_owner on public.journal_theme_covers
  for all to authenticated using (public.is_current_user_owner()) with check (
    public.is_current_user_owner() and
    (journal_media_id is null or public.pj_theme_cover_photo_is_eligible(theme_id, journal_media_id))
  );

notify pgrst, 'reload schema';
commit;
