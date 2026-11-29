"""Curated facts, not copied descriptions. Coordinates are approximate entrance
coordinates and must be checked on the ground. OSM-derived locations: ODbL.
Source webpages provide permission/tariff facts; no source photos are reused.
"""
import json
from pathlib import Path
CHECK='2026-11-29';out=[]
def add(id,name,lat,lon,cost,source,url,permission,**kw):
 out.append(dict(id='verified-'+id,name=name,lat=lat,lon=lon,cost=cost,kind='Overnight parking',evidence='official',source=source,website=url,permission=permission,checked=CHECK,refreshDays=90,availability='First come, first served; space not guaranteed',priceBasis='vehicle / overnight period',currency='GBP',facilities=[],tags={},sourceLicence='Independently recorded factual summary; source content not reproduced')|kw)
u='https://www.torridge.gov.uk/article/20348/Overnight-parking-for-motorhomes-and-campervans'
for id,n,lat,lon,c in [('riverbank','Riverbank long stay, Bideford',51.020831,-4.203956,12),('westward','Main long stay, Westward Ho!',51.040608,-4.237746,12),('torrington','Sydney House, Great Torrington',50.95133,-4.144379,12),('holsworthy','The Manor, Holsworthy',50.8079,-4.3546,12),('appledore','Churchfields, Appledore',51.0566,-4.1942,15)]:
 add(id,n,lat,lon,c,'Torridge District Council',u,'18:00–08:00 only; maximum 2 nights. Pay for every occupied bay. No outdoor cooking, BBQ, awnings or outside furniture.',perBay=True,maxNights=2,arrival='18:00',leave='08:00')
u='https://www.northdevon.gov.uk/parking/motorhomes-guidance'
for id,n,lat,lon in [('hillsborough','Hillsborough, Ilfracombe',51.2098,-4.1045),('lynton','Bottom Meadow, Lynton',51.2294,-3.8368),('northwalk','North Walk, Barnstaple',51.0844,-4.0615)]:
 add(id,n,lat,lon,16,'North Devon Council',u,'Built-in toilet required. Maximum 2 consecutive nights; no return for 48h. Maximum length 8m; keep 6m separation. Check site weight limit and signs.',selfContained=True,maxNights=2,tags={'maxlength':'8'},maxWeight=3500 if id=='northwalk' else None)
u='https://www.gwynedd.llyw.cymru/en-gb/parking-roads-and-travel/parking-and-permits/motorhomes-arosfan'
for id,n,lat,lon in [('criccieth','Y Maes Arosfan, Criccieth',52.9185,-4.2356),('llanberis','Y Glyn Arosfan, Llanberis',53.125,-4.1208),('pwllheli','Cei’r Gogledd Arosfan, Pwllheli',52.8883,-4.4139),('caernarfon','Doc Fictoria Arosfan, Caernarfon',53.1443,-4.2726)]:
 add(id,n,lat,lon,16.5,'Cyngor Gwynedd',u,'Designated Arosfan bays only; onboard toilet and water required. 16:00–10:00. Maximum 2 nights; no return for 7 days. No outside cooking or furniture. App payment fee extra.',selfContained=True,maxNights=2,arrival='16:00',leave='10:00',paymentFeeUnknown=True)
u='https://www.southhams.gov.uk/sites/default/files/2025-03/Sealed%20Off%20Street%20Parking%20Variation%20Order%20%28No.%203%29%202025.pdf'
for id,n,lat,lon in [('totnes','Longmarsh, Totnes',50.4268,-3.6797),('dartmouth','Dartmouth Park & Ride',50.3524,-3.6024),('kingsbridge','Cattlemarket, Kingsbridge',50.2822,-3.7765)]:
 add(id,n,lat,lon,15,'South Hams District Council',u,'Self-contained motorhome; 18:00–09:00. Maximum 2 nights, no return for 48h. Up to 8m length, keep 6m spacing. Daytime parking charged separately.',selfContained=True,maxNights=2,tags={'maxlength':'8'},arrival='18:00',leave='09:00')
add('haugh','The Haugh designated bays, Hawick',55.42283,-2.79298,0,'Scottish Borders Council','https://www.scotborders.gov.uk/parking/motorhome-parking','Occupied motorhomes permitted only in designated bays; maximum 48h. Closed first two weeks of June and for some events.',closedJune=True,maxNights=2)
# Powys: tariff is confirmed, but the accessible permission document is a draft.
# Keep these as leads until the current adopted policy and site restrictions are checked.
for id,n,lat,lon in [('brecon','Promenade, Brecon',51.950945,-3.403525),('rhayader','Dark Lane, Rhayader',52.3005,-3.5105),('crickhowell','Beaufort Street, Crickhowell',51.8587,-3.1372),('hay','Oxford Road, Hay-on-Wye',52.0722,-3.127),('builth','The Groe, Builth Wells',52.1511,-3.4035),('knighton','Bowling Green Lane, Knighton',52.344,-3.045),('llanidloes','Mount Street, Llanidloes',52.4474,-3.5393),('newtown','Back Lane, Newtown',52.5163,-3.3167),('machynlleth','Maengwyn Street, Machynlleth',52.5902,-3.8508)]:
 add('powys-'+id,n,lat,lon,0,'Powys County Council','https://en.powys.gov.uk/article/4696/Car-Park-Charges?ccp=true','Overnight tariff £0; daytime charges apply. Published policy supports one night in seven where permitted, but current site sleeping permission needs confirmation.',conditional=True,requiresConfirmation=True,permissionStatus='Conditional lead; current sleeping permission not verified',maxNights=1)
Path('overnight-verified.json').write_text(json.dumps(dict(schema=1,updated=CHECK,stops=out),ensure_ascii=False,indent=2)+'\n')
print(len(out),'curated records;',sum(not x.get('conditional') for x in out),'permission-backed;',sum(x['cost']==0 and not x.get('conditional') for x in out),'unconditional free')
