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

const fs=require('node:fs'),vm=require('node:vm'),O=require('../overnight-options')(E),data=require('../overnight-verified.json'),review=require('./overnight-tariff-review-1.1.56.json');
const date='2026-12-06',p={lat:54.59,lon:-5.82},settings={height:2.8,width:2.1,length:6,weight:3400,selfContained:true,stopRadius:30,mpg:30,fuel:1.5},f={start:date,end:'2026-12-07',fridayMax:100,nightly:25,accommodation:'campsite',accommodationBudget:100},row=(id,n=0,extra={})=>({...p,id,name:id,lat:p.lat+n*.01,cost:0,kind:'Overnight parking',evidence:'official',tags:{},...extra});
test('annual opening windows include exact boundary dates, span New Year and reject malformed ranges',()=>{
 const s=row('seasonal',0,{openSeason:{from:'03-15',until:'10-31'}});
 for(const [d,ok] of [['2026-03-14',false],['2026-03-15',true],['2026-10-31',true],['2026-11-01',false],['2027-01-01',false]]){A.equal(E.fits(s,settings,d),ok);A.equal(E.discover([{...s,evidence:'map',tags:{overnight:'yes'}}],p,p,d,'free',f,settings).length,ok?1:0);}
 const winter={...s,openSeason:{from:'11-15',until:'03-11'}};A.equal(E.fits(winter,settings,'2027-01-05'),true);A.equal(E.fits(winter,settings,'2027-03-12'),false);A.equal(E.fits({...s,openSeason:{from:'03-32',until:'10-31'}},settings,date),false);
});
test('season-specific operator evidence overrides mapped amenities without modifying or leaking into other seasons',()=>{
 const raw={...site,facilityStatus:{showers:'yes'}},winter=E.pricedStop(raw,date);
 A.equal(E.facilityFits(winter,{nightFacilities:{[date]:['showers']}},date),false);
 A.equal(O.facilities(winter,date).find(x=>x.key==='showers').status,'no');
 A.equal(raw.facilityStatus.showers,'yes');
 A.equal(E.facilityFits(winter,{nightFacilities:{'2026-10-01':['showers']}},'2026-10-01'),true);
 A.equal(E.pricedStop(winter,'2026-10-01').guide.min,40);
});
test('provisional tariff floor prevents impossible nightly, cumulative and total budgets without inventing confirmed cost',()=>{
 const raw={...site,id:'dundonald',tags:{tourism:'camp_site'}},x=E.pricedStop(raw,date);
 A.equal(E.minimumNightCharge(x),22);A.equal(E.nightCharge(x),null);
 A.equal(E.draftEligible(x,settings,date,'campsite',21,true),false);A.equal(E.draftEligible(x,settings,date,'campsite',22,true),true);
 A.equal(E.choose([raw],p,p,[date],{...f,nightly:21},settings,{},'price-check')[0].stop,null);
 A.equal(E.choose([raw],p,p,[date],{...f,strictBudget:true},settings,{},'price-check')[0].stop,null);
 A.equal(E.choose([raw],p,p,[date],{...f,accommodationBudget:21},settings,{},'price-check')[0].stop,null);
 A.equal(E.choose([raw],p,p,[date],f,settings,{},'price-check')[0].stop.id,'dundonald');
 const b=E.budget(0,[{date,stop:x}],settings,{budget:21});A.equal(b.over,true);A.equal(b.minimumEstimate,22);A.equal(b.subtotal,0);A.equal(b.accommodation,0);A.ok(b.unknown.some(x=>/overnight cost/.test(x)));
 A.equal(E.budget(0,[{date,stop:x}],settings,{budget:22}).over,false);
});
test('actual stay no-return period applies to selection, discovery and backups; older history remains eligible',()=>{
 const x=row('return-window',1,{noReturnHours:96}),old={...x,visited:true,visitDate:'2026-12-02'},expired={...x,visited:true,visitDate:'2026-12-01'},free={...f,accommodation:'free'};
 A.equal(E.recentStayFits(x,date,[old]),false);A.equal(E.recentStayFits(x,date,[expired]),true);
 A.equal(E.recentStayFits(x,date,[{...old,historyDeleted:true}]),true);
 A.equal(E.choose([x],p,p,[date],free,{...settings,recentStays:[old]})[0].stop,null);
 A.equal(E.choose([x],p,p,[date],free,{...settings,recentStays:[expired]})[0].stop.id,x.id);
 const map={...x,evidence:'map',tags:{overnight:'yes'}};
 A.equal(E.discover([map],p,p,date,'free',free,{...settings,recentStays:[old]}).length,0);
 const night={date,mode:'free',stop:row('primary')},request={rows:[x],origin:p,target:p,night,plan:[night],filters:free,settings};
 A.equal(O.backups({...request,recentStays:[old]}).length,0);A.equal(O.backups({...request,recentStays:[expired]}).length,1);
});
test('backup selection includes guide price floors across remaining nights',()=>{
 const night={date,mode:'campsite',stop:row('primary',0,{cost:15,kind:'Campsite'})},other={date:'2026-12-07',mode:'campsite',stop:row('other',4,{cost:15,kind:'Campsite'})};
 const raw={...site,id:'dundonald',tags:{tourism:'camp_site'},lat:54.58836,lon:-5.81705};
 // Place primary far enough from the alternative to avoid proximity deduplication.
 night.stop={...night.stop,lat:54.6,lon:-5.82};
 const req={rows:[raw],origin:p,target:p,night,plan:[night,other],settings,filters:{...f,accommodationBudget:36}};
 A.equal(O.backups(req).length,0);A.equal(O.backups({...req,filters:{...f,accommodationBudget:37}}).length,1);
});
test('ten integrated council records have traceable locations and correct non-free prices; mirrors agree',()=>{
 const integrated=review.records.filter(r=>r.status==='integrated-source-backed-price');A.equal(integrated.length,10);A.ok(data.stops.length>=224);A.equal(new Set(data.stops.map(r=>r.id)).size,data.stops.length);
 const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync('overnight-verified.js','utf8')+';globalThis.data=ROAM_STOPS',ctx);A.deepEqual(JSON.parse(JSON.stringify(ctx.data)),data);
 for(const r of integrated){const x=data.stops.find(x=>x.id===r.productionId);A.ok(x);A.equal(x.cost,r.tariff.amount);A.equal(x.evidence,'official');A.ok(E.coord(x));A.ok(x.coordinatePrecision);A.ok(x.navigationQuery);A.ok(x.locationSource.startsWith('https://'));A.equal(E.match(x,'free',100),false);}
 for(const r of review.records.filter(r=>r.country==='Scotland')){A.equal(r.tariff.standaloneNightPrice,null);A.equal(r.productionId,undefined);}
 const fylde=data.stops.find(r=>r.id==='review-fylde-st-pauls');A.equal(E.fits(fylde,settings,date),false);A.equal(E.fits(fylde,{...settings,length:5},date),true);A.equal(fylde.noReturnHours,96);
});

test('Portrush council bays charge by the hour and have no published overnight total',()=>{
 const x=data.stops.find(r=>r.id==='official-portrush-sandhill');
 A.equal(E.nightCharge(x),null);A.equal(x.tags.fee,'yes');A.equal(x.capacity,10);
 A.equal(E.draftEligible(x,settings,date,'free',0,true),false);
 A.equal(E.draftEligible(x,settings,date,'any',25,true),true);
 A.equal(E.budget(50,[{stop:x}],settings,f).unknown.includes('1 overnight cost(s)'),true);
});
