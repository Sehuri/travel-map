(function(){
 'use strict';
 function journalPhotoPicker({E,S,node,btn,themeJournals,choose,isSelected,isDisabled}){
  const details=node('details','','journal-theme-cover-album');
  const select=node('select');
  select.id='journal-theme-cover-journal';
  const field=node('label','选择手记');field.htmlFor=select.id;
  const grid=node('div','','journal-theme-cover-grid');
  const status=node('p');status.setAttribute('role','status');
  const pageSize=12;
  const previous=btn('上一页',()=>{offset-=pageSize;void drawPhotos();});
  const next=btn('下一页',()=>{offset+=pageSize;void drawPhotos();});
  const pages=node('div','','journal-theme-cover-actions');pages.append(previous,next);
  details.append(node('summary','从同主题手记选图'),field,select,grid,status,pages);
  let theme,records,choices=[],offset=0,request=0,pending=false,loading=false;
  const thumbnails=new Set();

  function clearPhotos(){
   request++;
   thumbnails.forEach(S.releaseMediaURL);
   thumbnails.clear();
   grid.replaceChildren();
   grid.scrollTop=0;
  }
  function refresh(){
   select.disabled=isDisabled()||!choices.length;
   previous.disabled=isDisabled()||loading||offset===0;
   const count=choices.find(record=>record.id===select.value)?.content.photos.length||0;
   next.disabled=isDisabled()||loading||offset+pageSize>=count;
   for(const button of grid.querySelectorAll('button')){
    button.disabled=isDisabled()||button.dataset.ready!=='true';
    button.setAttribute('aria-pressed',String(isSelected(button.dataset.mediaId)));
   }
  }
  async function drawPhotos(){
   clearPhotos();
   const token=request;
   const photos=choices.find(record=>record.id===select.value)?.content.photos||[];
   pages.hidden=photos.length<=pageSize;
   if(!photos.length){loading=false;refresh();return;}
   const shown=photos.slice(offset,offset+pageSize);
   status.textContent='正在读取手记照片…';
   loading=true;refresh();
   try{
    const media=new Map((await S.media(shown.map(photo=>photo.id))).map(row=>[row.id,row]));
    if(token!==request)return;
    for(const [index,photo] of shown.entries()){
     const medium=media.get(photo.id);
     if(!medium?.ready)continue;
     const label=photo.caption?.trim()||`第 ${offset+index+1} 张照片`;
     const img=node('img');img.alt='';
     const button=btn('',()=>choose(medium));
     button.dataset.mediaId=photo.id;
     button.setAttribute('aria-label',photo.caption?`选择第 ${offset+index+1} 张照片，${label}`:`选择${label}`);
     button.append(img,node('span',label));grid.append(button);
     if(medium.source==='public_album'){
      window.TRAVEL_PHOTOS.setImage(img,medium.public_url,{size:'thumb'});
      button.dataset.ready='true';
      img.addEventListener('error',()=>{
       img.alt='照片暂时无法加载';button.dataset.ready='false';refresh();
      },{once:true});
     }else{
      void S.mediaURL(medium).then(url=>{
       if(token!==request){S.releaseMediaURL(url);return;}
       thumbnails.add(url);img.src=url;
       return img.decode().then(()=>{
        if(token===request){button.dataset.ready='true';refresh();}
       });
      }).catch(()=>{
       if(token===request)img.alt='照片暂时无法加载';
      });
     }
    }
    status.textContent=grid.childElementCount?`${offset+1}–${offset+shown.length} / ${photos.length} 张照片`:'这篇手记的照片暂时无法读取。';
   }catch{
    if(token===request)status.replaceChildren(node('span','暂时无法读取手记照片。'),btn('重试读取照片',()=>void drawPhotos()));
   }finally{if(token===request){loading=false;refresh();}}
  }
  function drawJournals(){
   choices=themeJournals(records,theme).filter(record=>record.content.photos?.length);
   select.replaceChildren(...choices.map(record=>new Option(
    [E.title(record.content,record.place),record.place.city_name].filter(Boolean).join(' · '),record.id
   )));
   field.hidden=select.hidden=!choices.length;
   status.textContent=choices.length?'':`「${E.themes[theme]}」暂无带照片的公开手记。`;
   offset=0;void drawPhotos();
  }
  async function loadJournals(){
   if(records){drawJournals();return;}
   if(pending)return;
   pending=true;status.textContent='正在读取公开手记…';
   try{
    records=await S.records(false);
    if(details.isConnected)drawJournals();
   }catch{
    status.replaceChildren(node('span','暂时无法读取公开手记。'),btn('重试读取手记',()=>void loadJournals()));
   }finally{pending=false;}
  }
  select.onchange=()=>{offset=0;void drawPhotos();};
  details.addEventListener('toggle',()=>{if(details.open&&!records)void loadJournals();});
  pages.hidden=field.hidden=select.hidden=true;
  return {details,refresh,close:clearPhotos,setTheme(id){
   theme=id;
   if(records)drawJournals();
   else if(details.open)void loadJournals();
  }};
 }
 window.initializeJournalThemeCovers=function({E,S,node,btn,modal,themes,themeJournals,selectedTheme,onChange}){
  const trigger=document.querySelector('#journal-theme-covers-open');
  let settings=new Map(),pending;
  function readSettings(){
   if(!pending)pending=S.themeCovers().then(rows=>{
    settings=new Map(rows.map(row=>[row.theme_id,row]));
    onChange(settings);
   }).finally(()=>pending=null);
   return pending;
  }
  void readSettings().catch(()=>{});
  if(!S.owner)return;

  trigger.hidden=false;
  trigger.onclick=()=>{
   const dialog=modal('设置主题图');
   dialog.classList.add('journal-theme-cover-dialog');
   const close=dialog.querySelector('.journal-modal-actions button');
   const select=node('select');
   for(const id of themes)select.add(new Option(E.themes[id],id));
   select.value=selectedTheme()||themes[0];
   const field=node('label','主题');select.id='journal-theme-cover-select';field.htmlFor=select.id;
   const preview=node('div','','journal-theme-cover-preview');
   const caption=node('p','','journal-theme-cover-caption');
   const status=node('p','','journal-theme-cover-status');status.setAttribute('role','status');
   const input=node('input');
   input.type='file';input.accept='image/jpeg,image/png,image/webp,image/gif,image/avif';
   const fileField=node('label','上传照片');fileField.append(input);
   const journalPicker=journalPhotoPicker({
    E,S,node,btn,themeJournals,isDisabled:()=>busy||!ready,isSelected:id=>pick?.journalMediaId===id,
    choose(medium){
     discardPick();pick={journalMediaId:medium.id,medium};announce('');
     drawPreview();
    }
   });
   const album=node('details','','journal-theme-cover-album');
   const search=node('input');
   search.type='search';search.placeholder='搜索城市';
   const searchField=node('label','查找相册照片');searchField.append(search);
   const albumGrid=node('div','','journal-theme-cover-grid');
   const albumStatus=node('p');albumStatus.setAttribute('role','status');
   const more=btn('查看更多照片',()=>{visible+=24;drawAlbum();});
   const save=btn('保存为公开主题图',()=>void submit(false),'journal-primary');
   const reset=btn('恢复自动选图',()=>void submit(true));
   const retry=btn('重试读取主题图',()=>void load());retry.hidden=true;
   const actions=node('div','','journal-theme-cover-actions');actions.append(save,reset);
   const footer=node('div','','journal-theme-cover-footer');footer.append(actions,status,retry);
   album.append(node('summary','从公开城市相册选图'),searchField,albumGrid,more,albumStatus);
   dialog.append(node('p','为「按主题翻阅」设置展示图。保存后，所有访客都能看到这张图。'),
    field,select,preview,caption,journalPicker.details,fileField,album,footer);
   let busy=false,ready=false,albumRows=null,albumPending=false,pick=null,blobURL='',previewURL='',previewRequest=0,visible=24;

   function announce(message,error=false){
    status.textContent=message;
    status.classList.toggle('journal-error',error);
   }
   function discardPick(){
    if(blobURL)URL.revokeObjectURL(blobURL);
    blobURL='';pick=null;input.value='';
   }
   function setBusy(value){
    busy=value;
    close.disabled=select.disabled=value;
    input.disabled=search.disabled=value||!ready;
    albumGrid.querySelectorAll('button').forEach(button=>button.disabled=value||!ready);
    more.disabled=value;
    journalPicker.refresh();
    save.disabled=value||!ready||!pick;
    reset.disabled=value||!ready||!settings.has(select.value);
    dialog.setAttribute('aria-busy',String(value));
   }
   function clearPreview(){
    previewRequest++;
    S.releaseMediaURL(previewURL);
    previewURL='';
    preview.replaceChildren();
   }
   function showPreview(url,album=false){
    const img=node('img');img.alt='主题图预览';
    img.onerror=()=>{if(preview.contains(img))preview.replaceChildren(node('span','图片暂时无法预览'));};
    if(album)window.TRAVEL_PHOTOS.setImage(img,url,{size:'grid',loading:'eager'});
    else img.src=url;
    preview.replaceChildren(img);
   }
   async function drawJournalPreview(setting,medium){
    const token=previewRequest;
    preview.append(node('span','正在读取手记照片…'));
    try{
     medium=medium||await S.themeCoverMedia(setting);
     if(token!==previewRequest)return;
     if(!medium){
      preview.replaceChildren(node('span','原手记照片已不可用，页面使用自动选图。'));
      return;
     }
     if(medium.source==='public_album'){showPreview(medium.public_url,true);return;}
     const url=await S.mediaURL(medium);
     if(token!==previewRequest){S.releaseMediaURL(url);return;}
     previewURL=url;showPreview(url);
    }catch{
     if(token===previewRequest)preview.replaceChildren(node('span','手记照片暂时无法预览'));
    }
   }
   function drawPreview(){
    const setting=settings.get(select.value);
    clearPreview();
    if(pick?.medium||(!pick&&setting?.journal_media_id))void drawJournalPreview(setting,pick?.medium);
    else{
     const url=pick?(blobURL||pick.albumUrl):S.themeCoverURL(setting);
     if(url)showPreview(url,Boolean(pick?pick.albumUrl:setting?.album_url));
     else preview.append(node('span','自动选图'));
    }
    caption.textContent=pick?'待保存的主题图':setting?'当前设置的主题图':'自动从公开手记选图';
    const pressed=albumGrid.querySelector('[aria-pressed=true]');
    if(pressed&&pressed.dataset.albumURL!==pick?.albumUrl)pressed.setAttribute('aria-pressed','false');
    setBusy(busy);
   }
   function drawAlbum(){
    if(!albumRows)return;
    const query=search.value.trim().toLocaleLowerCase();
    const matches=albumRows.filter(({city})=>String(city||'').toLocaleLowerCase().includes(query));
    const focused=document.activeElement?.dataset.albumURL;
    albumGrid.replaceChildren(...matches.slice(0,visible).map(({city,url},index)=>{
     const button=btn('',()=>{
      discardPick();pick={albumUrl:url};announce('');
      drawPreview();
      albumGrid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      button.setAttribute('aria-pressed','true');
     });
     button.dataset.albumURL=url;
     button.disabled=busy||!ready;
     button.setAttribute('aria-label',`选择${city}的第 ${index+1} 张照片`);
     button.setAttribute('aria-pressed',String(pick?.albumUrl===url));
     const img=node('img');
     img.alt='';img.decoding='async';
     img.addEventListener('error',()=>img.hidden=true,{once:true});
     window.TRAVEL_PHOTOS.setImage(img,url,{size:'thumb',loading:'lazy'});
     button.append(img,node('span',city));
     return button;
    }));
    if(focused)[...albumGrid.children].find(button=>button.dataset.albumURL===focused)?.focus({preventScroll:true});
    more.hidden=matches.length<=visible;
    albumStatus.textContent=matches.length?'':'没有找到符合条件的公开相册照片。';
   }
   async function loadAlbum(){
    if(albumPending||albumRows)return;
    albumPending=true;
    albumStatus.textContent='正在读取公开相册…';more.hidden=true;
    try{
     albumRows=(await S.album()).filter(photo=>S.isThemeAlbumURL(photo.url));
     drawAlbum();
    }catch{
     albumStatus.replaceChildren(node('span','暂时无法读取公开相册。'),btn('重试读取相册',()=>void loadAlbum()));
    }finally{albumPending=false;}
   }
   async function load(){
    setBusy(true);retry.hidden=true;announce('正在读取主题图设置…');
    try{
     await readSettings();
     ready=true;
     announce('');
    }catch(error){
     const missing=['42P01','PGRST205'].includes(error.code);
     announce(missing?'主题图配置尚未启用，请先应用主题图迁移。':'主题图设置暂时无法读取，请重试。',true);
     retry.hidden=false;
    }finally{setBusy(false);drawPreview();}
   }
   async function submit(automatic){
    if(busy||!ready||(!automatic&&!pick))return;
    const id=select.value,previous=settings.get(id);
    setBusy(true);announce(automatic?'正在恢复自动选图…':'正在保存主题图…');
    try{
     if(automatic){
      await S.resetThemeCover(id,previous);
      settings.delete(id);
     }else settings.set(id,await S.saveThemeCover(id,pick,previous));
     onChange(new Map(settings));
     discardPick();drawAlbum();
     announce(automatic?`${E.themes[id]}已恢复自动选图。`:`${E.themes[id]}的主题图已保存。`);
    }catch(error){announce(error.message||'暂时无法保存，请重试。',true);}
    finally{setBusy(false);drawPreview();}
   }
   input.onchange=()=>{
    const file=input.files[0];
    if(!file)return;
    const {error}=window.TRAVEL_PHOTO_UPLOAD.validate(file);
    if(error){input.value='';announce(error,true);return;}
    discardPick();pick={file};blobURL=URL.createObjectURL(file);
    announce('');drawPreview();drawAlbum();
   };
   select.onchange=()=>{
    discardPick();announce('');journalPicker.setTheme(select.value);drawPreview();drawAlbum();
   };
   search.oninput=()=>{visible=24;drawAlbum();};
   album.addEventListener('toggle',()=>{if(album.open)void loadAlbum();});
   dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
   dialog.addEventListener('click',event=>{if(busy&&event.target===dialog)event.stopImmediatePropagation();},true);
   dialog.addEventListener('close',()=>{
    discardPick();clearPreview();journalPicker.close();
   },{once:true});
   journalPicker.setTheme(select.value);
   more.hidden=true;drawPreview();dialog.showModal();
   void load();
  };
 };
})();
