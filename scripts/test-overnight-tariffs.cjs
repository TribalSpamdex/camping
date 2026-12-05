const {test}=require('node:test'),A=require('node:assert/strict'),E=require('../roam-engine');
const site={name:'Dundonald Touring Caravan Park',lat:54.58836,lon:-5.81705,kind:'Campsite',cost:null,evidence:'map'};
test('Dundonald prices only apply within the conservative overlap of published seasonal dates',()=>{
 for(const [date,expected] of [['2026-03-11',null],['2026-03-12',40],['2026-11-01',40],['2026-11-02',null],['2026-11-14',null],['2026-11-15',22],['2026-12-05',22],['2027-03-11',22],['2027-03-12',null],['2027-06-01',null]]){
  const x=E.pricedStop(site,date);A.equal(x.guide.min,expected,date);A.equal(x.cost,null,date);A.equal(E.evidence(x),false,date);A.equal(E.match(x,'free',0),false,date);A.equal(E.match(x,'campsite',100),false,date);
 }
});
test('Dundonald identity, source and winter facilities are accurately scoped',()=>{
 A.equal(E.publishedGuide({...site,lat:51},'2026-12-05'),null);
 A.equal(E.publishedGuide({...site,name:'Other Touring Caravan Park'},'2026-12-05'),null);
 const g=E.publishedGuide(site,'2026-12-05');A.equal(g.checked,'2026-12-05');A.equal(g.max,22);A.match(g.basis,/no shower block/);
 A.equal(E.facilityFits(E.pricedStop(site,'2026-12-05'),{nightFacilities:{'2026-12-05':['showers']}},'2026-12-05'),false);
});
test('Existing priced campsite guide still works',()=>{
 const x=E.publishedGuide({name:'Long Hazel Park',kind:'Campsite',lat:51,lon:-2.6},'2027-07-01');A.equal(x.min,32);A.equal(x.max,40);A.equal(x.checked,'2026-11-30');
});
