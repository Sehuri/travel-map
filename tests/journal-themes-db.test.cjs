const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const {themes}=require('../assets/journal-engine.js');

test('theme backfill is read-only by default, version-bound, atomic and repeatable',async()=>{
 const db=new PGlite();
 const owner='11111111-1111-4111-8111-111111111111';
 const other='22222222-2222-4222-8222-222222222222';
 const place='33333333-3333-4333-8333-333333333333';
 const contents={title:'隔离验证',body:'原正文',tags:['原标签'],photos:[],cover_id:null};
 const preview=fs.readFileSync('supabase/backfills/20261204_journal_themes.sql','utf8');
 const apply=preview.replace('insert into theme_import_mode values (false);','insert into theme_import_mode values (true);');
 const rows=[...preview.matchAll(/\((\d+),'([a-f0-9-]{36})','([a-f0-9-]{36})','([a-z-]+)',(?:'([a-z-]+)'|null)\)/g)]
  .map(([,n,id,version,main,secondary])=>({n:Number(n),id,version,main,secondary:secondary||null}));
 const lead=rows[0],mine='44444444-4444-4444-8444-444444444444';
 const sql=async(query,args=[]) => (await db.query(query,args)).rows;
 const readImport=async(source)=>(await db.exec(source)).find(result=>result.rows[0]?.outcome)?.rows;
 const migrate=name=>db.exec(fs.readFileSync(name,'utf8'));
 const role=async(name,uid='')=>db.exec(`reset role;set request.jwt.claim.sub='${uid}';set role ${name}`);
 const restore=()=>db.exec('reset role');
 const rpc=async(fn,args)=>(await sql(`select to_jsonb(${fn}(${args.map((_,i)=>'$'+(i+1)).join(',')})) as value`,args))[0].value;

 try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
   insert into auth.users values ('${owner}'),('${other}');
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
   grant usage on schema auth to anon,authenticated;
   create function is_current_user_owner() returns boolean language sql stable as $$select coalesce(auth.uid()='${owner}'::uuid,false)$$;
   create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,unique(bucket_id,name));
   alter table storage.objects enable row level security;grant usage on schema storage to anon,authenticated;
   grant select,insert,update,delete on storage.objects to anon,authenticated;
   create table travel_attractions(id text primary key);create table travel_journeys(id uuid,slug text,title text,is_published boolean);
   create table city_photos(image_url text,is_hidden boolean);`);
  await migrate('supabase/place_journals.sql');
  await migrate('supabase/journal_pinning.sql');
  assert.equal(rows.length,68);
  assert.equal(new Set(rows.map(row=>row.id)).size,68);
  assert.equal(rows.filter(row=>row.secondary).length,30);

  await sql("insert into journal_places (id,owner_id,name,location) values ($1,$2,'原地点','原位置')",[place,owner]);
  await db.exec('begin');
  for(const row of rows){
   await sql("insert into journal_entries(id,owner_id) values($1,$2)",[row.id,owner]);
   const media=(await sql("insert into journal_media(id,entry_id,source,object_path,thumb_path,ready) values(gen_random_uuid(),$1,'private',$2,$3,true) returning id",[row.id,row.id+'/image',row.id+'/thumb']))[0].id;
   await sql('insert into storage.objects(bucket_id,name) values($1,$2),($1,$3)',['place-journal-media',row.id+'/image',row.id+'/thumb']);
   await sql('insert into journal_versions(id,entry_id,place_id,content) values($1,$2,$3,$4)',[row.version,row.id,place,{...contents,photos:[{id:media,caption:'原说明'}],cover_id:media}]);
   await sql("update journal_entries set status='published',visibility='public',published_at='2026-12-04',published_version_id=$2 where id=$1",[row.id,row.version]);
  }
  await sql("update journal_entries set pinned_at='2026-12-04' where id=$1",[lead.id]);
  await sql("insert into journal_drafts(entry_id,place_id,content) values($1,$2,$3)",[lead.id,place,{...contents,body:'私有修订'}]);
  await db.exec('commit');
  await migrate('supabase/migrations/20261204000000_journal_themes.sql');
  await migrate('supabase/migrations/20261204000000_journal_themes.sql');
  assert.deepEqual(await sql('select id,label from journal_theme_catalog order by sort_order'),Object.entries(themes).map(([id,label])=>({id,label})));

  const audit=()=>sql(`select
   (select jsonb_agg(to_jsonb(e) order by id) from journal_entries e) entries,
   (select jsonb_agg(to_jsonb(v) order by id) from journal_versions v) versions,
   (select jsonb_agg(to_jsonb(m) order by id) from journal_media m) media,
   (select jsonb_agg(to_jsonb(d) order by entry_id) from journal_drafts d) drafts,
   (select jsonb_agg(to_jsonb(p) order by id) from journal_places p) places`);
  assert((await readImport(preview)).every(r=>r.outcome==='ready'));
  assert.equal((await sql('select * from journal_theme_backfill')).length,0);
  const originalPin=(await sql('select pinned_at from journal_entries where id=$1',[lead.id]))[0].pinned_at;
  await sql("update journal_entries set visibility='private' where id=$1",[lead.id]);
  assert.equal((await readImport(preview))[0].outcome,'not_public');
  await assert.rejects(readImport(apply),/Import refused/);
  await db.exec('rollback');
  assert.equal((await sql('select * from journal_theme_backfill')).length,0);
  await sql("update journal_entries set visibility='public' where id=$1",[lead.id]);
  await sql("update journal_entries set pinned_at=$2 where id=$1",[lead.id,originalPin]);
  await sql("insert into journal_theme_backfill values($1,$2,'sea',null)",[lead.id,lead.version]);
  assert.equal((await readImport(preview))[0].outcome,'theme_conflict');
  await assert.rejects(readImport(apply),/Import refused/);
  await db.exec('rollback');
  assert.equal((await sql('select * from journal_theme_backfill')).length,1);
  await sql('delete from journal_theme_backfill where entry_id=$1',[lead.id]);
  const baseline=await audit();

  assert((await readImport(apply)).every(r=>r.outcome==='inserted'));
  assert((await readImport(apply)).every(r=>r.outcome==='unchanged'));
  const expected=rows.map(row=>({entry_id:row.id,version_id:row.version,primary_theme:row.main,secondary_theme:row.secondary}));
  assert.deepEqual(await sql('select b.* from journal_theme_backfill b join unnest($1::uuid[]) with ordinality i(id,n) on b.entry_id=i.id order by i.n',[rows.map(row=>row.id)]),expected);
  assert.deepEqual(await audit(),baseline,'published snapshots, direct IDs, draft state, photos, place, pin and timestamps must stay byte-for-byte unchanged');

  await role('anon');
  assert.equal((await sql('select * from journal_theme_backfill')).length,68);
  assert.equal((await sql('select * from storage.objects')).length,136);
  await role('authenticated',other);
  assert.equal((await sql('select * from journal_drafts')).length,0);
  await assert.rejects(sql("update journal_theme_backfill set primary_theme='sea'"),error=>error.code==='42501');

  await role('authenticated',owner);
  const p={name:'原地点',location:'原位置'};
  const save=(id,c,rev)=>rpc('journal_save_draft',[id,place,p,c,'public',rev]);
  const publish=(id,rev)=>rpc('journal_publish',[id,rev,'public']);
  let draft=await save(mine,contents,0);
  await assert.rejects(publish(mine,draft.revision),/选择一个主主题/);
  await assert.rejects(save(mine,{...contents,primary_theme:'bad'},draft.revision),/有效/);
  await assert.rejects(save(mine,{...contents,primary_theme:'sea',secondary_theme:'sea'},draft.revision),/不能相同/);
  draft=await save(mine,{...contents,primary_theme:'sea',secondary_theme:'lake'},draft.revision);
  draft=await save(mine,contents,draft.revision);
  let pub=await publish(mine,draft.revision);
  assert.equal((await sql("select content->>'secondary_theme' as theme from journal_versions where id=$1",[pub.published_version_id]))[0].theme,'lake');
  draft=await save(mine,{...contents,primary_theme:'sea',secondary_theme:null},pub.revision);
  await role('anon');
  assert.equal((await sql("select content->>'secondary_theme' as theme from journal_versions where entry_id=$1",[mine]))[0].theme,'lake');
  await role('authenticated',owner);
  pub=await publish(mine,draft.revision);
  assert.equal((await sql("select content->>'secondary_theme' as theme from journal_versions where id=$1",[pub.published_version_id]))[0].theme,null);
  const legacyDraft=await save(lead.id,contents,0);
  const legacyPublished=await publish(lead.id,legacyDraft.revision);
  assert.equal((await sql("select content->>'primary_theme' as theme from journal_versions where id=$1",[legacyPublished.published_version_id]))[0].theme,lead.main);
  await role('anon');
  assert.equal((await sql('select * from journal_theme_backfill where entry_id=$1',[lead.id])).length,0);
  await restore();
  assert.equal((await readImport(preview))[0].outcome,'version_changed');
  await assert.rejects(readImport(apply),/Import refused/);
  await db.exec('rollback');
 }finally{await db.close();}
});
