const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const audit=require('./destination-expansion.json'),A=require('../destination-access'),areas=require('../destination-land'),activities=require('../activity-data'),D=require('../destination-discovery'),photos=require('../photo-renderer');
const literal=fs.readFileSync('index.html','utf8').match(/const DEST=(\[[\s\S]*?\])\.map\(\(d,i\)=>/)[1],rows=vm.runInNewContext(literal),meta=new Map(activities.records.map(r=>[r.id,r]));
const destinations=Array.from(rows,(d,i)=>({id:'d'+i,name:d[0],county:d[1],lat:d[2],lon:d[3],tags:d[4],country:meta.get('d'+i).country,landArea:meta.get('d'+i).landArea}));
test('append-only expansion preserves all existing IDs and spans every UK country',()=>{
 const baseline=require('./photo-destination-identities.json');baseline.forEach((r,i)=>{for(const [k,v] of Object.entries(r))assert.equal(k==='place'?destinations[i].name:destinations[i][k],v);});
 assert.equal(destinations.length,2305);assert.equal(audit.added,2191);assert.deepEqual(Object.keys(audit.countries).sort(),['England','Northern Ireland','Scotland','Wales']);
 const identities=destinations.map(d=>d.name.toLowerCase()+'|'+d.county.toLowerCase());assert.equal(new Set(identities).size,identities.length);
});
test('every imported name, coordinate and source is traceable to the checked-in OSM snapshot',()=>{
 const source=new Map();for(const file of fs.readdirSync('uk-catalogue/tiles'))for(const r of JSON.parse(fs.readFileSync('uk-catalogue/tiles/'+file)))source.set(r.id,r);
 for(const r of audit.records){const raw=source.get(r.osm),d=destinations[+r.id.slice(1)],details=meta.get(r.id);assert.ok(raw);assert.equal(d.name,raw.name.trim());assert.equal(d.lat,raw.lat);assert.equal(d.lon,raw.lon);assert.equal(details.guide,'https://www.openstreetmap.org/'+raw.type+'/'+raw.osmId);assert.ok(raw.categories.includes(r.kind));assert.equal(details.distanceKm,null);assert.equal(details.durationMinutes,null);assert.equal(details.mapReported,true);assert.ok(r.landArea);assert.ok(areas.some(a=>a.id===r.landArea));}
});
test('country matching and exact destination searches use all records',()=>{
 const index=D.index(destinations);for(const country of Object.keys(audit.countries)){const matches=destinations.filter(d=>index.matches(d,country));assert.ok(matches.length>=audit.countries[country]);assert.ok(matches.every(d=>d.country===country));}
 for(const r of audit.records.filter((r,i)=>i%47===0))assert.ok(index.compile(r.name)(destinations[+r.id.slice(1)]));
});
test('ferries are not converted to road distances; bridged islands remain reachable',()=>{
 const devon={lat:51.08,lon:-4.06},belfast={lat:54.6,lon:-5.93},wight={lat:50.68,lon:-1.3};
 assert.equal(A.sameRoadArea(devon,belfast,areas),false);assert.equal(A.sameRoadArea(devon,wight,areas),false);assert.equal(A.sameRoadArea(devon,{lat:57.3,lon:-6.2},areas),true);assert.equal(A.sameRoadArea(devon,{lat:53.25,lon:-4.3},areas),true);
 assert.equal(A.sameRoadArea(belfast,{lat:55.15,lon:-6.66},areas),true);assert.equal(A.sameRoadArea({lat:0,lon:0},devon,areas),false);
 for(const r of audit.records.filter(r=>r.country==='Northern Ireland'))assert.equal(A.sameRoadArea(devon,r,areas),false);
});
test('new photos stay honestly labelled; rendering is bounded',()=>{
 const record=destinations[114],h=photos.markup(record,{});assert.match(h,/Illustration|Representative/);const html=fs.readFileSync('index.html','utf8');assert.ok(html.includes('rows.slice(0,catalogueLimit)'));assert.ok(html.includes('catalogueLimit=24'));assert.ok(html.includes('Ferry required from your current departure area'));
});
