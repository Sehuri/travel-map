(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.JOURNAL_ENGINE=api;})(typeof window==='undefined'?globalThis:window,()=>{
 'use strict';
 const kinds={nature:'自然风景',culture:'人文建筑',walk:'城市漫步',other:'其他'};
 const themes=Object.freeze({
  sea:'听海', island:'离岛', mountain:'山野', snow:'雪境', volcano:'火山', lake:'湖畔', river:'川流',
  desert:'大漠', forest:'林间', countryside:'田园', 'old-town':'旧城', heritage:'古迹', streets:'街巷',
  night:'夜色', skyline:'天际', amusement:'乐园', exhibitions:'博览', greenery:'绿境'
 });
 const cityIdentity=(name,country)=>JSON.stringify([name,country]);
 const isTheme=id=>typeof id==='string'&&Object.hasOwn(themes,id);
 const themeRank=(record,id)=>record.content.primary_theme===id?0:record.content.secondary_theme===id?1:2;
 function validateThemes(content,publish=false){
  const {primary_theme:main,secondary_theme:extra}=content;
  if((publish||extra!=null)&&main==null)return '请先选择一个主主题';
  if((main!=null&&!isTheme(main))||(extra!=null&&!isTheme(extra)))return '请选择有效的手记主题';
  if(main!=null&&main===extra)return '主主题和副主题不能相同';
  return '';
 }
 function groupCities(cities,records,theme='',cityThemes=[]){
  const publicRecords=records.filter(record=>record.status==='published'&&record.visibility==='public'&&record.published_version_id);
  const byCity=new Map(cities.map(city=>[cityIdentity(city.name,city.country),[]]));
  const unlinked=[];
  for(const record of filter(publicRecords,{theme})){
   const matches=byCity.get(cityIdentity(record.place.city_name,record.place.country));
   if(matches)matches.push(record);
   else if(!record.place.city_name)unlinked.push(record);
  }
  const byIdentity=new Map(cityThemes.filter(item=>isTheme(item.theme)&&item.source)
   .map(item=>[JSON.stringify([item.city,item.country,item.theme]),true]));
  const groups=cities.map(city=>{
   const journals=byCity.get(cityIdentity(city.name,city.country));
   return {city,journals,cityMatch:byIdentity.has(JSON.stringify([city.name,city.country,theme])),
    primaryThemes:[...new Set(journals.map(j=>j.content.primary_theme).filter(isTheme))]};
  }).filter(group=>!theme||group.cityMatch||group.journals.length);
  return {groups,unlinked};
 }
 const statuses={draft:'草稿',published:'已发布',archived:'归档'};
 function title(c,p){return c.title?.trim()||[p.name,c.visit_date].filter(Boolean).join(' · ');}
 function validate(p,c,publish=false){
  if(!p.name?.trim())return '请填写地点名称';
  if(c.rating!==null&&(!Number.isInteger(c.rating)||c.rating<1||c.rating>10))return '评分须为 1–10 整数或暂不评分';
  if(c.visit_date&&!/^\d{4}-\d{2}-\d{2}$/.test(c.visit_date))return '到访日期格式不正确';
  if((p.longitude===null)!==(p.latitude===null)||p.longitude!==null&&(!Number.isFinite(p.longitude)||Math.abs(p.longitude)>180||!Number.isFinite(p.latitude)||Math.abs(p.latitude)>90))return '坐标需要完整填写经纬度，或全部留空';
  if(publish&&!p.location?.trim())return '发布前请填写可读的位置文字';
  if(publish&&!c.body?.trim()&&!c.photos?.length)return '请写下感受或添加一张已上传完成的照片';
  return validateThemes(c,publish);
 }
 function filter(items,f={}){
  const q=(f.q||'').trim().toLocaleLowerCase();
  const date=(a,b)=>(b.content.visit_date||'').localeCompare(a.content.visit_date||'');
  const theme=(a,b)=>f.theme?themeRank(a,f.theme)-themeRank(b,f.theme):0;
  const stable=(a,b)=>a.id.localeCompare(b.id);
  return items.filter(j=>(!q||[j.place.name,j.place.country,j.place.location,j.content.title,j.content.body].join(' ').toLocaleLowerCase().includes(q))&&(!f.region||j.place.country===f.region)&&(!f.city||j.place.city_name===f.city&&(!f.cityCountry||j.place.country===f.cityCountry))&&(!f.year||(j.content.visit_date||'').slice(0,4)===f.year)&&(!f.kind||j.place.kind===f.kind)&&(!f.theme||themeRank(j,f.theme)<2)&&(!f.status||j.status===f.status)&&(!f.visibility||j.visibility===f.visibility))
   .sort((a,b)=>{
    if(f.sort==='rating')return (b.content.rating??-1)-(a.content.rating??-1)||theme(a,b)||date(a,b)||stable(a,b);
    return theme(a,b)||(f.sort==='updated'?(b.updated_at||'').localeCompare(a.updated_at||''):date(a,b))||stable(a,b);
   });
 }
 return {kinds,statuses,themes,cityIdentity,isTheme,themeRank,groupCities,title,validate,filter};
});
