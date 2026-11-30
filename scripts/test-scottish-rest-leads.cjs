const fs=require('node:fs'),assert=require('node:assert/strict'),E=require('../roam-engine.js');
const j=JSON.parse(fs.readFileSync('scottish-rest-leads.json')),rows=j.records,ids=new Set();
assert.equal(j.licence,'Open Government Licence v3.0');assert.equal(j.audit.sourceRows,3174);assert.equal(rows.length,j.audit.selected);assert.ok(rows.length>=1000);
for(const r of rows){assert.ok(!ids.has(r.id));ids.add(r.id);assert.ok(E.coord(r));assert.ok(r.lat>=54.5&&r.lat<=59.5&&r.lon>=-8.5&&r.lon<=-.5);assert.ok(/^A\d+$/.test(r.road));assert.ok(r.width>=3&&r.length>=20);assert.equal(r.cost,null);assert.equal(r.overnightStatus,'conditional_rest_lead');assert.equal(E.match(r,'free',0),false);}
const areas=[['Fort William',56.82,-5.1],['Inverness',57.48,-4.23],['Dumfries',55.07,-3.61],['Cairngorms',57.18,-3.83]];
for(const [area,lat,lon] of areas){const matches=rows.filter(x=>E.distance({lat,lon},x)<=30);assert.ok(matches.length>0,area);console.log(area+': '+matches.length+' roadside leads (not confirmed free)');}
console.log('PASS '+rows.length+' real inventory records remain excluded from free-only accommodation.');
