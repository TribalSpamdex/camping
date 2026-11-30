const assert=require('node:assert/strict'),fs=require('node:fs'),E=require('../roam-engine.js'),F=require('../flexible-parkups.js')(E);
const r={id:'test',name:'Example',lat:51,lon:-4,status:'layby_map_no_parking_fee',parkingFeeReported:0,cost:null,strictFree:false,tags:{}},home={lat:51.01,lon:-4},d={lat:51.02,lon:-4},s={stopRadius:30,height:2.8,width:1.9,length:5,weight:3000},f={start:'2026-12-04',fridayMax:120,maxDistance:200};
assert.equal(F.validate({schema:1,records:[r]}).length,1);
assert.throws(()=>F.validate({schema:1,records:[r,r]}));assert.throws(()=>F.validate({schema:1,records:[{...r,cost:0}]}));
assert.equal(E.match(r,'free',0),false);assert.equal(E.draftEligible(r,s,f.start,'free',0),false);
assert.equal(F.nearby([r],home,d,s,f,true).length,1);
assert.equal(F.nearby([r],home,d,s,{...f,fridayMax:.01},true).length,0);
assert.equal(F.nearby([r],home,d,s,f,true,[r]).length,0);
assert.equal(F.nearby([{...r,tags:{maxheight:'2'}}],home,d,s,f,true).length,0);
assert.equal(F.nearby([{...r,width:2}],home,d,s,f,true).length,0);
assert.equal(F.nearby([r,{...r,id:'near'}],home,d,s,f,true).length,1);
assert.equal(F.label(r),'Mapped free parking · overnight use unconfirmed');
const rows=F.validate(JSON.parse(fs.readFileSync('flexible-parkups.json')));
const centres=[['North Devon',51.08,-4.06],['Jurassic Coast',50.73,-2.76],['Cornwall',50.55,-4.91],['Pembrokeshire',51.8,-4.95],['North Wales',53.12,-4.12],['Lake District',54.6,-3.14],['Scotland',56.82,-5.1]];
for(const [name,lat,lon] of centres){const d={lat,lon};const a=F.nearby(rows,d,d,s,f,true),b=F.nearby(rows,d,d,s,f,false,a.slice(0,1));assert.ok(a.length>=2,name);assert.ok(b.length>=1,name);assert.ok(!b.some(x=>E.distance(x,a[0])<.1));console.log(name+': '+a.length+' first-night possibilities, '+b.length+' distinct second-night possibilities');}
console.log('PASS flexible discovery unit tests and seven real regional checks; '+rows.length+' potential locations, not verified free accommodation');
