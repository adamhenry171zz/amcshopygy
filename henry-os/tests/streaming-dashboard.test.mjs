import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../admin/app.js',import.meta.url),'utf8');
const {streamView,streamResults,streamDefaults,mountStreaming}=new Function(src.slice(0,src.indexOf('function renderTable(type)'))+
 ';return {streamView,streamResults,streamDefaults,mountStreaming}')();
const base={customer:'Alex',whatsapp:'+592 612-3456',amount:'3,500',plan:'Basic',dueDate:'2026-12-20',customerStatus:'active',revision:'2026-12-09',service:'Netflix',stage:'follow_up'};
const data={today:'2026-12-21',logs:[],subscriptions:[
 {...base,id:'1',service:'Prime Video',owingConfirmed:true},
 {...base,id:'2',status:'paid'},
 {...base,id:'3',service:'NETFLIX',lastPayment:{paidOn:'2026-12-15',nextDueDate:'2026-12-22'},dueDate:'2026-12-22'},
 {...base,id:'4',service:'Disney+',owingConfirmed:true,customerStatus:'inactive'},
 {...base,id:'5',customer:'<Sam>',service:'IPTV',dueDate:'2026-12-27',owingConfirmed:true,revision:'2026-12-18'},
 {...base,id:'6',service:'Other',dueDate:'2026-12-28',lastPayment:{nextDueDate:'2026-12-22'}},
 {...base,id:'7',customerStatus:'archived',dueDate:''}
]};
const view=f=>streamView(data,{...streamDefaults(),...f});
const ids=f=>view(f).rows.map(s=>s.id);
test('only current, verified renewals and confirmed balances count',()=>{
 assert.deepEqual(ids({payment:'Paid'}),['3']);
 assert.deepEqual(ids({payment:'Review'}),['2','6']);
 assert.deepEqual(ids({payment:'Overdue'}),['1']);
 assert.deepEqual(ids({payment:'Owing'}),['5']);
 assert.equal(view().outstanding,7000);assert.equal(view().active,5);assert.equal(view().overdue,1);
 assert.equal(view().upcoming,2);assert.equal(view().rows[0].id,'5');
 assert.equal(view({order:'due'}).rows.at(-1).id,'7');
});
test('filters combine across names, phones, plans, service, lifecycle and dates',()=>{
 assert.deepEqual(ids({service:'netflix',search:'6123456',lifecycle:'active',date:'week'}),['3']);
 assert.deepEqual(ids({search:'AlEx',service:'prime video'}),['1']);
 assert.deepEqual(ids({search:'Basic',lifecycle:'inactive'}),['4']);
 assert.deepEqual(ids({search:'IPTV'}),['5']);
 assert.deepEqual(ids({date:'missing'}),['7']);
 assert.deepEqual(ids({search:'unknown'}),[]);
});
test('row actions use exact subscription IDs, escape names and respect reminder logs',()=>{
 const html=streamResults({...data,logs:[{subscriptionId:'1',dueDate:base.dueDate,stage:base.stage}]},streamDefaults());
 assert.match(html,/&lt;Sam&gt;/);assert.doesNotMatch(html,/<Sam>/);
 assert.match(html,/id=2&amp;mode=reminder/);assert.doesNotMatch(html,/id=1&amp;mode=reminder/);
 assert.match(html,/id=1&amp;mode=payment/);assert.doesNotMatch(html,/id=4&amp;mode=payment/);
});
test('typing updates results without replacing the search field',()=>{
 const controls={},results={};
 mountStreaming({querySelector:id=>id==='#stream-controls'?controls:results},data);
 let writes=0;Object.defineProperty(controls,'innerHTML',{set:()=>writes++});
 for(const value of ['S','Sa','Sam'])controls.oninput({target:{name:'search',value}});
 assert.equal(writes,0);assert.match(results.innerHTML,/1 of 7/);
});
