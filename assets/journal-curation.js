(function(){
 'use strict';
 window.createJournalCuration=function({E,node,btn,loadThemeImage,loadCustomThemeImage,selectTheme,chooseCity,removeFilter,togglePinned,sortRating,openRandom,loadMore}){
  const C=window.JOURNAL_CURATION_ENGINE,$=selector=>document.querySelector(selector);
  const strip=$('#curation-theme-strip'),previous=$('.curation-strip-prev'),next=$('.curation-strip-next');
  const filters=$('#journal-filters'),panel=$('#journal-advanced'),more=$('#journal-more-filters');
  const count=$('#journal-advanced-count'),active=$('#journal-active-filters'),clear=$('#journal-clear-filters');
  const pinned=$('#journal-pinned-only'),rating=$('#journal-rating-sort'),random=$('#journal-random'),continueButton=$('#journal-load-more');
  const map=window.createJournalCurationMap({chooseCity,node,btn});
  const buttons=new Map();
  let selected='',representatives=new Map(),covers=new Map();
  const observer=window.IntersectionObserver?new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries)if(isIntersecting){observer.unobserve(target);void target.loadPhoto();}
  },{root:strip,rootMargin:'80px'}):null;
  function arrows(){
   previous.hidden=strip.scrollLeft<2;
   next.hidden=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2;
  }
  function moveStrip(direction){
   strip.scrollBy({left:strip.clientWidth*.8*direction,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function reveal(button){
   const bounds=strip.getBoundingClientRect(),item=button.getBoundingClientRect();
   if(item.left<bounds.left||item.right>bounds.right)strip.scrollBy({left:item.left-bounds.left-6,behavior:'instant'});
  }
  function setExpanded(open){
   panel.hidden=!open;more.setAttribute('aria-expanded',String(open));
  }
  for(const id of C.themeOrder){
   const picture=node('span','','curation-theme-picture');
   const fallback=node('span','','ui-icon icon-photo');
   fallback.setAttribute('aria-hidden','true');picture.append(fallback);
   const checked=node('span','✓','curation-theme-checked');checked.setAttribute('aria-hidden','true');picture.append(checked);
   const button=btn('',()=>selectTheme(selected===id?'':id),'curation-theme-card');
   button.dataset.theme=id;
   button.setAttribute('aria-pressed','false');
   button.append(picture,node('span',E.themes[id]));
   button.loadPhoto=async()=>{
    const custom=covers.get(id),mediaId=representatives.get(id);
    const key=photoKey(id);
    if(!key||picture.dataset.photoKey===key)return;
    picture.dataset.photoKey=key;
    let img=null;
    if(custom){
     try{img=await loadCustomThemeImage(custom);}catch{}
    }
    if(!img&&mediaId){
     try{img=await loadThemeImage(mediaId);}catch{}
    }
    if(picture.dataset.photoKey!==key)return;
    if(!img||img.dataset.loadError){
     delete picture.dataset.photoKey;return;
    }
    img.alt='';img.loading='eager';
    img.addEventListener('error',()=>img.remove(),{once:true});
    picture.prepend(img);
   };
   button.addEventListener('focus',()=>reveal(button));
   buttons.set(id,button);strip.append(button);
  }
  previous.onclick=()=>moveStrip(-1);next.onclick=()=>moveStrip(1);
  strip.addEventListener('scroll',arrows,{passive:true});
  if(window.ResizeObserver)new ResizeObserver(arrows).observe(strip);else window.addEventListener('resize',arrows);
  requestAnimationFrame(arrows);
  more.onclick=()=>setExpanded(panel.hidden);
  setExpanded(false);
  pinned.onclick=togglePinned;rating.onclick=sortRating;random.onclick=openRandom;continueButton.onclick=loadMore;
  function applyTheme(id,focus=false){
   if(id===selected&&!focus)return;
   buttons.get(selected)?.setAttribute('aria-pressed','false');
   selected=id;
   const button=buttons.get(id);
   button?.setAttribute('aria-pressed','true');
   requestAnimationFrame(()=>{if(button&&selected===id){reveal(button);if(focus)button.focus({preventScroll:true});}else if(focus)filters.elements.theme.focus({preventScroll:true});});
  }
  function drawFilters(f){
   const sortLabel={rating:'评分最高',updated:'最近更新'}[f.sort];
   const advanced=[f.region,f.year,sortLabel].filter(Boolean).length;
   count.hidden=!advanced;count.textContent=advanced;
   const info=[
    ['theme','主题',E.themes[f.theme]],['kind','类型',E.kinds[f.kind]],['q','搜索',f.q?.trim()],
    ['city','城市',f.city],['region','国家 / 地区',f.region],['year','年份',f.year],
    ['sort','排序',sortLabel],['browse','',f.browse==='pinned'?'置顶精选':'']
   ];
   const pressed=f.browse==='pinned';
   pinned.setAttribute('aria-pressed',String(pressed));rating.setAttribute('aria-pressed',String(!pressed&&f.sort==='rating'));
   applyTheme(f.theme||'');
   const focused=document.activeElement?.dataset.removeFilter;
   active.replaceChildren(...info.filter(([, ,value])=>value).map(([key,label,value])=>{
    const description=label?`${label}：${value}`:value;
    const chip=btn('',()=>removeFilter(key),'curation-filter-chip');
    chip.dataset.removeFilter=key;
    chip.setAttribute('aria-label',`移除${description}`);
    chip.append(node('span',description),node('span','','ui-icon icon-close'));
    chip.lastChild.setAttribute('aria-hidden','true');
    return chip;
   }));
   clear.hidden=!active.childElementCount;
   if(focused)([...active.children].find(chip=>chip.dataset.removeFilter===focused)||(!clear.hidden?clear:filters.elements.q)).focus({preventScroll:true});
  }
  function photoKey(id){
   const cover=covers.get(id),mediaId=representatives.get(id);
   return cover||mediaId?JSON.stringify([cover?.album_url,cover?.object_path,cover?.journal_media_id,mediaId]):'';
  }
  function refreshImages(){
   for(const [id,button] of buttons){
    const picture=button.firstChild;
    if(picture.dataset.photoKey!==photoKey(id)){
     picture.querySelector('img')?.remove();delete picture.dataset.photoKey;
    }
    if(observer)observer.observe(button);else void button.loadPhoto();
   }
  }
  return {
   drawFilters,
   applyTheme,
   setRecords(records){representatives=C.representatives(records);refreshImages();},
   setCovers(settings){covers=settings;refreshImages();},
   drawResults({items,distribution,cityState,limit,ready}){
    $('#journal-map-toggle').textContent=map.expanded?'收起地图':distribution.groups.length?`查看地图 · ${distribution.groups.length} 座`:'查看地图';
    random.disabled=!ready||!items.length;
    continueButton.hidden=!ready||items.length<=limit;
    map.update(distribution,ready?cityState:'loading');
   },
   snapshot(){return {more:!panel.hidden,map:map.expanded};},
   restore(state){setExpanded(Boolean(state?.more));map.restore(state?.map);}
  };
 };
})();
