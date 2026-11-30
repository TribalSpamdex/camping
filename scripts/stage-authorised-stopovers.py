"""Import an explicitly authorised stopover feed into a review-only staging file.
No network scraping, no trust escalation, no live writes. Licence approval is a
separate human decision. Prices and permission must be independent fields.
"""
import json, math, datetime as dt, sys
from pathlib import Path

def date(value):
    return dt.date.fromisoformat(value)

def ingest(feed, today=None):
    today=today or dt.date.today()
    manifest=feed['manifest']
    if manifest.get('redistributionApproved') is not True or not all(isinstance(manifest.get(k),str) and manifest[k].strip() for k in ('provider','licence','licenceEvidence','attribution','sourceURL')):
        raise ValueError('Explicit public reuse permission and provenance required')
    if not manifest['sourceURL'].startswith('https://') or not manifest['licenceEvidence'].startswith('https://'):
        raise ValueError('Evidence links must use HTTPS')
    rows=feed['records']
    if not isinstance(rows,list) or len(rows)>100000: raise ValueError('Invalid feed size')
    accepted=[]; rejected={}; seen=set(); places=set()
    def reject(reason): rejected[reason]=rejected.get(reason,0)+1
    for r in rows:
        if not isinstance(r,dict): reject('invalid'); continue
        ident=r.get('id'); name=r.get('name'); lat=r.get('lat'); lon=r.get('lon'); cost=r.get('overnightCost')
        if not isinstance(ident,str) or not ident.strip() or len(ident)>150 or not isinstance(name,str) or not name.strip() or len(name)>200:
            reject('invalid'); continue
        if ident in seen: reject('duplicateId'); continue
        seen.add(ident)
        if any(type(x) not in (int,float) or not math.isfinite(x) for x in (lat,lon)) or not (49<=lat<=61 and -9<=lon<=3):
            reject('coordinates'); continue
        if r.get('overnightPermission') not in ('explicit_allowed','reported_allowed') or r.get('overnightPriceBasis')!='per_vehicle_per_night' or r.get('currency')!='GBP':
            reject('permissionOrPriceBasis'); continue
        if type(cost) not in (int,float) or not math.isfinite(cost) or cost!=0 or r.get('requiredPurchase') is not False or r.get('membershipRequired') is not False:
            reject('notUnconditionalZero'); continue
        if r.get('kind') not in ('designated_stopover','roadside_rest','public_parking','private_host') or r.get('restricted') is not False or r.get('conditionsKnown') is not True:
            reject('restrictionsOrType'); continue
        if r.get('kind')=='private_host' and r.get('hostConsent') is not True:
            reject('hostConsent'); continue
        try:
            checked=date(r['checked']); age=(today-checked).days
            if not 0<=age<=180: raise ValueError()
        except (KeyError,ValueError,TypeError): reject('staleOrUnknown'); continue
        link=r.get('evidenceURL'); conditions=r.get('conditions')
        if not isinstance(link,str) or not link.startswith('https://') or not isinstance(conditions,str) or not conditions.strip() or len(conditions)>1500:
            reject('missingEvidence'); continue
        key=(round(lat,4),round(lon,4))
        if key in places: reject('possibleDuplicateLocation'); continue
        places.add(key)
        accepted.append(dict(id='provider:'+manifest['provider']+':'+ident,name=name.strip(),lat=lat,lon=lon,reportedOvernight=True,reportedCost=0,overnightPermission=r['overnightPermission'],kind=r['kind'],checked=checked.isoformat(),website=link,conditions=conditions,source=manifest['provider'],evidence='community',reviewRequired=True,strictFree=False))
    assert len(rows)==len(accepted)+sum(rejected.values())
    return {'schema':1,'manifest':manifest,'received':len(rows),'acceptedForReview':len(accepted),'rejected':rejected,'records':accepted,'warning':'Review staging only; cross-source conflicts and vehicle-specific rules must be checked before any public release.'}

def tests():
    day=dt.date(2026,11,30)
    manifest=dict(provider='Test',licence='CC0',licenceEvidence='https://example.org/licence',attribution='Test',sourceURL='https://example.org',redistributionApproved=True)
    base=dict(name='Test',lat=51,lon=-4,overnightCost=0,overnightPermission='reported_allowed',overnightPriceBasis='per_vehicle_per_night',currency='GBP',requiredPurchase=False,membershipRequired=False,kind='public_parking',restricted=False,conditionsKnown=True,checked=day.isoformat(),evidenceURL='https://example.org/site',conditions='Test only')
    valid=[dict(base,id=str(i),lat=50+i*.0002) for i in range(5000)]
    variants=[dict(base,id='x'+str(i),**{}) | v for i,v in enumerate([{'overnightCost':None},{'overnightCost':False},{'overnightCost':5},{'membershipRequired':True},{'requiredPurchase':True},{'restricted':True},{'conditionsKnown':False},{'overnightPermission':'unknown'},{'kind':'campsite'},{'kind':'private_host'},{'checked':'2020-01-01'},{'evidenceURL':'javascript:alert(1)'},{'lat':float('nan')},{'currency':'USD'}])]
    output=ingest({'manifest':manifest,'records':valid+variants+[valid[0],dict(valid[0],id='duplicate-place')]},day)
    assert output['acceptedForReview']==5000 and sum(output['rejected'].values())==16
    assert all(not r['strictFree'] and r['reviewRequired'] for r in output['records'])
    try: ingest({'manifest':dict(manifest,redistributionApproved=False),'records':valid},day)
    except ValueError: pass
    else: raise AssertionError('Unlicensed feed accepted')
    print('PASS 5,000-record authorised-feed staging test and 16 negative cases')

if __name__=='__main__':
    tests()
    if len(sys.argv)==3:
        result=ingest(json.loads(Path(sys.argv[1]).read_text()))
        target=Path(sys.argv[2])
        if target.exists(): raise FileExistsError('Will not overwrite previous review')
        target.write_text(json.dumps(result,indent=2)+'\n')
        print(json.dumps({k:result[k] for k in ('received','acceptedForReview','rejected')}))
