(function(){
 'use strict';
 const E=window.JOURNAL_ENGINE,S=window.JOURNAL_SERVICE;
 const $=s=>document.querySelector(s);
 const node=(tag,text='',cls)=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
 const link=(text,url,cls)=>{const a=node('a',text,cls);a.href=url;return a;};
 const btn=(text,fn,cls)=>{const b=node('button',text,cls);b.type='button';b.onclick=fn;return b;};
 const params=new URLSearchParams(location.search);
 let updates=null,retryList=async()=>{await S.init();document.querySelectorAll('.journal-owner').forEach(n=>n.hidden=!S.owner);await list();};
 const returnURL=()=>{const u=new URL('./journals.html',location.href),raw=params.get('return');try{if(raw){const saved=new URL(raw,location.href);if(saved.origin===u.origin&&[u.pathname,new URL('./journal-themes.html',u).pathname].includes(saved.pathname)&&!(params.get('context')==='public'&&saved.searchParams.get('view')==='mine'))return saved.href;}}catch{}return u.href;};
 function status(text,error=false){$('#journal-status').textContent=text;$('#journal-status').classList.toggle('journal-error',error);}
 function failure(e){const message=['42P01','PGRST205'].includes(e.code)?'手记服务尚未配置完成，请稍后再来。':`暂时无法读取或保存手记。${e.message||''} 可稍后重试。`;status(message,true);$('#journal-retry').hidden=false;}
 function navigation(){
  const names=[['地图','./index.html#map-section'],['旅程','./index.html#journey-archive'],['影像','./index.html#photo-cinema'],['手记','./journals.html'],['数据','./index.html#journey-stats'],['百城计划','./index.html#hundred-cities'],['下一站','./discover.html']];
  const header=node('header','','site-header'),brand=link('','./index.html','brand');brand.append(node('span','S','brand-mark'),node('span','SEHURI','desktop-brand-title'));const brandText=brand.querySelector('.desktop-brand-title');brandText.append(node('small','旅行足迹'));header.append(brand);
  const actions=node('div','','header-actions'),nav=node('nav','','desktop-nav');nav.setAttribute('aria-label','旅行主题');
  for(const [name,url]of names){const a=link(name,url);if(name==='手记')a.setAttribute('aria-current','page');nav.append(a);}
  const menu=node('nav','','site-menu');menu.id='journal-menu';menu.setAttribute('popover','auto');menu.setAttribute('aria-label','更多导航');
  names.concat([['按主题探索','./journal-themes.html'],['城市时间线','./index.html#memories'],['往年今日','./index.html#memory-rewind'],['评分排行','./index.html#ratings'],['我的愿望','./index.html#wishlist-panel']]).forEach(([name,url])=>{const a=link(name,url);if(name===(location.pathname.endsWith('/journal-themes.html')?'按主题探索':'手记'))a.setAttribute('aria-current','page');menu.append(a);});
  const mine=link('我的记录','./journals.html?view=mine','journal-owner');mine.hidden=true;menu.append(mine);
  const toggle=btn('',()=>{} ,'icon-button');toggle.setAttribute('popovertarget',menu.id);toggle.setAttribute('aria-label','打开导航菜单');toggle.setAttribute('aria-expanded','false');toggle.onclick=null;toggle.append(node('span','','ui-icon icon-menu'));menu.addEventListener('toggle',e=>toggle.setAttribute('aria-expanded',String(e.newState==='open')));
  actions.append(nav,toggle);header.append(actions);const dock=node('nav','','mobile-dock');dock.setAttribute('aria-label','手机快捷导航');
  [['地图','map-section','pin'],['旅程','journey-archive','list'],['影像','photo-cinema','photo'],['愿望','wishlist-panel','heart']].forEach(([name,hash,icon])=>{const a=link('',`./index.html#${hash}`);a.append(node('span','',`ui-icon icon-${icon}`),node('span',name));dock.append(a);});
  $('#journal-navigation').append(header,menu,dock);
 }
 function modal(title){const d=node('dialog'),h=node('h2',title);h.id=`journal-modal-${crypto.randomUUID()}`;d.setAttribute('aria-labelledby',h.id);const trigger=document.activeElement;const controls=node('div','','journal-modal-actions');controls.append(btn('关闭',()=>d.close()));d.append(controls,h);d.addEventListener('close',()=>{d.remove();if(trigger?.isConnected)trigger.focus({preventScroll:true});});d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});document.body.append(d);return d;}
 async function image(m,large=false){
  const img=node('img');
  img.alt='手记照片';
  img.loading=large?'eager':'lazy';
  img.decoding='async';
  try{
   if(m.source==='public_album')window.TRAVEL_PHOTOS.setImage(img,m.public_url,{size:large?'large':'grid',loading:img.loading});
   else img.src=await S.mediaURL(m,large);
  }catch{img.alt='照片暂时无法加载';img.dataset.loadError='true';}
  return img;
 }
 async function cover(m,click){const wrap=node('div','','journal-cover');if(!m){wrap.append(node('span','暂无照片','journal-no-photo'));return wrap;}const img=await image(m,Boolean(click));function unavailable(){img.hidden=true;if(wrap.querySelector('.journal-image-error'))return;const error=node('div','','journal-image-error');error.setAttribute('role','status');error.append(node('span','照片暂时无法加载'),btn('重新加载照片',async()=>{const replacement=await cover(m,click);wrap.replaceWith(replacement);}));wrap.append(error);}img.onerror=unavailable;if(click){const b=btn('照片查看器',click);b.setAttribute('aria-label','打开照片查看器');b.textContent='';b.append(img);wrap.append(b);}else wrap.append(img);if(img.dataset.loadError)unavailable();return wrap;}
 function meta(j){const n=node('p');n.append(node('span',j.content.visit_date||'日期待补充'),document.createTextNode(' · '),node('span',j.content.rating==null?'未评分':`我的评分 ${j.content.rating} / 10`,'journal-rating'));return n;}
 function themeTags(content,page='./journals.html',mine=false){
  const wrap=node('div','','journal-tags journal-theme-tags');
  for(const [id,role] of [[content.primary_theme,'主主题'],[content.secondary_theme,'副主题']]){
   if(!E.isTheme(id))continue;
   const url=new URL(page,location.href);
   url.searchParams.set('theme',id);
   if(mine)url.searchParams.set('view','mine');
   const chip=link(E.themes[id],url,`journal-theme-chip ${role==='主主题'?'is-primary':''}`);
   chip.setAttribute('aria-label',`${role}：${E.themes[id]}`);
   chip.title=role;
   wrap.append(chip);
  }
  return wrap;
 }
 function tags(c){const wrap=node('div','','journal-tags');(c.tags||[]).forEach(t=>wrap.append(node('span',t,'journal-tag')));return wrap;}
 async function viewer(media,start){const d=modal('旅行照片');d.classList.add('journal-viewer');const area=node('div'),text=node('p'),controls=node('div','','journal-modal-actions');let index=start,version=0;async function render(){const token=++version;area.replaceChildren(node('p','正在读取照片…'));const img=await image(media[index],true);if(token!==version)return;function unavailable(){if(token===version)area.replaceChildren(node('p','照片暂时无法加载，请重试。','journal-error'),btn('重新加载照片',()=>void render()));}img.onerror=unavailable;if(img.dataset.loadError)unavailable();else area.replaceChildren(img);text.textContent=`${index+1} / ${media.length}${media[index].caption?' · '+media[index].caption:''}`;prev.disabled=index===0;next.disabled=index===media.length-1;}
  const prev=btn('上一张',()=>{index--;void render();}),next=btn('下一张',()=>{index++;void render();});controls.append(prev,text,next);d.append(area,controls);d.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'&&index>0){index--;void render();}if(e.key==='ArrowRight'&&index<media.length-1){index++;void render();}});d.showModal();await render();
 }
 async function readArticle(target,j,{preview=false}={}){
  target.replaceChildren();if(preview)target.append(node('p','预览 · 尚未保存或发布。关闭后继续编辑。','journal-preview-notice'));
  target.append(node('h1',E.title(j.content,j.place)),node('p',[j.place.name,j.place.country,j.place.location].filter(Boolean).join(' · ')),meta(j),themeTags(j.content),tags(j.content));
  const ids=(j.content.photos||[]).map(p=>p.id),rows=ids.length?await S.media(ids):[],media=ids.map(id=>{const m=rows.find(m=>m.id===id);return m?{...m,caption:j.content.photos.find(p=>p.id===id)?.caption||''}:null;}).filter(Boolean);const chosen=media.find(m=>m.id===j.content.cover_id)||media[0];
  target.append(await cover(chosen,chosen?()=>viewer(media,media.indexOf(chosen)):null));
  if(media.length>1){const strip=node('div','','journal-thumbnails');for(let i=0;i<media.length;i++){const b=btn('',()=>viewer(media,i));b.setAttribute('aria-label',`查看第 ${i+1} 张照片`);b.append(await image(media[i]));strip.append(b);}target.append(strip);}
  const layout=node('div','','journal-reading-layout'),body=node('section'),aside=node('aside','','journal-reading-aside');body.append(node('h2','留在这里的感受'),node('p',j.content.body||'暂未填写感受。','journal-body'));
  const revisit={yes:'还想再去一次',no:'暂时不再访',maybe:'也许会再访'}[j.content.revisit];if(revisit)body.append(node('p',revisit,'journal-tag'));
  aside.append(node('h3','地点资料'),node('p',j.place.location||'位置待补充'),node('p',E.kinds[j.place.kind]||j.place.kind));
  if(j.place.city_name)aside.append(link(`查看城市：${j.place.city_name}`,`./index.html?city=${encodeURIComponent(j.place.city_name)}`));
  if(!preview){const trip=await S.linked(j.id);if(trip)aside.append(node('h3','属于这趟旅程'),link(trip.title,`./journey.html?slug=${encodeURIComponent(trip.slug)}`));}
  layout.append(body,aside);target.append(layout);
 }
 async function list(){
  const mine=params.get('view')==='mine';
  const form=$('#journal-filters'),grid=$('#journal-grid'),empty=$('#journal-empty');
  const themeSelect=form.elements.theme,citySelect=form.elements.city,cityRetry=$('#journal-city-retry'),cityHelp=$('#journal-city-help');
  const C=window.JOURNAL_CURATION_ENGINE,P=window.JOURNAL_PINNING_ENGINE;
  document.body.classList.add(mine?'journal-management':'journal-curated');
  document.querySelectorAll('#journal-filters .journal-owner').forEach(n=>n.hidden=!mine||!S.owner);
  if(mine&&!S.owner){form.hidden=true;status('此页面不可用，请返回公开手记。');return;}
  if(mine){
   $('#journal-advanced').hidden=false;
   $('#journal-management-theme').hidden=false;
  }
  const title=$('#journal-list-title');
  title.textContent=mine?'我的记录':'公开手记';
  for(const id of mine?Object.keys(E.themes):C.themeOrder)themeSelect.add(new Option(E.themes[id],id));
  let all=[],items=[],cities=[],phase='loading',cityState='loading',themeFailed=false;
  let pinnedOnly=false,cityCountry='',batch=C.batchSize,recordRequest=0;
  const cardCache=new Map(),mediaCache=new Map(),pendingMedia=new Map();
  const curation=mine?null:window.createJournalCuration({
   E,node,btn,loadThemeImage:async id=>{const medium=(await mediaRows([id]))[0];return medium?image(medium):null;},
   async loadCustomThemeImage(cover){
    const img=node('img');img.alt='';img.decoding='async';
    // Check public album previews and their original before falling back to the representative.
    const medium=cover.journal_media_id?await S.themeCoverMedia(cover):null;
    if(cover.journal_media_id&&!medium)return null;
    const albumURL=medium?.public_url||cover.album_url;
    const source=albumURL?await window.TRAVEL_PHOTOS.loadImage(albumURL,'grid')
     :medium?await S.mediaURL(medium):S.themeCoverURL(cover);
    if(!source)return null;
    img.src=source;
    try{await img.decode();}catch(error){S.releaseMediaURL(source);throw error;}
    return img;
   },
   selectTheme(id){chooseTheme(id);},
   removeFilter(key){
    if(key==='browse')pinnedOnly=false;
    else if(key==='city'){citySelect.value='';cityCountry='';}
    else form.elements[key].value=key==='sort'?'visit':'';
    changeFilters(true);
   },
   showResults,
   showAll(){pinnedOnly=false;form.elements.sort.value='visit';changeFilters();},
   showPinned(){
    pinnedOnly=true;
    if(form.elements.sort.value==='rating')form.elements.sort.value='visit';
    changeFilters();
   },
   sortRating(){pinnedOnly=false;form.elements.sort.value='rating';changeFilters();},
   openRandom(){
    let previous;
    try{previous=sessionStorage.getItem('journal-last-random');}catch{}
    const record=C.randomRecord(items,previous);
    if(!record)return;
    try{sessionStorage.setItem('journal-last-random',record.id);}catch{}
    saveReturn(null,'journal-random');
    location.href=readURL(record);
   },
   async loadMore(){
    const firstNew=items[batch]?.id;
    batch+=C.batchSize;
    await render().catch(failure);
    if($('#journal-load-more').hidden&&document.activeElement===document.body){
     [...grid.children].find(card=>card.dataset.journalId===firstNew)?.querySelector('h3 a')?.focus();
    }
   }
  });
  if(curation)window.initializeJournalThemeCovers({
   E,S,node,btn,modal,themes:C.themeOrder,
   themeJournals:(records,id)=>C.results(records,{theme:id}),
   selectedTheme:()=>themeSelect.value,
   onChange:settings=>curation.setCovers(settings)
  });
  const pinning=window.createJournalPinning({E,S,node,link,btn,mine,refresh:()=>loadRecords(),onChange:async(state,id)=>{
   const previous=all.find(j=>j.id===id);
   if(previous&&P.eligible(state)&&previous.published_version_id!==state.published_version_id){await loadRecords();return;}
   all=all.map(j=>j.id===id?{...j,pinned_at:state.pinned_at,status:state.status,visibility:state.visibility,published_version_id:state.published_version_id}:j);
   if(!mine)all=all.filter(P.eligible);
   await render({anchor:true,changedId:id}).catch(failure);
  }});
  function filters(){
   const f=Object.fromEntries(new FormData(form));
   const option=citySelect.selectedOptions[0];
   f.city=option?.dataset.city||citySelect.value;
   f.cityCountry=f.city?(cityCountry||option?.dataset.country||''):'';
   if(!mine){delete f.status;delete f.visibility;if(pinnedOnly)f.browse='pinned';}
   return f;
  }
  function knownCity(f){return cities.some(c=>c.name===f.city&&(!f.cityCountry||c.country===f.cityCountry));}
  function syncUpdates(){
   const f=filters();delete f.browse;
   updates?.setSnapshot({phase,records:all,filters:f,cityState,cityUnavailable:cityState==='ready'&&Boolean(f.city)&&!knownCity(f)});
  }
  function addOptions(name,values,label){
   const select=form.elements[name],current=select.value;
   select.replaceChildren(new Option(label,''));
   for(const value of values)select.add(new Option(value,value));
   if(current&&!values.includes(current))select.add(new Option(current,current));
   select.value=current;
  }
  function options(){
   addOptions('region',[...new Set([...all.map(j=>j.place.country),...cities.map(c=>c.country)].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-CN')),'全部国家 / 地区');
   addOptions('year',[...new Set(all.map(j=>j.content.visit_date?.slice(0,4)).filter(Boolean))].sort().reverse(),'全部年份');
  }
  function ensureCityOption(name,country){
   if(!name)return '';
   const match=[...citySelect.options].find(option=>(option.dataset.city||option.value)===name&&(!country||(option.dataset.country||option.dataset.groupCountry)===country));
   if(match)return match.value;
   const value=[...citySelect.options].some(option=>option.value===name)?E.cityIdentity(name,country):name;
   const option=new Option(name,value);
   option.dataset.city=name;
   if(country)option.dataset.country=country;
   citySelect.add(option);
   return value;
  }
  function cityOptions(){
   const f=filters(),counts=new Map(),regions=new Map();
   for(const c of cities)counts.set(c.name,(counts.get(c.name)||0)+1);
   citySelect.replaceChildren(new Option(mine?`全部已到访城市（${cities.length}）`:'全部城市',''));
   for(const country of [...new Set(cities.map(c=>c.country))].sort((a,b)=>a.localeCompare(b,'zh-CN'))){
    const group=node('optgroup');group.label=country;regions.set(country,group);citySelect.append(group);
   }
   for(const c of cities){
    const multiple=counts.get(c.name)>1;
    const option=new Option(multiple?`${c.name}（${c.country}）`:c.name,multiple?E.cityIdentity(c.name,c.country):c.name);
    option.dataset.city=c.name;option.dataset.groupCountry=c.country;
    if(multiple)option.dataset.country=c.country;
    regions.get(c.country).append(option);
   }
   citySelect.value=ensureCityOption(f.city,f.cityCountry);
  }
  function applyParams(source){
   const theme=source.get('theme'),legacy=source.get('kind'),city=source.get('city')||'';
   pinnedOnly=!mine&&source.get('browse')==='pinned';
   cityCountry=source.get('cityCountry')||'';
   citySelect.value=ensureCityOption(city,cityCountry);
   themeSelect.value=E.isTheme(theme)?theme:'';
   form.elements.kind.value=!E.isTheme(theme)&&Object.hasOwn(E.kinds,legacy)?legacy:'';
   for(const name of ['q','region','year','sort','status','visibility']){
    const input=form.elements[name];
    let value=source.get(name)||(name==='sort'?'visit':'');
    if(name==='region'&&city)value='';
    if(['region','year'].includes(name)&&value&&![...input.options].some(o=>o.value===value))input.add(new Option(value,value));
    input.value=value;
   }
   if(!form.elements.sort.value||pinnedOnly&&form.elements.sort.value==='rating')form.elements.sort.value='visit';
  }
  function updateURL(f){
   const url=new URL('./journals.html',location.href);
   if(mine)url.searchParams.set('view','mine');
   for(const [key,value]of Object.entries(f))if(value&&!(key==='sort'&&value==='visit'))url.searchParams.set(key,value);
   if(updates?.isOpen())url.searchParams.set('updates','1');
   history.replaceState(history.state,'',url);
  }
  const returnKey=()=>`journal-return:${location.pathname}${location.search}`;
  function saveReturn(card,focus){
   try{
    sessionStorage.setItem(returnKey(),JSON.stringify({y:scrollY,id:card?.dataset.journalId,offset:card?.getBoundingClientRect().top,focus,batch,...curation?.snapshot()}));
   }catch{}
  }
  function returnState(){
   try{const key=returnKey(),saved=JSON.parse(sessionStorage.getItem(key));if(saved)sessionStorage.removeItem(key);return saved;}catch{return null;}
  }
  function readURL(record){
   const href=new URL('./journal.html',location.href);
   href.searchParams.set('id',record.id);
   if(!mine)href.searchParams.set('context','public');
   href.searchParams.set('return',location.pathname+location.search);
   return href;
  }
  function chooseTheme(id){
   themeSelect.value=id;
   if(id)form.elements.kind.value='';
   changeFilters();
  }
  function showResults(){
   if(mine||updates?.isOpen())return;
   title.focus({preventScroll:true});
   title.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function changeFilters(toResults=false){
   batch=C.batchSize;
   void render().then(()=>{if(toResults)showResults();}).catch(failure);
  }
  function resetFilters(keepCity=false){
   const selected=keepCity?citySelect.value:'',country=keepCity?cityCountry:'';
   for(const name of ['q','region','year','theme','kind','status','visibility'])form.elements[name].value='';
   form.elements.sort.value='visit';
   citySelect.value=selected;cityCountry=country;pinnedOnly=false;
   changeFilters();
   (keepCity||citySelect.disabled?form.elements.q:citySelect).focus({preventScroll:true});
  }
  function showEmpty(f,cityPending){
   empty.replaceChildren();empty.hidden=false;
   let heading='没有符合条件的手记',description='当前条件下还没有手记。试试调整筛选，看看其他旅行记忆。';
   const selected=cities.find(c=>c.name===f.city&&(!f.cityCountry||f.cityCountry===c.country));
   const actions=node('div','','journal-empty-actions');
   if(cityPending){
    heading='正在核对所选城市…';description='城市列表读取完成后，会显示这座城市的手记。';
   }else if(f.city&&cityState==='error'){
    heading='城市列表暂时无法读取';description='可重试加载城市，或清除筛选继续浏览。';
   }else if(themeFailed&&f.theme){
    heading='当前主题暂时无法确认';description='请重试读取主题，或移除主题继续浏览。';
   }else if(f.browse==='pinned'){
    heading='当前范围暂无置顶手记';description='退出置顶精选后可查看原筛选范围的手记。';
    actions.append(btn('退出置顶精选',()=>{pinnedOnly=false;changeFilters();$('#journal-pinned-only').focus({preventScroll:true});},'journal-primary'));
   }else if(f.city&&!selected){
    heading='所选城市不在当前已到访列表中';description='可以重新选择城市，或浏览全部手记。';
   }else if(selected){
    if(E.filter(all,{city:selected.name,cityCountry:f.cityCountry}).length){
     heading=`没有符合条件的「${selected.name}」手记`;
     description='这座城市有手记。可以保留城市，清除其他筛选。';
     actions.append(btn('仅看这座城市',()=>resetFilters(true),'journal-primary'));
    }else{
     heading=`还没有「${selected.name}」的${mine?'':'公开'}手记`;
     description='可以先看看城市足迹，或浏览其他手记。';
    }
    actions.append(link('查看城市足迹',`./index.html?city=${encodeURIComponent(selected.name)}`,'journal-empty-link'));
   }
   if(Object.entries(f).some(([key,value])=>value&&!(key==='sort'&&value==='visit')))actions.append(btn('清除筛选，浏览全部手记',()=>resetFilters()));
   empty.append(node('span','','ui-icon icon-list'),node('h3',heading),node('p',description),actions);
   empty.firstChild.setAttribute('aria-hidden','true');
  }
  async function mediaRows(ids){
   const needed=ids.filter(id=>!pendingMedia.has(id)&&!mediaCache.has(id));
   if(needed.length){
    const pending=S.media(needed).then(rows=>{
     const index=new Map(rows.map(row=>[row.id,row]));
     needed.forEach(id=>mediaCache.set(id,index.get(id)||null));
    }).finally(()=>needed.forEach(id=>pendingMedia.delete(id)));
    needed.forEach(id=>pendingMedia.set(id,pending));
   }
   await Promise.all(new Set(ids.map(id=>pendingMedia.get(id)).filter(Boolean)));
   return ids.map(id=>mediaCache.get(id));
  }
  function cardFor(j){
   const signature=JSON.stringify([j.content,j.place,j.status,j.visibility,Boolean(j.draft&&j.version)]),cached=cardCache.get(j.id);
   if(cached?.signature===signature)return cached.card;
   const card=node('article','','journal-card');card.dataset.journalId=j.id;
   const c=j.content,coverId=C.coverId(j),name=E.title(c,j.place),coverLink=link('','#');
   const coverArea=node('div','','journal-card-media');
   const frame=node('div','','journal-cover'),placeholder=node('span',coverId?'':'暂无照片','journal-no-photo');
   coverLink.setAttribute('aria-label',`翻开${name}`);
   frame.append(placeholder);coverLink.append(frame);coverArea.append(coverLink);
   if(coverId){
    let loading=false;
    function showFailure(){
     frame.replaceChildren(placeholder);
     if(coverArea.querySelector('.journal-image-error'))return;
     const error=node('div','','journal-image-error');
     const retry=btn('重新加载照片',()=>{error.remove();void card.loadCover();});
     error.append(node('span','照片暂时无法加载'),retry);coverArea.append(error);
    }
    card.loadCover=async()=>{
     if(loading)return;
     loading=true;
     try{
      const medium=(await mediaRows([coverId]))[0];
      if(!medium){placeholder.textContent='暂无照片';card.loadCover=null;return;}
      const img=await image(medium);
      if(img.dataset.loadError){showFailure();return;}
      img.addEventListener('error',showFailure,{once:true});
      img.addEventListener('load',()=>card.loadCover=null,{once:true});
      frame.replaceChildren(img);
     }catch{showFailure();}
     finally{loading=false;}
    };
   }
   const heading=node('h3'),titleLink=link(name,'#'),moreLink=link('翻开这篇 →','#');
   heading.append(titleLink);
   const location=mine?[j.place.name,j.place.country,j.place.location]
    :[j.place.city_name,j.place.name,c.visit_date||'日期待补充'];
   const place=node('p',[...new Set(location.filter(Boolean))].join(' · '),'journal-card-place');
   if(!mine&&place.textContent){
    const icon=node('span','','ui-icon icon-pin');
    icon.setAttribute('aria-hidden','true');place.prepend(icon);
   }
   card.append(coverArea,place,heading);
   if(mine)card.append(meta(j));
   card.append(node('p',c.body||'暂无感受文字','journal-excerpt'));
   if(mine)card.append(node('p',`${E.statuses[j.status]} · ${j.visibility==='public'?'公开':'仅自己'}${j.draft&&j.version?' · 有私有修订草稿':''}`,'status-muted'));
   const bottom=node('div','','journal-card-bottom');bottom.append(tags(c),moreLink);
   const themes=themeTags(c,'./journals.html',mine);
   if(!mine)themes.querySelectorAll('a').forEach(a=>a.addEventListener('click',event=>{
    if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    const id=new URL(a.href).searchParams.get('theme');chooseTheme(themeSelect.value===id?'':id);
   }));
   card.append(themes);
   if(!mine)card.append(node('p',c.rating==null?'未评分':`我的评分 ${c.rating} / 10`,'journal-rating'));
   card.append(bottom);
   for(const [a,role] of [[coverLink,'cover'],[titleLink,'title'],[moreLink,'more']]){
    a.dataset.journalRead=role;
    a.addEventListener('click',()=>saveReturn(card,role));
   }
   cardCache.set(j.id,{signature,card});
   return card;
  }
  let coverObserver;
  if(window.IntersectionObserver)coverObserver=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries)if(isIntersecting){
    coverObserver.unobserve(target);
    void target.loadCover?.();
   }
  },{rootMargin:'240px'});
  async function render({anchor=false,changedId=null}={}){
   const f=filters();
   updateURL(f);syncUpdates();curation?.drawFilters(f);
   const pending=Boolean(f.city&&cityState==='loading');
   const unavailable=Boolean(f.city&&cityState!=='loading'&&(cityState==='error'||!knownCity(f)));
   const canList=phase==='ready'||phase==='error'&&all.length>0;
   const matching=!canList||pending||unavailable?[]:mine?E.filter(all,f):C.results(all,f);
   items=matching;
   const ready=canList&&!pending&&!unavailable;
   curation?.drawResults({items,limit:batch,ready});
   title.textContent=mine?'我的记录':f.theme?`${E.themes[f.theme]}手记`:'公开手记';
   const count=$('#journal-count');
   const locality=` · ${new Set(matching.map(j=>j.place.id)).size} 个地点`;
   const prefix=themeFailed&&f.theme||phase==='error'?'已读取 ':'';
   count.textContent=ready?`${prefix}${matching.length} 篇${mine?'手记':''}${locality}`:'';
   if(phase==='ready'){
    const allUnrated=f.sort==='rating'&&!pinnedOnly&&matching.length&&matching.every(j=>j.content.rating==null);
    status(themeFailed?'部分手记主题暂时无法读取，可重试。':pending?'正在核对所选城市…':allUnrated?'当前范围暂无评分':'',themeFailed);
    $('#journal-retry').hidden=!themeFailed;
   }
   if(phase==='loading'){status('正在读取手记…');return;}
   empty.hidden=true;
   if(!matching.length&&(canList||pending||unavailable))showEmpty(f,pending);
   const rendered=mine?matching:matching.slice(0,batch);
   const anchorNode=anchor?[...grid.children].find(n=>n.dataset.journalId!==changedId&&n.getBoundingClientRect().bottom>0&&n.getBoundingClientRect().top<innerHeight):null;
   const savedAnchor=anchorNode?{id:anchorNode.dataset.journalId,top:anchorNode.getBoundingClientRect().top}:null;
   // Individual covers load near the viewport.
   const cards=rendered.map(j=>{
    const card=cardFor(j);
    card.querySelectorAll('[data-journal-read]').forEach(a=>a.href=readURL(j));
    pinning.decorate(card,j);
    return card;
   });
   const focused=document.activeElement;
   coverObserver?.disconnect();
   grid.replaceChildren(...cards);
   for(const card of cards)if(card.loadCover){if(coverObserver)coverObserver.observe(card);else void card.loadCover();}
   if(grid.contains(focused))focused.focus({preventScroll:true});
   if(savedAnchor){
    const restored=cards.find(card=>card.dataset.journalId===savedAnchor.id);
    if(restored)window.scrollBy({top:restored.getBoundingClientRect().top-savedAnchor.top,behavior:'instant'});
   }
   updates?.listRendered();
  }
  async function loadRecords(){
   const request=++recordRequest;
   phase='loading';syncUpdates();status('正在读取手记…');$('#journal-retry').hidden=true;
   try{
    let missingThemes=false;
    const records=await S.records(mine,mine?undefined:{onThemeError:()=>{missingThemes=true;}});
    if(request!==recordRequest)return;
    all=mine?records:records.filter(P.eligible);
    themeFailed=missingThemes;phase='ready';options();curation?.setRecords(all);
    await render();
   }catch(error){
    if(request!==recordRequest)return;
    phase='error';failure(error);await render();
   }
  }
  async function loadCities(){
   if(cityRetry.disabled)return;
   const restoreFocus=document.activeElement===cityRetry;
   cityState='loading';citySelect.disabled=true;cityRetry.disabled=true;cityRetry.hidden=true;
   cityHelp.textContent='正在读取已到访城市…';cityHelp.classList.remove('journal-error');
   citySelect.setAttribute('aria-busy','true');syncUpdates();
   try{
    cities=await S.visitedCities();cityState='ready';options();cityOptions();citySelect.disabled=false;
    cityHelp.textContent=mine?`共 ${cities.length} 座已到访城市，含暂无手记的城市。城市与国家 / 地区可切换筛选。`:'';
   }catch{
    cityState='error';cityHelp.textContent='已到访城市暂时无法读取，可重试。其他手记筛选仍可使用。';
    cityHelp.classList.add('journal-error');cityRetry.hidden=false;
   }finally{cityRetry.disabled=false;citySelect.removeAttribute('aria-busy');}
   if(restoreFocus&&cityState==='ready')citySelect.focus({preventScroll:true});
   await render();
  }
  applyParams(params);updateURL(filters());
  const saved=returnState();
  if(saved){
   if(Number.isSafeInteger(saved.batch)&&saved.batch>=C.batchSize)batch=saved.batch;
   curation?.restore(saved);
  }
  retryList=kind=>kind==='city'?loadCities():loadRecords();
  $('#journal-retry').onclick=()=>void loadRecords();
  cityRetry.onclick=()=>void loadCities().catch(failure);
  form.addEventListener('submit',event=>{event.preventDefault();changeFilters(true);});
  form.addEventListener('input',event=>{
   if(event.target===themeSelect)form.elements.kind.value='';
   if(event.target===citySelect){form.elements.region.value='';cityCountry='';}
   if(event.target===form.elements.region){citySelect.value='';cityCountry='';}
   if(event.target===form.elements.sort)pinnedOnly=false;
   changeFilters(event.target.tagName==='SELECT');
  });
  form.addEventListener('reset',event=>{event.preventDefault();resetFilters();});
  if(!mine){
   window.addEventListener('journal-updates-read',()=>saveReturn(null,'journal-updates-open'));
   window.addEventListener('journal-updates-clear',()=>{
    for(const name of ['q','region','city','year','kind','theme'])form.elements[name].value='';
    cityCountry='';changeFilters();
   });
   window.addEventListener('journal-updates-history',()=>{
    const before=JSON.stringify(filters());
    applyParams(new URLSearchParams(location.search));
    if(before===JSON.stringify(filters()))syncUpdates();else changeFilters();
   });
  }
  await Promise.all([loadRecords(),loadCities()]);
  if(!saved||updates?.isOpen())return;
  requestAnimationFrame(()=>{
   if(Number.isFinite(saved.y))window.scrollTo({top:saved.y,behavior:'instant'});
   const card=[...grid.children].find(item=>item.dataset.journalId===saved.id);
   if(card&&Number.isFinite(saved.offset))window.scrollBy({top:card.getBoundingClientRect().top-saved.offset,behavior:'instant'});
   const target=card?[...card.querySelectorAll('[data-journal-read]')].find(a=>a.dataset.journalRead===saved.focus):document.getElementById(saved.focus);
   target?.focus({preventScroll:true});
  });
 }
 async function detail(){const id=params.get('id'),publicOnly=params.get('context')==='public';$('#journal-back').href=returnURL();if(!id||!/^[0-9a-f-]{36}$/i.test(id)){status('这篇手记暂时不可用。');return;}const j=await S.detail(id,false,{publicOnly});if(!j){status('这篇手记暂时不可用。');return;}
  const article=$('#journal-article');article.hidden=false;status('');await readArticle(article,j);document.title=`${E.title(j.content,j.place)}｜景点手记`;
  if(S.owner){const a=$('#journal-edit-link');a.hidden=false;a.href=`./journal-edit.html?id=${encodeURIComponent(id)}`;const again=link('为这个地点再写一篇',`./journal-edit.html?place=${encodeURIComponent(j.place.id)}`);article.append(again);}
  const related=(await S.records(publicOnly?false:S.owner)).filter(other=>other.id!==j.id&&other.place.id===j.place.id);const section=node('section','','journal-related');section.append(node('h2','同一地点的其他手记'));if(!related.length)section.append(node('p','暂时没有其他可查看的到访手记。'));for(const other of related){const row=node('p'),url=new URL('./journal.html',location.href);url.searchParams.set('id',other.id);if(publicOnly){url.searchParams.set('context','public');url.searchParams.set('return',new URL(returnURL()).pathname+new URL(returnURL()).search);}row.append(link(E.title(other.content,other.place),url));section.append(row);}article.append(section);
 }
 async function start(){navigation();$('#journal-retry').onclick=()=>location.reload();const mode=$('#journal-main').dataset.page;
  if(mode==='list'&&params.get('view')!=='mine')updates=window.createJournalUpdates({E,node,link,btn,retry:kind=>retryList(kind),clearFilters:()=>window.dispatchEvent(new Event('journal-updates-clear'))});
  if(mode==='explore'){
   await window.initializeJournalThemes({E,S,node,link,cover,themeTags});
   return;
  }
  try{await S.init();document.querySelectorAll('.journal-owner').forEach(n=>n.hidden=!S.owner);if(mode==='list')await list();if(mode==='detail')await detail();if(mode==='edit')await window.initializeJournalEditor({E,S,node,link,btn,modal,status,failure,readArticle});}catch(e){failure(e);updates?.setSnapshot({phase:'error'});}}
 window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
 void start();
})();
