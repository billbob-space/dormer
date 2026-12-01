const test=require('node:test'),a=require('node:assert');
const f=require('../build/js/format'),b=require('../build/js/details-lower'),{sanitize}=require('../build/js/api');
test('details line: year, running time, age, score, end',()=>{
  const l=f.sections({Type:'Movie',ProductionYear:2026,RunTimeTicks:636e8,OfficialRating:'FR-12',CommunityRating:6.5,UserData:{}});
  a.deepEqual(l.map(p=>p.genre||''),['','','age','note','end']);a.match(l[4].text,/\d+:\d\d$/);
  a.equal(f.sections({Type:'Series',RunTimeTicks:6e8,ProductionYear:2000}).length,1);
});
test('about: jobs kept apart, no duplicate nor empty line',()=>{
  const l=f.aboutTitle({People:[{Name:'A',Type:'Director'},{Name:'B',Type:'Writer'},{Name:'B',Type:'Writer'}],Studios:[{Name:'S'}],Tags:[]});
  a.deepEqual(l.map(x=>x.value),['A','B','S']);
});
test('cast: actors first, each one once',()=>{
  const l=b.cast({People:[{Id:'1',Type:'Director'},{Id:'2',Type:'Actor'},{Id:'1',Type:'Writer'}]});
  a.deepEqual(l.map(p=>p.Id),['2','1']);
});
test('unreadable fields dropped',()=>{
  const i=sanitize({Id:'x',Name:'n',People:[null,{Name:'A',Id:'1'},{Id:'2'}],Studios:'x',Tags:[1,'t']});
  a.equal(i.People.length,1);a.equal(i.Studios,undefined);a.deepEqual(i.Tags,['t']);
});
