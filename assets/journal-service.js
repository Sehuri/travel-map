(function(){
 'use strict';
 let client,owner=false;
 const urls=new Set();
 const check=r=>{if(r.error)throw r.error;return r.data;};
 const one=r=>{const d=check(r);return Array.isArray(d)?d[0]:d;};
 async function init({publicOnly=false}={}){
  const c=window.SUPABASE_CONFIG;
  if(!window.supabase?.createClient||!c?.url||!c.publishableKey)throw new Error('手记服务暂时无法连接，请检查网络后重试。');
  // Private media must be checked against current RLS on every read, including
  // after a published entry is withdrawn. Do not reuse a cached storage response.
  client=window.supabase.createClient(c.url,c.publishableKey,{
   global:{fetch:(input,options)=>fetch(input,{...options,cache:'no-store'})},
   ...(publicOnly?{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}:{})
  });
  owner=false;
  if(publicOnly)return {owner};
  const session=check(await client.auth.getSession())?.session;
  if(session?.user&&!session.user.is_anonymous){const r=await client.rpc('is_current_user_owner');owner=!r.error&&r.data===true;}
  client.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT')location.reload();});
  return {owner};
 }
 async function importedThemes(ids,{strict=false}={}){
  if(!ids.length)return [];
  const result=await client.from('journal_theme_backfill').select('version_id,primary_theme,secondary_theme').in('version_id',ids);
  if(!strict&&['42P01','PGRST205'].includes(result.error?.code))return [];
  return check(result)||[];
 }
 function versionContent(content={},fallback=null){
  if('primary_theme' in content||'secondary_theme' in content||!fallback)return content;
  return {...content,primary_theme:fallback.primary_theme??null,secondary_theme:fallback.secondary_theme??null};
 }
 async function records(mine=false,{onThemeError}={}){
  if(mine&&!owner)throw new Error('当前账号无权访问我的记录');
  const entries=check(await client.from(mine?'journal_entries':'journal_public_entries').select('*'));
  if(!entries.length)return [];
  const ids=entries.map(e=>e.published_version_id).filter(Boolean);
  const [versions,drafts,places,imports]=await Promise.all([
   ids.length?client.from('journal_versions').select('*').in('id',ids).then(check):[],
   mine?client.from('journal_drafts').select('*').then(check):[],
   client.from('journal_places').select('*').then(check),importedThemes(ids,{strict:Boolean(onThemeError)}).catch(error=>{
    if(!onThemeError)throw error;
    onThemeError(error);
    return [];
   })
  ]);
  const themeByVersion=new Map(imports.map(row=>[row.version_id,row]));
  return entries.map(e=>{
   const draft=drafts.find(d=>d.entry_id===e.id),v=versions.find(v=>v.id===e.published_version_id),visible=v||draft;
   return visible?{...e,place:places.find(p=>p.id===visible.place_id),content:versionContent(visible.content,themeByVersion.get(v?.id)),draft,version:v}:null;
  }).filter(j=>j?.place);
 }
 async function detail(id,editing=false,{publicOnly=false}={}){
  if(editing&&!owner)throw new Error('请先使用站主账号登录');
  const entry=one(await client.from(editing?'journal_entries':'journal_public_entries').select('*').eq('id',id).maybeSingle());
  // Owner reading a private completed record is allowed only after owner authorization.
  // A public update link keeps its public scope even for the signed-in owner.
  if(!entry&&!editing&&owner&&!publicOnly)return detail(id,true);
  if(!entry)return null;
  const d=editing?one(await client.from('journal_drafts').select('*').eq('entry_id',id).maybeSingle()):null;
  const v=entry.published_version_id?one(await client.from('journal_versions').select('*').eq('id',entry.published_version_id).maybeSingle()):null;
  const current=d||v;if(!current)return null;
  const imported=v?(await importedThemes([v.id]))[0]:null;
  const content=versionContent(current.content,v?versionContent(v.content,imported):null);
  const place=one(await client.from('journal_places').select('*').eq('id',current.place_id).maybeSingle());
  const placeEditable=editing&&owner&&place?check(await client.rpc('journal_place_editable',{p_place_id:place.id,p_entry_id:id})):false;
  return place?{...entry,content,place,placeEditable,draft:d,version:v,publishedVisibility:entry.visibility,visibility:d?.visibility||entry.visibility}:null;
 }
 async function places(){return check(await client.from('journal_places').select('*').order('name'));}
 async function save(j){return one(await client.rpc('journal_save_draft',{p_id:j.id,p_place_id:j.place.id,p_place:j.place,p_content:j.content,p_visibility:j.visibility,p_revision:j.revision}));}
 async function publish(j){return one(await client.rpc('journal_publish',{p_id:j.id,p_revision:j.revision,p_visibility:j.visibility}));}
 async function state(j,action){return one(await client.rpc('journal_set_state',{p_id:j.id,p_revision:j.revision,p_action:action}));}
 async function pinStatus(id){if(!owner)throw new Error('仅站主可管理置顶');return check(await client.rpc('journal_pin_status',{p_id:id}));}
 async function setPin(id,pinned,revision,operation){if(!owner)throw new Error('仅站主可管理置顶');return check(await client.rpc('journal_set_pin',{p_id:id,p_pinned:pinned,p_presentation_revision:revision,p_operation_id:operation}));}
 async function restorePin(id,revision,receipt,operation){if(!owner)throw new Error('仅站主可管理置顶');return check(await client.rpc('journal_restore_pin',{p_id:id,p_presentation_revision:revision,p_undo_token:receipt,p_operation_id:operation}));}
 async function media(ids){return ids.length?check(await client.from('journal_media').select('*').in('id',ids)):[];}
 async function mediaURL(m,large=false){
  if(m.source==='public_album')return window.TRAVEL_PHOTOS.urlFor(m.public_url,large?'large':'grid');
  const path=large?m.object_path:m.thumb_path;
  if(m.source!=='private'||!/^([0-9a-f-]{36})\/([0-9a-f-]{36})\/(image|thumb)\.webp$/i.test(path||''))throw new Error('照片暂时不可用');
  // The SDK uses the same publishable key and current session as uploads.
  // Both journal_media SELECT and storage.objects SELECT still enforce parent
  // entry RLS. No public bucket, signed URL or server/admin credential is used.
  const blob=check(await client.storage.from('place-journal-media').download(path));
  if(!blob?.size)throw new Error('照片暂时不可用');
  const url=URL.createObjectURL(blob);urls.add(url);return url;
 }
 async function decoded(file){
  if(['image/jpeg','image/png'].includes(file.type)){
   const variants=await window.TRAVEL_PHOTOS.createPreviews(file);
   if(variants.length)return {image:variants.at(-1).blob,thumb:variants[0].blob};
  }
  // Re-encode every format; no raw EXIF/GPS is served. Animated formats use a still frame.
  const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
  try{
   async function draw(width){const c=document.createElement('canvas');c.width=Math.min(width,bitmap.width);c.height=Math.max(1,Math.round(bitmap.height*c.width/bitmap.width));c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);const b=await new Promise(r=>c.toBlob(r,'image/webp',.86));if(!b||b.type!=='image/webp')throw new Error('当前浏览器无法转换照片，请使用 JPEG 或 PNG 重试');return b;}
   return {image:await draw(1600),thumb:await draw(480)};
  }finally{bitmap.close();}
 }
 async function upload(entryId,file){
  const validation=window.TRAVEL_PHOTO_UPLOAD.validate(file);if(validation.error)throw new Error(validation.error);
  if(file.type!==validation.type)file=new File([file],file.name,{type:validation.type});
  const encoded=await decoded(file),id=crypto.randomUUID();
  const m=one(await client.rpc('journal_register_media',{p_entry_id:entryId,p_id:id,p_public_url:null}));
  for(const [path,blob]of [[m.object_path,encoded.image],[m.thumb_path,encoded.thumb]])check(await client.storage.from('place-journal-media').upload(path,blob,{upsert:false,contentType:'image/webp',cacheControl:'0'}));
  return one(await client.rpc('journal_complete_media',{p_id:id}));
 }
 async function reference(entryId,url){return one(await client.rpc('journal_register_media',{p_entry_id:entryId,p_id:crypto.randomUUID(),p_public_url:url}));}
 async function login(email){check(await client.auth.signInWithOtp({email,options:{emailRedirectTo:new URL('./journal-edit.html',location.href).href}}));}
 async function album(){
  const base=Object.entries(window.PHOTO_MANIFEST||{}).flatMap(([city,photos])=>photos.map(url=>({city,url})));
  const rows=check(await client.from('city_photos').select('city_name,image_url').eq('is_hidden',false));
  return [...new Map([...base,...rows.map(p=>({city:p.city_name,url:p.image_url}))].map(p=>[p.url,p])).values()];
 }
 const themeCoverBucket='journal-theme-covers';
 async function themeCovers(){
  const result=await client.from('journal_theme_covers').select('theme_id,album_url,object_path,journal_media_id');
  if(!['42703','PGRST204'].includes(result.error?.code))return check(result)||[];
  return check(await client.from('journal_theme_covers').select('theme_id,album_url,object_path'))||[];
 }
 async function themeCoverMedia(cover){
  const id=cover.journal_media_id;
  const eligible=check(await client.rpc('pj_theme_cover_photo_is_eligible',{p_theme_id:cover.theme_id,p_media_id:id}));
  return eligible?(await media([id]))[0]||null:null;
 }
 function themeCoverURL(cover){
  if(!cover||cover.journal_media_id)return '';
  return cover.album_url||client.storage.from(themeCoverBucket).getPublicUrl(cover.object_path).data.publicUrl;
 }
 function isThemeAlbumURL(url){
  return /^(?:\.\/)?photos\/[^?#]+$|^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/city-photos\/[^?#]+$/u.test(url||'');
 }
 async function discardThemeUpload(path){
  if(!path)return;
  // RLS refuses to delete a file still referenced by a public setting.
  try{await client.storage.from(themeCoverBucket).remove([path]);}catch{}
 }
 async function saveThemeCover(theme,{file,albumUrl,journalMediaId},previous){
  if(!owner)throw new Error('仅站主可设置主题图');
  const row={theme_id:theme,album_url:null,object_path:null,journal_media_id:null};
  try{
   if(file){
    const {error,type}=window.TRAVEL_PHOTO_UPLOAD.validate(file);
    if(error)throw new Error(error);
    const original=file.type===type?file:new File([file],file.name,{type});
    const {image}=await decoded(original);
    row.object_path=`${theme}/${crypto.randomUUID()}.webp`;
    check(await client.storage.from(themeCoverBucket).upload(row.object_path,image,{
     contentType:'image/webp',cacheControl:'3600',upsert:false
    }));
   }else if(journalMediaId){
    row.journal_media_id=journalMediaId;
   }else{
    if(!isThemeAlbumURL(albumUrl))throw new Error('请选择公开城市相册中的照片');
    row.album_url=albumUrl;
   }
   const result=await client.from('journal_theme_covers').upsert(row,{onConflict:'theme_id'});
   if(journalMediaId&&result.error?.code==='42501')throw new Error('这张照片已不属于当前主题的公开手记，请重新选择。');
   if(!journalMediaId&&['42703','PGRST204'].includes(result.error?.code)){
    delete row.journal_media_id;
    check(await client.from('journal_theme_covers').upsert(row,{onConflict:'theme_id'}));
   }else check(result);
  }catch(error){
   await discardThemeUpload(row.object_path);
   throw error;
  }
  if(previous?.object_path!==row.object_path)void discardThemeUpload(previous?.object_path);
  return row;
 }
 async function resetThemeCover(theme,previous){
  if(!owner)throw new Error('仅站主可设置主题图');
  check(await client.from('journal_theme_covers').delete().eq('theme_id',theme));
  void discardThemeUpload(previous?.object_path);
 }
 async function choices(){
  const [cities,journeys]=await Promise.all([client.from('travel_cities').select('name,is_hidden'),client.from('travel_journeys').select('id,slug,title,is_published')]);
  const citySet=new Set((window.TRAVEL_DATA?.visits||[]).map(c=>c.name));check(cities).forEach(c=>c.is_hidden?citySet.delete(c.name):citySet.add(c.name));
  const trips=new Map((window.TRAVEL_DATA?.journeys||[]).map(j=>[j.slug,{slug:j.slug,title:j.title}]));check(journeys).forEach(j=>trips.set(j.slug,j));
  return {cities:[...citySet].sort((a,b)=>a.localeCompare(b,'zh-CN')),journeys:[...trips.values()]};
 }
 async function visitedCities(){
  // Use the homepage's profile merge and identity rules, not journal coverage.
  // Additional visit dates cannot add a city, so only city profiles are needed.
  const rows=check(await client.from('travel_cities').select('name,country,region,visit_date,longitude,latitude,description,cover_url,is_hidden'));
  const engine=window.TRAVEL_VISIT_ENGINE;
  if(!engine)throw new Error('城市筛选暂时不可用，请刷新页面后重试。');
  return engine.uniqueCities(engine.mergeCityVisits(window.TRAVEL_DATA?.visits||[],rows,[]))
   .map(c=>({name:c.name,country:c.country,region:c.region,coverUrl:c.coverUrl,coord:c.coord}))
   .sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
 }
 async function linked(id){const j=check(await client.rpc('journal_linked_journey',{p_id:id}));if(!j)return null;if(j.builtin){const base=window.TRAVEL_DATA?.journeys?.find(b=>b.slug===j.slug);return base?{slug:base.slug,title:base.title}:null;}return j;}
 function releaseMediaURL(url){if(urls.delete(url))URL.revokeObjectURL(url);}
 function revoke(){urls.forEach(releaseMediaURL);}
 window.addEventListener('pagehide',revoke);
 window.JOURNAL_SERVICE={init,records,detail,places,save,publish,state,pinStatus,setPin,restorePin,media,mediaURL,upload,reference,login,album,themeCovers,themeCoverMedia,themeCoverURL,isThemeAlbumURL,saveThemeCover,resetThemeCover,choices,visitedCities,linked,releaseMediaURL,revoke,get owner(){return owner;}};
})();
