"""Read the public National Highways OGL lay-by layer and cross-check open map data.
Only facts needed for vehicle-rest discovery are kept; no free-text survey notes.
The two source layers remain separate. All results require on-site verification.
"""
import json, math, urllib.parse, urllib.request
from collections import Counter,defaultdict
from pathlib import Path
URL='https://services-eu1.arcgis.com/mZXeBXkkZpekxjXT/arcgis/rest/services/Laybys/FeatureServer/0'
FIELDS='OBJECTID,Road_name,Town,Direction,Oxbow,Toilets,Caf_,Lighting,Total_Number_of_Vehicles,Capacity,Survey_Status,Region'
def get(url, **params):
    with urllib.request.urlopen(url+'?'+urllib.parse.urlencode({'f':'json'}|params),timeout=45) as r:
        data=json.load(r)
    if 'error' in data: raise ValueError(str(data['error']))
    return data
def cell(lat,lon): return math.floor(lat*100),math.floor(lon*100)
def metres(a,b):
    return math.hypot((a['lat']-b['lat'])*111195,(a['lon']-b['lon'])*111195*math.cos(math.radians((a['lat']+b['lat'])/2)))
def match(rows,mapped):
    grid=defaultdict(list)
    for r in mapped:
        grid[cell(r['lat'],r['lon'])].append(r)
    counts=Counter()
    for r in rows:
        a,b=cell(r['lat'],r['lon'])
        hits=[(metres(r,m),m) for i in range(a-1,a+2) for j in range(b-1,b+2) for m in grid[i,j] if metres(r,m)<=75]
        hits.sort(key=lambda h:(h[0],h[1]['id']))
        r['matchCount']=len(hits)
        r['mapMatch']=None
        if len(hits)==1:
            d,m=hits[0];r['mapMatch']={'id':m['id'],'metres':round(d),'parkingFeeReported':m['parkingFeeReported']}
            status='map_free_parking_report' if m['parkingFeeReported']==0 else 'map_location_only'
        elif hits: status='ambiguous'
        else: status='unmatched'
        r['matchStatus']=status;counts[status]+=1
    return dict(counts)
def tests():
    a={'id':'a','lat':51,'lon':-4};m={'id':'m','lat':51,'lon':-4,'parkingFeeReported':0}
    assert match([a],[m])=={'map_free_parking_report':1}
    assert match([a],[m,dict(m,id='n')])=={'ambiguous':1} and a['mapMatch'] is None
    assert match([a],[dict(m,lat=51.01)])=={'unmatched':1}
    assert match([a],[dict(m,parkingFeeReported=None)])=={'map_location_only':1}
    print('PASS 4 England cross-match assertions')
def main():
    tests()
    evidence=Path('evidence')
    audit=json.loads((evidence/'highways-layer-audit.json').read_text())
    assert audit['linkedToApp'] is True and 'Open Government Licence' in audit['appTerms']
    ids=get(URL+'/query',where='1=1',returnIdsOnly='true')['objectIds']
    assert len(ids)==len(set(ids))==audit['layers'][0]['count'] and 3000<=len(ids)<=4000
    seen=set(); rows=[]; rejected=Counter()
    for i in range(0,len(ids),200):
        batch=ids[i:i+200]
        result=get(URL+'/query',objectIds=','.join(map(str,batch)),outFields=FIELDS,returnGeometry='true',outSR=4326)
        assert not result.get('exceededTransferLimit') and len(result['features'])==len(batch)
        for f in result['features']:
            x=f['attributes'];g=f.get('geometry') or {};ident=x['OBJECTID'];assert ident in batch and ident not in seen;seen.add(ident)
            lat,lon=g.get('y'),g.get('x')
            if not all(type(v) in (int,float) and math.isfinite(v) for v in (lat,lon)) or not (49<=lat<=56 and -7<=lon<=3): rejected['coordinates']+=1;continue
            road=str(x.get('Road_name') or '').strip().upper()
            if not road.startswith('A') or not road[1:].isdigit(): rejected['notPlainARoad']+=1;continue
            n=x.get('Total_Number_of_Vehicles')
            rows.append(dict(id='nh-layby-'+str(ident),lat=round(lat,6),lon=round(lon,6),road=road,town=str(x.get('Town') or ''),direction=str(x.get('Direction') or ''),oxbow=str(x.get('Oxbow') or ''),toilets=str(x.get('Toilets') or ''),cafe=str(x.get('Caf_') or ''),lighting=str(x.get('Lighting') or ''),observedVehicles=n if type(n) is int and n>=0 else None,capacity=x.get('Capacity'),region=str(x.get('Region') or ''),overnightCost=None,strictFree=False,status='historical_lorry_survey'))
    assert len(seen)==len(ids) and len(rows)+sum(rejected.values())==len(ids)
    mapdata=json.loads((evidence/'uk-rest-leads.json').read_text());counts=match(rows,mapdata['records'])
    out={'schema':1,'source':URL,'licence':'Open Government Licence','attribution':'Contains public sector information licensed under the Open Government Licence; National Highways, DfT and AECOM. Map matches: © OpenStreetMap contributors, ODbL 1.0.','surveyYear':2022,'warning':'Historical lorry survey, not current campervan permission or tariff. No candidate is an automatic free overnight stop. Map matches are spatial approximations, not exact site identity.','sourceCount':len(ids),'rejected':dict(rejected),'matchCounts':counts,'records':rows}
    (evidence/'english-rest-leads.json').write_text(json.dumps(out)+'\n')
    print(json.dumps({'sourceCount':len(ids),'selected':len(rows),'rejected':dict(rejected),'observedVehicles':sum(1 for r in rows if (r['observedVehicles'] or 0)>0),'matchCounts':counts,'matchedMapFreeAndObserved':sum(1 for r in rows if r['matchStatus']=='map_free_parking_report' and (r['observedVehicles'] or 0)>0)}))
if __name__=='__main__': main()
