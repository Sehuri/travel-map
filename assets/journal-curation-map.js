(function(){
 'use strict';
 const leafletBase='https://unpkg.com/leaflet@1.9.4/dist/leaflet';
 const basemap='https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_2er4_1_991de9fa689e4c42aeee39c4';
 let library;
 function loadLeaflet(){
  if(library)return library;
  library=new Promise((resolve,reject)=>{
   const script=document.createElement('script'),style=document.createElement('link');
   const timeout=setTimeout(failed,10000);
   let scriptReady=false,styleReady=false;
   function failed(){
    clearTimeout(timeout);
    script.remove();style.remove();
    library=null;reject(new Error('底图组件暂时无法读取'));
   }
   function resolveWhenReady(){
    if(!scriptReady||!styleReady)return;
    clearTimeout(timeout);resolve(window.L);
   }
   script.onerror=style.onerror=failed;
   style.rel='stylesheet';style.href=leafletBase+'.css';
   script.src=leafletBase+'.js';
   style.onload=()=>{styleReady=true;resolveWhenReady();};
   script.onload=()=>{
    if(!window.L?.map){failed();return;}
    scriptReady=true;resolveWhenReady();
   };
   document.head.append(style,script);
  });
  return library;
 }
 window.createJournalCurationMap=function({chooseCity,node,btn}){
  const $=selector=>document.querySelector(selector);
  const body=$('#journal-map-body'),toggle=$('#journal-map-toggle'),canvas=$('#journal-result-map');
  const status=$('#journal-map-status'),retry=$('#journal-map-retry'),preview=$('#journal-map-preview');
  const cityList=$('#journal-map-cities'),places=$('#journal-map-places'),missing=$('#journal-map-missing');
  const narrow=matchMedia('(max-width: 767px)');
  let map,layer,tiles,entries=[],lastSignature,previewKey,opener,loading=false,expanded=false,ready=false,cityFailed=false;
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
   if(signature!==lastSignature){
    layer.clearLayers();
    for(const group of groups){
     const [lng,lat]=group.city.coord;
     const icon=window.L.divIcon({className:'curation-map-dot',iconSize:[18,18],iconAnchor:[9,9]});
     const marker=window.L.marker([lat,lng],{icon,title:countLabel(group),alt:countLabel(group)}).addTo(layer);
     marker.getElement()?.setAttribute('aria-label',countLabel(group));
     marker.on('click',event=>showPreview(group,marker.getElement(),event.originalEvent?.type==='keypress'||event.originalEvent?.type==='keydown'));
    }
    lastSignature=signature;
   }
   if(range!==fittedRange){
    if(groups.length)map.fitBounds(groups.map(({city})=>[city.coord[1],city.coord[0]]),{padding:[26,26],maxZoom:8,animate:false});
    else map.setView([27,110],3,{animate:false});
    fittedRange=range;
   }
  }
  function watchTiles(){
   clearTimeout(tileTimer);
   tileTimer=setTimeout(()=>{tileMessage='底图加载超时，可使用下方城市列表。';notice();},10000);
  }
  async function ensureMap(){
   if(loading||!ready||body.hidden||map)return;
   loading=true;tileMessage='正在加载底图…';notice();
   try{
    const L=await loadLeaflet();
    if(body.hidden){tileMessage='';return;}
    map=L.map(canvas,{scrollWheelZoom:false,attributionControl:true});
    layer=L.layerGroup().addTo(map);
    tiles=L.tileLayer(basemap,{
     subdomains:'abcd',maxZoom:18,
     attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
    });
    let unsuccessful=false;
    tiles.on('loading',()=>{unsuccessful=false;watchTiles();});
    tiles.on('tileerror',()=>{unsuccessful=true;tileMessage='底图暂时无法完整加载，可使用下方城市列表。';notice();});
    tiles.on('load',()=>{clearTimeout(tileTimer);if(!unsuccessful)tileMessage='';notice();});
    drawMarkers();
    watchTiles();tiles.addTo(map);
   }catch{
    map?.remove();map=null;fittedRange=null;lastSignature=null;
    tileMessage='地图暂时无法加载，可使用下方城市列表。';
   }finally{loading=false;notice();}
  }
  function syncVisibility(){
   body.hidden=narrow.matches&&!expanded;
   toggle.textContent=expanded?'收起地图':entries.length?`查看地图 · ${entries.length} 座`:'查看地图';
   toggle.setAttribute('aria-expanded',String(!body.hidden));
   if(body.hidden)return;
   if(map)requestAnimationFrame(()=>{if(!body.hidden){map.invalidateSize({pan:false});drawMarkers();}});
   else if(!tileMessage)void ensureMap();
  }
  toggle.onclick=()=>{expanded=!expanded;syncVisibility();};
  retry.onclick=()=>{
   tileMessage='';
   if(map){watchTiles();tiles.redraw();notice();}
   else void ensureMap();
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
