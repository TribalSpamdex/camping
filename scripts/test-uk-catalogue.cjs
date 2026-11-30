const assert=require('node:assert/strict');
const {classifyFeature,makeManifest}=require('./build-uk-catalogue.cjs');
const cases=[[{"properties":{"@id":1,"@type":"node","amenity":"parking","fee":"no"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.categories.includes('parking')&&r.overnightCost===null&&r.overnightStatus==='unknown'],
[{"properties":{"@id":2,"@type":"node","amenity":"parking","fee":"no","overnight":"yes"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.overnightCost===0&&r.overnightStatus==='map_reported'],
[{"properties":{"@id":3,"@type":"node","tourism":"camp_site","fee":"no"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.overnightCost===null&&r.categories.includes('campsite')],
[{"properties":{"@id":4,"@type":"node","amenity":"parking","fee":"no","overnight":"yes","motorhome":"no"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.overnightCost===null&&r.overnightStatus==='restricted'],
[{"properties":{"@id":5,"@type":"node","amenity":"pub","overnight":"yes","fee":"no"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.overnightCost===null&&r.overnightStatus==='conditional'],
[{"properties":{"@id":6,"@type":"node","amenity":"parking","overnight":"yes","fee":"no","fee:conditional":"yes @ (Sa-Su)"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.overnightCost===null&&r.overnightStatus==='conditional'],
[{"properties":{"@id":7,"@type":"node","amenity":"toilets"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.categories.includes('toilets')&&r.overnightCost===null],
[{"properties":{"@id":8,"@type":"node","waterway":"waterfall"},"geometry":{"type":"LineString","coordinates":[[-4.2,51.1],[-4,51.3]]}},r=>r.lat===51.2&&r.lon===-4.1],
[{"properties":{"@id":9,"@type":"node","amenity":"parking","fee":"no","overnight":"yes","charge":"£5"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.overnightCost===null],
[{"properties":{"@id":10,"@type":"node","amenity":"parking"},"geometry":{"type":"Point","coordinates":[0,0]}},r=>r===null],
[{"properties":{"@id":11,"@type":"node","tourism":"hotel"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r===null],
[{"properties":{"@id":12,"@type":"node","amenity":"parking","motorhome_stopover":"yes","fee":"no","access:conditional":"no @ (22:00-06:00)"},"geometry":{"type":"Point","coordinates":[-4,51]}},r=>r.overnightCost===null&&r.overnightStatus==='conditional']];
for(const [f,check] of cases)assert.ok(check(classifyFeature(f)),'fixture '+f.properties['@id']);
const valid=cases.map(([f])=>classifyFeature(f)).filter(Boolean),m=makeManifest(valid,'fixture','fixture');
assert.equal(m.manifest.total,10);assert.equal(m.manifest.mapReportedZeroPrice,1);assert.equal(m.manifest.tiles.reduce((s,x)=>s+x.count,0),10);
console.log('15 catalogue fixture assertions passed');
