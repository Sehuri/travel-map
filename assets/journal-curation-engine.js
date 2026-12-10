(function(root,factory){
 const common=typeof module==='object'&&module.exports;
 const api=factory(common?require('./journal-engine.js'):root.JOURNAL_ENGINE,common?require('./journal-pinning-engine.js'):root.JOURNAL_PINNING_ENGINE);
 if(common)module.exports=api;else root.JOURNAL_CURATION_ENGINE=api;
})(typeof window==='undefined'?globalThis:window,(E,P)=>{
 'use strict';
 const batchSize=12;
 const featured=['sea','mountain','snow','old-town','night'];
 const themeOrder=[...featured,...Object.keys(E.themes).filter(id=>!featured.includes(id))];
 const coverId=record=>record.content.cover_id||record.content.photos?.[0]?.id;
 function results(records,filters){
  const unique=[...new Map(records.filter(P.eligible).map(record=>[record.id,record])).values()];
  const rank=record=>filters.theme?E.themeRank(record,filters.theme):0;
  // Keep a stable date and ID order before applying the presentation priorities.
  const items=E.filter(unique,filters);
  if(filters.browse==='pinned')return P.gridOrder(items.filter(P.pinned)).sort((a,b)=>rank(a)-rank(b));
  if(filters.sort==='rating')return items;
  return P.gridOrder(items).sort((a,b)=>rank(a)-rank(b));
 }
 function representatives(records){
  const choices=new Map();
  const publicRecords=E.filter(records.filter(P.eligible));
  for(const id of themeOrder){
   const record=publicRecords.filter(record=>coverId(record)&&E.themeRank(record,id)<2)
    .sort((a,b)=>E.themeRank(a,id)-E.themeRank(b,id))[0];
   if(record)choices.set(id,coverId(record));
  }
  return choices;
 }
 function countCities(cities,records){
  const visited=new Set(cities.map(city=>E.cityIdentity(city.name,city.country)));
  const matches=records.map(record=>E.cityIdentity(record.place.city_name,record.place.country));
  return new Set(matches.filter(key=>visited.has(key))).size;
 }
 function randomRecord(items,previous,random=Math.random){
  const candidates=items.length>1?items.filter(item=>item.id!==previous):items;
  return candidates[Math.floor(random()*candidates.length)]||null;
 }
 return {batchSize,themeOrder,coverId,results,representatives,countCities,randomRecord};
});
