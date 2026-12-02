const A=require('node:assert/strict'),E=require('../roam-engine'),today='2026-12-02';
const loc={name:'Synthetic place A',lat:51.25,lon:-3.25,precision:'Approximate • postcode centre',postcode:'TEST'};
const rows=Array.from({length:29},(_,i)=>({...loc,name:'Synthetic place '+i,lat:51.25+(i>1?i*.01:0),visitDate:'',cost:i===3?0:null}));
const r=E.mergePrivateHistory(rows,[],today);A.equal(r.added,29);A.equal(r.invalid,0);A.equal(E.historyPins(r.stops).length,29);
A.ok(r.stops.every(x=>x.historyOnly&&x.cost===null&&x.permission==='Unverified'));A.equal(E.historyPins(r.stops).filter(x=>x.lastPaid===0).length,1);A.ok(E.historyPins(r.stops).every(x=>x.date===''));
const again=E.mergePrivateHistory(rows,r.stops,today);A.equal(again.duplicates,29);A.deepEqual(again.stops,r.stops);A.equal(E.mergePrivateHistory(rows.slice(0,23),again.stops,today).duplicates,23);
const blocked={...loc,permission:'Not permitted',roamId:'restricted',notes:'Keep old restriction',cost:12};
const added=E.mergePrivateHistory([{...loc,cost:0}], [blocked],today);A.equal(added.merged,1);A.equal(added.stops[0].permission,'Not permitted');A.equal(added.stops[0].cost,12);A.equal(E.historyPins(added.stops).length,1);
const bad=E.mergePrivateHistory([{name:'Dropped pin',lat:null,lon:null},{...loc,visitDate:'2026-12-03'}],r.stops,today);A.equal(bad.invalid,2);A.deepEqual(bad.stops,r.stops);
const l=E.recordStay(rows[0],r.stops,{date:'2026-11-01',paid:'0',note:'Repeat'},today);A.equal(l.stops.length,29);A.equal(E.stayEvents(l.record).length,2);
const l2=E.recordStay(rows[0],l.stops,{date:'2026-11-01',paid:'0',note:'Repeat'},today);A.equal(E.stayEvents(l2.record).length,2);A.equal(E.historyPins(l2.stops).length,29);
const idx=l2.stops.indexOf(l2.record),removed=E.removeHistoryEvent(l2.stops,idx,0);A.equal(E.historyPins(removed).length,29);const last=E.removeHistoryEvent(removed,idx,0);A.equal(E.historyPins(last).length,28);A.equal(last.length,29);
A.equal(E.historyPins([{...loc,permission:'Permission confirmed at time of visit',checked:today,cost:0}]).length,0);
A.deepEqual(E.historyPins(JSON.parse(JSON.stringify(r.stops))),E.historyPins(r.stops));
console.log('PASS synthetic 29 rows, overlapping centroid identities, old overlap, unknown date/price, prohibited historical stay, repeat events, removal, serialization');

const repeat=E.recordStay(rows[0],l.stops,{date:'2026-11-01',paid:'3',note:'second',repeat:true,eventId:'stay:test-repeat'},today);A.equal(E.stayEvents(repeat.record).length,3);const retry=E.recordStay(rows[0],repeat.stops,{date:'2026-11-01',paid:'3',note:'second',repeat:true,eventId:'stay:test-repeat'},today);A.equal(E.stayEvents(retry.record).length,3);
