const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../destination-discovery'),E=require('../roam-engine');
const literal=fs.readFileSync('index.html','utf8').match(/const DEST=(\[[\s\S]*?\])\.map\(\(d,i\)=>/)[1];
const rows=Array.from(vm.runInNewContext(literal),(d,i)=>({id:'d'+i,name:d[0],county:d[1],lat:d[2],lon:d[3],tags:d[4]}));
const idx=D.index(rows),ids=q=>rows.filter(d=>idx.matches(d,q)).map(d=>d.id);
assert.ok(ids('South Wales waterfalls').includes('d70'));assert.ok(!ids('South Wales waterfalls').includes('d30'));
assert.ok(ids('North Wales waterfalls').includes('d30'));assert.ok(!ids('North Wales waterfalls').includes('d70'));
assert.deepEqual(ids('Dinas Rock'),['d70']);assert.deepEqual(ids('New Forest'),['d88']);assert.deepEqual(ids('Lynton and Lynmouth'),['d3']);
assert.ok(ids('beaches').includes('d0'));assert.ok(!ids('beaches').includes('d6'));assert.ok(ids('woodland walks').includes('d6'));
assert.ok(!ids('Scotland beaches').includes('d0'));assert.ok(ids('North Devon beaches').includes('d0'));assert.ok(!ids('North Devon beaches').includes('d7'));
assert.ok(ids('South Devon beaches').includes('d7'));assert.ok(!ids('South Devon beaches').includes('d0'));assert.ok(ids('Jurassic Coast').includes('d17'));assert.ok(!ids('Jurassic Coast').includes('d0'));
assert.ok(ids('beach or waterfall').includes('d6'));assert.ok(!ids('beach and waterfall').includes('d6'));
assert.equal(rows.length,require('./destination-expansion.json').total);assert.equal(ids('surprise us').length,rows.length);assert.equal(ids('best weather this weekend').length,rows.length);assert.deepEqual(ids('Marloes Sands'),['d104']);assert.deepEqual(ids('Coed y Brenin'),['d110']);assert.ok(ids('South Wales beaches').includes('d106'));assert.ok(!ids('South Wales beaches').includes('d113')===false);
const home={lat:51.08,lon:-4.06},lots=Array.from({length:1000},(_,i)=>({id:'x'+i,lat:51+i*.0002,lon:-4.1+i*.0001})),far={id:'far',lat:58,lon:-3},stop={id:'stop',lat:51.1,lon:-4.07};
const r=D.routeTargets(home,[...lots,far],[stop],E.distance,100);assert.ok(r.points.length<=94);assert.equal(r.eligible,1000);assert.ok(r.points.includes(stop));assert.ok(!r.points.includes(far));
assert.equal(new Set(r.points.map(p=>p.lat.toFixed(4)+','+p.lon.toFixed(4))).size,r.points.length);
assert.equal(D.routeTargets(home,[lots[0],{...lots[0],id:'duplicate'}],[],E.distance,100).points.length,1);
let calls=0;assert.deepEqual(D.ranked([1,2,3,4],x=>(calls++,x%2)),[1,3,2,4]);assert.equal(calls,4);
const start=performance.now(),large=Array.from({length:1000},(_,i)=>({...rows[i%rows.length],id:'large'+i,name:rows[i%rows.length].name+' '+i})),index=D.index(large);let count=0;
for(let i=0;i<100;i++)count+=large.filter(d=>index.matches(d,'South Wales waterfalls')).length;
assert.ok(count>0);console.log(JSON.stringify({tests:'destination intent, region, aliases, exact name, bounded routing, stable ranking',syntheticRows:1000,filterPasses:100,elapsedMs:Math.round(performance.now()-start),matched:count}));

 // Long-tour targets must receive bounded road checks even when the catalogue is dense near home.
 for(const cap of [100,300,1000,1500]){
  const home={lat:0,lon:0},near=Array.from({length:120},(_,i)=>({id:'near'+i,lat:(i+1)/10000,lon:0,mi:cap*.26+i*.0001})),target=Array.from({length:60},(_,i)=>({id:'target'+i,lat:1+i/10000,lon:0,mi:cap*.4+i*.0001})),far={id:'outside',lat:3,lon:0,mi:cap},stop={id:'overnight',lat:2,lon:0,mi:cap*.1},dist=(a,b)=>b.mi;
  let calls=0;const priority=x=>(calls++,Math.abs(x.mi-cap*.4));
  const normal=D.routeTargets(home,[...near,...target,far],[stop],dist,cap*.5);
  const tour=D.routeTargets(home,[...near,...target,far],[stop],dist,cap*.5,94,priority);
  assert.equal(normal.points.filter(x=>x.id.startsWith('target')).length,0);
  assert.equal(tour.points.filter(x=>x.id.startsWith('target')).length,60);
  assert.equal(tour.points.length,94);assert.ok(tour.points.includes(stop));assert.ok(!tour.points.includes(far));assert.equal(calls,180);assert.equal(tour.eligible,180);
  const invalid=D.routeTargets(home,[...near,...target],[stop],dist,cap*.5,94,()=>NaN);assert.deepEqual(invalid.points,normal.points);
 }
console.log('Four mileage bands: target-prioritised road selection, default proximity order, invalid-score fallback and request cap passed.');
