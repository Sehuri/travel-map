window.initializeJournalThemes=async function({E,S,node,link,cover,themeTags}){
 const select=document.querySelector('#theme-select');
 const clear=document.querySelector('#theme-clear');
 const retry=document.querySelector('#journal-retry');
 const status=document.querySelector('#journal-status');
 const results=document.querySelector('#theme-results');
 const page='./journal-themes.html';
 let cities=[],records=[],ready=false;
 let images;
 const storageKey=()=>`journal-themes:${location.pathname}${location.search}`;
 const selectedTheme=()=>{
  const value=new URLSearchParams(location.search).get('theme');
  return E.isTheme(value)?value:'';
 };
 for(const [id,label] of Object.entries(E.themes))select.add(new Option(label,id));

 function readLink(record,text,cls){
  const url=new URL('./journal.html',location.href);
  url.searchParams.set('id',record.id);
  url.searchParams.set('context','public');
  url.searchParams.set('return',location.pathname+location.search);
  const anchor=link(text,url,cls);
  anchor.addEventListener('click',()=>{
   try{sessionStorage.setItem(storageKey(),JSON.stringify({id:record.id,y:window.scrollY}));}catch{}
  });
  return anchor;
 }
 function cityLink(city){
  const url=new URL('./index.html',location.href);
  url.searchParams.set('city',city.name);
  if(city.country)url.searchParams.set('country',city.country);
  return url;
 }
 function observeImage(container,load){
  if(!images){
   queueMicrotask(load);
   return;
  }
  container.loadImage=load;
  images.observe(container);
 }
 function cardFor(record){
  const card=node('article','','journal-card theme-record');
  card.dataset.journalId=record.id;
  const c=record.content,title=E.title(c,record.place),id=c.cover_id||c.photos?.[0]?.id;
  const heading=node('h3');
  heading.append(readLink(record,title));
  const frame=node('div','','theme-record-image');
  frame.append(node('div',id?'':'暂无照片','journal-cover'));
  if(id){
   async function loadPhoto(){
    try{
     const row=(await S.media([id]))[0];
     const image=await cover(row);
     if(frame.isConnected)frame.replaceChildren(image);
    }catch{
     if(!frame.isConnected)return;
     const error=node('div','','journal-image-error'),button=node('button','重试照片');
     button.type='button';
     button.addEventListener('click',()=>{button.disabled=true;void loadPhoto();});
     error.append(node('span','照片暂时无法加载'),button);
     frame.replaceChildren(error);
    }
   }
   observeImage(frame,loadPhoto);
  }
  card.append(frame,heading,node('p',record.place.name),themeTags(c,page));
  return card;
 }
 function render(){
  const theme=selectedTheme();
  select.value=theme;
  clear.disabled=!theme;
  if(!ready)return;
  images?.disconnect();
  if(window.IntersectionObserver)images=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries){
    if(!isIntersecting)continue;
    images.unobserve(target);
    void target.loadImage();
   }
  },{rootMargin:'180px'});
  const {groups,unlinked}=E.groupCities(cities,records,theme,window.TRAVEL_DATA?.cityThemes||[]);
  const count=groups.reduce((sum,group)=>sum+group.journals.length,unlinked.length);
  status.textContent=`${groups.length} 座已到访城市 · ${count} 篇公开手记`;
  results.replaceChildren();
  for(const group of groups){
   const {city,journals,primaryThemes}=group;
   const section=node('section','','theme-city');
   const header=node('header','','theme-city-heading');
   const cityPhoto=city.coverUrl||window.PHOTO_MANIFEST?.[city.name]?.[0];
   if(cityPhoto){
    const album=link('',cityLink(city),'theme-city-photo');
    album.setAttribute('aria-label',`查看${city.name}城市相册`);
    const img=node('img');img.alt='';
    img.addEventListener('error',()=>album.hidden=true,{once:true});
    window.TRAVEL_PHOTOS.setImage(img,cityPhoto,{size:'thumb',loading:'lazy'});
    album.append(img);header.append(album);
   }
   const name=node('div');
   name.append(node('h2',city.name),node('p',[city.country,`${journals.length} 篇公开手记`,`${primaryThemes.length} 种主主题`].filter(Boolean).join(' · ')));
   header.append(name,link('城市足迹与相册',cityLink(city),'journal-outline'));
   section.append(header);
   if(journals.length){
    const grid=node('div','','journal-grid theme-records');grid.append(...journals.map(cardFor));section.append(grid);
   }else section.append(node('p',theme?'这座城市符合所选主题，相关手记待补充。':'这座城市的公开手记待补充。','status-muted'));
   results.append(section);
  }
  if(unlinked.length){
   const section=node('details','','theme-city theme-unlinked');
   section.append(node('summary',`尚未关联城市 · ${unlinked.length} 篇公开手记`));
   const grid=node('div','','journal-grid theme-records');grid.append(...unlinked.map(cardFor));section.append(grid);results.append(section);
  }
  if(!groups.length&&!unlinked.length){
   const empty=node('section','','journal-empty');
   empty.append(node('h2','暂时没有匹配结果'),node('p',theme?'试试选择其他主题，或清除筛选浏览已到访城市。':'已到访城市和公开手记待补充。'));
   if(theme)empty.append(link('查看全部主题',page,'journal-outline'));
   results.append(empty);
  }
 }
 function changeTheme(theme){
  const url=new URL(page,location.href);
  if(theme)url.searchParams.set('theme',theme);
  if(url.href!==location.href)history.pushState(null,'',url);
  render();
 }
 select.addEventListener('change',()=>changeTheme(select.value));
 clear.addEventListener('click',()=>{changeTheme('');select.focus();});
 window.addEventListener('popstate',render);
 function restoreScroll(){
  try{
   const key=storageKey(),saved=JSON.parse(sessionStorage.getItem(key));
   if(!saved)return;
   sessionStorage.removeItem(key);
   const card=[...results.querySelectorAll('[data-journal-id]')].find(item=>item.dataset.journalId===saved.id);
   if(card?.closest('details'))card.closest('details').open=true;
   window.scrollTo({top:saved.y,behavior:'instant'});
   card?.querySelector('h3 a')?.focus({preventScroll:true});
  }catch{}
 }
 async function load(){
  retry.hidden=true;select.disabled=true;
  status.textContent='正在读取已到访城市和公开手记…';
  try{
   await S.init({publicOnly:true});
   [cities,records]=await Promise.all([S.visitedCities(),S.records()]);
   ready=true;select.disabled=false;
   render();restoreScroll();
  }catch{
   status.textContent='暂时无法读取主题探索，请检查网络后重试。';
   retry.hidden=false;
  }
 }
 retry.addEventListener('click',()=>void load());
 await load();
};
