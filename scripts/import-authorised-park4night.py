"""Adapter for a future *authorised* park4night export, not an undocumented API.
Contract is proposed by ROAM; it is not a description of park4night's API.
Never infer an overnight charge from a category or daytime parking price.
"""
import csv, datetime as dt, importlib.util, io, json, sys
from pathlib import Path
spec=importlib.util.spec_from_file_location('stage',Path(__file__).with_name('stage-authorised-stopovers.py'))
stage=importlib.util.module_from_spec(spec);spec.loader.exec_module(stage)
FIELDS=['id','name','latitude','longitude','overnight_permission','overnight_price_gbp','price_basis','kind','required_purchase','membership_required','restricted','conditions_known','host_consent','checked','evidence_url','conditions']
def boolean(s):
    return {'true':True,'false':False}.get(s.strip().lower())
def number(s):
    try: return float(s)
    except (ValueError,TypeError): return None
def adapt(manifest, raw, today=None):
    if manifest.get('provider')!='park4night' or manifest.get('redistributionApproved') is not True:
        raise ValueError('Written park4night permission required')
    if not isinstance(raw,str) or len(raw)>50_000_000: raise ValueError('Invalid export')
    reader=csv.DictReader(io.StringIO(raw.lstrip('\ufeff')))
    if reader.fieldnames is None or len(set(reader.fieldnames))!=len(reader.fieldnames) or not set(FIELDS)<=set(reader.fieldnames):
        raise ValueError('Provider must map the agreed fields explicitly')
    rows=[]
    for r in reader:
        if None in r or any(r.get(k) is None for k in FIELDS): raise ValueError('Malformed CSV')
        rows.append(dict(id=r['id'],name=r['name'],lat=number(r['latitude']),lon=number(r['longitude']),overnightPermission=r['overnight_permission'],overnightCost=number(r['overnight_price_gbp']),overnightPriceBasis=r['price_basis'],currency='GBP',kind=r['kind'],requiredPurchase=boolean(r['required_purchase']),membershipRequired=boolean(r['membership_required']),restricted=boolean(r['restricted']),conditionsKnown=boolean(r['conditions_known']),hostConsent=boolean(r['host_consent']),checked=r['checked'],evidenceURL=r['evidence_url'],conditions=r['conditions']))
        if len(rows)>100000: raise ValueError('Export too large')
    return stage.ingest({'manifest':manifest,'records':rows},today)
def tests():
    today=dt.date(2026,11,30)
    manifest=dict(provider='park4night',licence='SYNTHETIC test only',licenceEvidence='https://example.org/test',attribution='Test fixture',sourceURL='https://example.org/test',redistributionApproved=True)
    buf=io.StringIO();w=csv.DictWriter(buf,fieldnames=FIELDS);w.writeheader()
    row=dict(id='fixture-1',name='Test location, not a real stop',latitude='51',longitude='-4',overnight_permission='reported_allowed',overnight_price_gbp='0',price_basis='per_vehicle_per_night',kind='public_parking',required_purchase='false',membership_required='false',restricted='false',conditions_known='true',host_consent='',checked=today.isoformat(),evidence_url='https://example.org/test',conditions='Fixture, no real permission')
    w.writerow(row)
    for i,change in enumerate([{'overnight_price_gbp':''},{'overnight_permission':'unknown'},{'required_purchase':''},{'membership_required':'true'},{'restricted':'true'},{'price_basis':'daytime'},{'conditions_known':'false'}]):
        w.writerow(dict(row,id='fixture-'+str(i+2),**{})|change)
    out=adapt(manifest,buf.getvalue(),today)
    assert out['acceptedForReview']==1 and sum(out['rejected'].values())==7
    assert out['records'][0]['strictFree'] is False
    for bad in (dict(manifest,redistributionApproved=False),dict(manifest,provider='other')):
        try: adapt(bad,buf.getvalue(),today)
        except ValueError: pass
        else: raise AssertionError('Invalid authorisation accepted')
    print('PASS park4night export adapter: 1 synthetic accepted for review, 7 rejected, 2 authorisation checks; no live data')
if __name__=='__main__':
    tests()
    if len(sys.argv)==4:
        manifest,source,target=map(Path,sys.argv[1:])
        result=adapt(json.loads(manifest.read_text()),source.read_text())
        with target.open('x',encoding='utf-8') as f: json.dump(result,f,indent=2)
        print(json.dumps({k:result[k] for k in ('received','acceptedForReview','rejected')}))
