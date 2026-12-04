const test=require('node:test'),assert=require('node:assert/strict');
const engine=require('../assets/journal-engine.js');
const p={name:'测试地点',location:'独立区域',longitude:null,latitude:null};
const c={title:'',body:'',rating:null,visit_date:null,photos:[],tags:[]};
test('only a place name is required for draft; empty date and score are valid',()=>{
 assert.equal(engine.validate(p,c),'');assert.match(engine.validate({...p,name:''},c),/地点/);
 assert.match(engine.validate({...p,location:''},{...c,body:'感受'},true),/位置/);
 assert.match(engine.validate(p,{...c,body:'感受'},true),/主主题/);
 assert.equal(engine.validate(p,{...c,body:'感受',primary_theme:'sea'},true),'');assert.equal(engine.title(c,p),'测试地点');
 for(const rating of [0,11,1.5])assert.match(engine.validate(p,{...c,rating}),/评分/);
});
test('journal filters search content; unknown dates and scores sort last',()=>{
 const item=(id,date,rating,extra={})=>({id,place:{...p,id:'stable-place',country:'印度尼西亚',kind:'nature'},content:{...c,visit_date:date,rating,...extra},status:'published',visibility:'public',updated_at:'2026-11-01'});
 const all=[item('a',null,null),item('b','2026-10-02',7,{body:'云海'}),item('c','2026-10-03',8),item('d','2026-10-03',8)];
 assert.deepEqual(engine.filter(all).map(x=>x.id),['c','d','b','a']);
 assert.deepEqual(engine.filter(all,{sort:'rating'}).map(x=>x.id),['c','d','b','a']);
 assert.deepEqual(engine.filter(all,{q:'云海',kind:'nature',year:'2026'}).map(x=>x.id),['b']);assert.equal(engine.filter(all,{region:'中国'}).length,0);
 assert.equal(engine.filter(all,{status:'draft'}).length,0);
});

test('city requires an exact place association and combines with other filters',()=>{
 const item=(id,city,body,country='中国')=>({id,place:{...p,id,country,city_name:city,kind:'nature'},content:{...c,body,visit_date:'2026-01-02'},status:'published',visibility:'public',updated_at:'2026-01-02'});
 const records=[item('a','宣城','山水'),item('b','宣城','云海',''),item('c',null,'宣城云海'),item('d','宣城市','云海')];
 assert.deepEqual(engine.filter(records,{city:'宣城'}).map(x=>x.id),['a','b']);
 assert.deepEqual(engine.filter(records,{city:'宣城',q:'云海',year:'2026',kind:'nature'}).map(x=>x.id),['b']);
 assert.deepEqual(engine.filter(records,{city:'宣城',region:'中国'}).map(x=>x.id),['a']);
});

test('theme filters rank main before secondary and keep city group statistics on primary themes',()=>{
 const make=(id,city,main,secondary,extra={})=>({
  id,published_version_id:id,place:{city_name:city,country:'中国',kind:'nature'},
  content:{primary_theme:main,secondary_theme:secondary,visit_date:extra.date||'2026-01-01'},
  status:'published',visibility:'public',...extra
 });
 const entries=[
  make('early-secondary','宣城','mountain','sea',{date:'2026-06-01'}),
  make('main','宣城','sea',null),make('another-main','宣城','sea','river'),
  make('city-unlinked',null,'sea',null),make('hidden-city','隐藏城','sea',null),
  make('private','宣城','sea',null,{visibility:'private'}),make('archived','宣城','sea',null,{status:'archived'})
 ];
 const cities=[{name:'宣城',country:'中国'},{name:'测试海岛',country:'中国'},{name:'空城',country:'中国'}];
 const independent=[{city:'测试海岛',country:'中国',theme:'sea',source:'已核实内容'}];
 const {groups,unlinked}=engine.groupCities(cities,entries,'sea',independent);
 assert.deepEqual(groups.map(g=>[g.city.name,g.journals.map(j=>j.id),g.primaryThemes]),[
  ['宣城',['another-main','main','early-secondary'],['sea','mountain']],['测试海岛',[],[]]
 ]);
 assert.deepEqual(unlinked.map(j=>j.id),['city-unlinked']);
 assert.deepEqual(engine.groupCities(cities,entries).groups.map(g=>g.city.name),cities.map(c=>c.name));
 assert.match(engine.validate(p,{...c,primary_theme:'sea',secondary_theme:'sea'}),/不能相同/);
 assert.match(engine.validate(p,{...c,primary_theme:'__proto__'}),/有效/);
});
