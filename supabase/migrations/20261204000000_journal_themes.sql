begin;

create table if not exists public.journal_theme_catalog (
  id text primary key,
  label text not null,
  sort_order smallint not null unique
);
insert into public.journal_theme_catalog (id,label,sort_order) values
 ('sea','听海',1),('island','离岛',2),('mountain','山野',3),('snow','雪境',4),
 ('volcano','火山',5),('lake','湖畔',6),('river','川流',7),('desert','大漠',8),('forest','林间',9),
 ('countryside','田园',10),('old-town','旧城',11),('heritage','古迹',12),('streets','街巷',13),
 ('night','夜色',14),('skyline','天际',15),('amusement','乐园',16),('exhibitions','博览',17),('greenery','绿境',18)
on conflict (id) do nothing;

create table if not exists public.journal_theme_backfill (
  entry_id uuid primary key,
  version_id uuid not null unique,
  primary_theme text not null references public.journal_theme_catalog(id),
  secondary_theme text references public.journal_theme_catalog(id),
  foreign key (entry_id,version_id) references public.journal_versions(entry_id,id),
  check (primary_theme <> secondary_theme)
);

alter table public.journal_theme_catalog enable row level security;
alter table public.journal_theme_backfill enable row level security;
revoke all on public.journal_theme_catalog,public.journal_theme_backfill from public,anon,authenticated;
grant select on public.journal_theme_backfill to anon,authenticated;
drop policy if exists journal_theme_backfill_read on public.journal_theme_backfill;
create policy journal_theme_backfill_read on public.journal_theme_backfill
  for select to anon,authenticated using (public.pj_can_read_version(version_id));

create or replace function public.pj_validate_themes(content jsonb, publishing boolean)
returns void language plpgsql set search_path=public,pg_temp as $$
declare
  main_theme text := content->>'primary_theme';
  extra_theme text := content->>'secondary_theme';
begin
  if main_theme is null and (publishing or extra_theme is not null) then
    raise exception '请先选择一个主主题';
  end if;
  if (main_theme is not null and not exists(select 1 from journal_theme_catalog where id=main_theme))
      or (extra_theme is not null and not exists(select 1 from journal_theme_catalog where id=extra_theme)) then
    raise exception '请选择有效的手记主题';
  end if;
  if main_theme = extra_theme then
    raise exception '主主题和副主题不能相同';
  end if;
end
$$;

create or replace function public.pj_check_draft_themes()
returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
  -- Legacy clients omit both fields. Preserve a draft's explicit theme edits.
  if tg_op='UPDATE' and not (new.content ?| array['primary_theme','secondary_theme'])
    and old.content ?| array['primary_theme','secondary_theme'] then
    new.content := new.content || jsonb_build_object('primary_theme',old.content->>'primary_theme',
      'secondary_theme',old.content->>'secondary_theme');
  end if;
  perform pj_validate_themes(new.content,false);
  return new;
end
$$;

create or replace function public.pj_check_published_themes()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare
  main_theme text;
  extra_theme text;
begin
  if not (new.content ?| array['primary_theme','secondary_theme']) then
    -- A legacy client can republish a classified entry without clearing its themes.
    select coalesce(v.content->>'primary_theme', b.primary_theme),
      case when v.content ? 'primary_theme' then v.content->>'secondary_theme' else b.secondary_theme end
    into main_theme,extra_theme
    from journal_entries e join journal_versions v on v.id=e.published_version_id
    left join journal_theme_backfill b on b.entry_id=e.id and b.version_id=v.id
    where e.id=new.entry_id;
  else
    main_theme := new.content->>'primary_theme';
    extra_theme := new.content->>'secondary_theme';
  end if;
  new.content := new.content || jsonb_build_object('primary_theme',main_theme,'secondary_theme',extra_theme);
  perform pj_validate_themes(new.content,true);
  return new;
end
$$;

drop trigger if exists journal_draft_themes on public.journal_drafts;
create trigger journal_draft_themes before insert or update on public.journal_drafts
  for each row execute function public.pj_check_draft_themes();
drop trigger if exists journal_publish_themes on public.journal_versions;
create trigger journal_publish_themes before insert on public.journal_versions
  for each row execute function public.pj_check_published_themes();
revoke all on function public.pj_validate_themes(jsonb,boolean),public.pj_check_draft_themes(),
  public.pj_check_published_themes() from public,anon,authenticated;

notify pgrst, 'reload schema';
commit;
