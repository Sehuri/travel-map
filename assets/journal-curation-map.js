(function(){
 'use strict';
 window.createJournalCurationMap=function({chooseCity,node,btn}){
  const $=selector=>document.querySelector(selector);
  const body=$('#journal-map-body'),toggle=$('#journal-map-toggle'),canvas=$('#journal-result-map');
  const status=$('#journal-map-status'),retry=$('#journal-map-retry'),preview=$('#journal-map-preview');
  const cityList=$('#journal-map-cities'),places=$('#journal-map-places'),missing=$('#journal-map-missing');
  const narrow=matchMedia('(max-width: 767px)');
  let amap,map,markers=[],entries=[],lastSignature,previewKey,opener,loading=false,expanded=false,ready=false,cityFailed=false;
  let tileMessage='',tileTimer,fittedRange;
  const cityName=group=>entries.some(other=>other.key!==group.key&&other.city.name===group.city.name)
   ? `${group.city.name}（${group.city.country}）` : group.city.name;
  const countLabel=group=>`${cityName(group)} · ${group.count} 篇手记`;
  function notice(){
   const text=cityFailed?'城市坐标暂时无法读取。':!ready?'正在核对匹配城市…'
    :!entries.length?'当前条件下无匹配城市。'
    :!entries.some(group=>group.located)?'匹配城市暂无可用坐标。':'';
   status.textContent=[tileMessage,text].filter(Boolean).join(' ');
   retry.hidden=!tileMessage||loading;
  }
  function closePreview(restore=false){
   previewKey=null;preview.hidden=true;preview.replaceChildren();
   if(restore)(opener?.isConnected?opener:toggle.offsetParent?toggle:places.querySelector('summary')).focus({preventScroll:true});
  }
  function showPreview(group,source,focus=false){
   previewKey=group.key;
   if(source)opener=source;
   const select=btn(`只看${cityName(group)}`,()=>{closePreview();chooseCity(group.city);});
   const close=btn('关闭城市预览',()=>closePreview(true),'curation-preview-close');
   close.setAttribute('aria-label','关闭城市预览');
   close.replaceChildren(node('span','','ui-icon icon-close'));
   close.firstChild.setAttribute('aria-hidden','true');
   preview.replaceChildren(node('strong',countLabel(group)),select,close);
   preview.hidden=false;
   if(focus)select.focus({preventScroll:true});
  }
  function drawMarkers(){
   if(!map||body.hidden)return;
   const groups=entries.filter(group=>group.located);
   const range=JSON.stringify(groups.map(group=>[group.key,group.city.coord]));
   const signature=JSON.stringify(groups.map(group=>[group.key,group.count,group.city.coord]));
   const position=group=>window.TRAVEL_MAP_ENGINE.getAmapCoordinate(group.city);
   if(signature!==lastSignature){
    const focusedKey=document.activeElement?.dataset.mapCityKey;
    markers.forEach(({marker})=>marker.setMap(null));
    markers=groups.map(group=>{
     const label=countLabel(group);
     const button=btn('',event=>showPreview(group,button,event.detail===0),'curation-map-dot');
     button.dataset.mapCityKey=group.key;
     button.setAttribute('aria-label',label);
     const marker=new amap.Marker({position:position(group),content:button,title:label,anchor:'center'});
     marker.setMap(map);
     return {marker,button};
    });
    if(focusedKey)markers.find(({button})=>button.dataset.mapCityKey===focusedKey)?.button.focus({preventScroll:true});
    lastSignature=signature;
   }
   if(range!==fittedRange){
    if(groups.length>1)map.setFitView(markers.map(({marker})=>marker),false,[28,28,38,28],8);
    else map.setZoomAndCenter(groups.length?8:4,groups.length?position(groups[0]):[110,27]);
    fittedRange=range;
   }
  }
  function destroyMap(){
   clearTimeout(tileTimer);
   map?.destroy();
   map=null;markers=[];fittedRange=null;lastSignature=null;
   delete canvas.dataset.mapProvider;
  }
  async function ensureMap(){
   if(loading||!ready||body.hidden||map)return;
   loading=true;tileMessage='正在加载高德地图…';notice();
   try{
    amap=await window.loadDiscoverAmap();
    if(body.hidden){tileMessage='';return;}
    map=new amap.Map(canvas,{
     viewMode:'2D',mapStyle:'amap://styles/normal',center:[110,27],zoom:4,
     scrollWheel:false,resizeEnable:true,showIndoorMap:false
    });
    const current=map;
    tileTimer=setTimeout(()=>{
     if(map!==current)return;
     tileMessage='高德底图加载超时，可使用下方城市列表。';notice();
    },12000);
    map.on('complete',()=>{
     if(map!==current)return;
     clearTimeout(tileTimer);
     canvas.dataset.mapProvider='amap';
     tileMessage='';notice();
    });
    if(amap.ToolBar)map.addControl(new amap.ToolBar({position:'LT'}));
    drawMarkers();
   }catch{
    destroyMap();
    tileMessage='高德地图暂时无法加载，可使用下方城市列表。';
   }finally{loading=false;notice();}
  }
  function syncVisibility(){
   body.hidden=narrow.matches&&!expanded;
   toggle.textContent=expanded?'收起地图':entries.length?`查看地图 · ${entries.length} 座`:'查看地图';
   toggle.setAttribute('aria-expanded',String(!body.hidden));
   if(body.hidden)return;
   if(map)requestAnimationFrame(()=>{if(!body.hidden){map.resize();drawMarkers();}});
   else if(!tileMessage)void ensureMap();
  }
  toggle.onclick=()=>{expanded=!expanded;syncVisibility();};
  retry.onclick=()=>{
   tileMessage='';
   destroyMap();
   void ensureMap();
  };
  narrow.addEventListener('change',syncVisibility);
  preview.addEventListener('keydown',event=>{if(event.key==='Escape'){event.stopPropagation();closePreview(true);}});
  syncVisibility();
  return {
   update(data,state){
    ready=state==='ready'||state==='error';
    cityFailed=state==='error';
    entries=data.groups;
    const active=entries.find(group=>group.key===previewKey);
    if(active&&preview.querySelector('strong')?.textContent!==countLabel(active))showPreview(active);
    if(!active)closePreview();
    const buttons=entries.map(group=>{
     const item=node('li'),button=btn(countLabel(group),()=>showPreview(group,button,true));
     button.dataset.cityKey=group.key;item.append(button);return item;
    });
    const focusedKey=document.activeElement?.dataset.cityKey;
    cityList.replaceChildren(...buttons);
    if(focusedKey)buttons.find(item=>item.firstChild.dataset.cityKey===focusedKey)?.firstChild.focus({preventScroll:true});
    places.hidden=!entries.length;
    places.querySelector('summary').textContent=`城市列表 · ${entries.length} 座`;
    missing.textContent=ready&&!cityFailed&&data.unlocated?`另有 ${data.unlocated} 篇暂无地图定位`:'';
    notice();
    if(map)drawMarkers();
    else if(!tileMessage)void ensureMap();
   },
   get expanded(){return expanded;},
   restore(value){expanded=Boolean(value);syncVisibility();}
  };
 };
})();
