const test=require('node:test');
const assert=require('node:assert/strict');
const C=require('../assets/journal-curation-engine.js');
const E=require('../assets/journal-engine.js');
function record(id,theme,extra={}){
 const {country='中国',city='宣城',date='2026-11-07',rating=null,secondary=null,...state}=extra;
 return {id,published_version_id:id,status:'published',visibility:'public',place:{city_name:city,country,name:id},content:{primary_theme:theme,secondary_theme:secondary,rating,visit_date:date},...state};
}
test('rating outranks pins and theme rank, and pinned results keep theme rank before pin times',()=>{
 const records=[
  record('a-main','sea',{rating:6,pinned_at:'2026-01-02T10:00:00Z'}),
  record('b-secondary','mountain',{rating:10,secondary:'sea',pinned_at:'2026-02-02T10:00:00Z'}),
  record('c-main','sea',{rating:10,date:'2025-11-07'}),
  record('d-unrated','sea'),
  record('e-private','sea',{rating:10,visibility:'private',pinned_at:'2026-02-02T10:00:00Z'})
 ];
 const ids=items=>items.map(j=>j.id);
 assert.deepEqual(ids(C.results(records,{theme:'sea'})),['a-main','d-unrated','c-main','b-secondary']);
 assert.deepEqual(ids(C.results(records,{theme:'sea',sort:'rating'})),['c-main','b-secondary','a-main','d-unrated']);
 assert.deepEqual(ids(C.results(records,{theme:'sea',sort:'rating',browse:'pinned'})),['a-main','b-secondary']);
 assert.deepEqual(ids(C.results([...records,records[0]],{theme:'sea'})),['a-main','d-unrated','c-main','b-secondary']);
});
test('city distribution and exploration compare the city and country together',()=>{
 const cities=[{name:'同名城',country:'中国',coord:[118,31]},{name:'同名城',country:'日本',coord:[138,34]},{name:'无坐标城',country:'中国'}];
 const records=[
  record('a','sea',{city:'同名城'}),record('b','sea',{city:'同名城',country:'日本'}),record('c','sea',{city:'同名城',country:'日本'}),
  record('d','sea',{city:'无坐标城'}),record('e','sea',{city:'同名城',country:'印度尼西亚'}),record('f','sea',{city:null})
 ];
 const {groups,unlocated}=C.distribution(cities,records);
 assert.deepEqual(groups.map(g=>[g.city.name,g.city.country,g.count,g.located]),[['同名城','日本',2,true],['同名城','中国',1,true],['无坐标城','中国',1,false]]);
 assert.equal(unlocated,3);
 assert.deepEqual(E.groupCities(cities,records,'sea').groups.map(g=>g.journals.map(r=>r.id)),[['a'],['b','c'],['d']]);
 assert.deepEqual(E.filter(records,{city:'同名城',cityCountry:'日本'}).map(r=>r.id),['b','c']);
});
test('the full candidate set is available to random reading without an immediate repeat',()=>{
 const records=Array.from({length:18},(_,i)=>record(String(i),'sea'));
 assert.equal(C.randomRecord(records,null,()=>.999).id,'17');
 assert.equal(C.randomRecord(records,'17',()=>.999).id,'16');
 assert.equal(C.randomRecord([records[0]],'0').id,'0');
 assert.equal(C.randomRecord([]),null);
 assert.deepEqual(C.themeOrder.slice(0,5),['sea','mountain','snow','old-town','night']);
 assert.equal(new Set(C.themeOrder).size,18);
});
