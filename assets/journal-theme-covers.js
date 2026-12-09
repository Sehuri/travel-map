(function(){
 'use strict';
 window.initializeJournalThemeCovers=function({E,S,node,btn,modal,themes,selectedTheme,onChange}){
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
    field,select,preview,caption,fileField,album,footer);
   let busy=false,ready=false,albumRows=null,albumPending=false,pick=null,blobURL='',visible=24;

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
    save.disabled=value||!ready||!pick;
    reset.disabled=value||!ready||!settings.has(select.value);
    dialog.setAttribute('aria-busy',String(value));
   }
   function drawPreview(){
    const setting=settings.get(select.value);
    const url=blobURL||pick?.albumUrl||(setting&&S.themeCoverURL(setting));
    preview.replaceChildren();
    if(url){
     const img=node('img');img.alt='主题图预览';
     img.onerror=()=>{if(preview.contains(img))preview.replaceChildren(node('span','图片暂时无法预览'));};
     if(!blobURL&&(pick?.albumUrl||setting?.album_url))window.TRAVEL_PHOTOS.setImage(img,url,{size:'grid',loading:'eager'});
     else img.src=url;
     preview.append(img);
    }else preview.append(node('span','自动选图'));
    caption.textContent=pick?'待保存的主题图':setting?'当前设置的主题图':'自动从公开手记选图';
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
   select.onchange=()=>{discardPick();announce('');drawPreview();drawAlbum();};
   search.oninput=()=>{visible=24;drawAlbum();};
   album.addEventListener('toggle',()=>{if(album.open)void loadAlbum();});
   dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
   dialog.addEventListener('click',event=>{if(busy&&event.target===dialog)event.stopImmediatePropagation();},true);
   dialog.addEventListener('close',discardPick,{once:true});
   more.hidden=true;drawPreview();dialog.showModal();
   void load();
  };
 };
})();
