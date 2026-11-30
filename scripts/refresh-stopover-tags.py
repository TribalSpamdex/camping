"""Fetch explicit UK motorhome stopover tags, not ordinary parking or campsites.
OpenStreetMap contributors, ODbL 1.0. Map claims are provisional.
One bounded server-side request per scheduled refresh; no client bulk query.
"""
import datetime as dt
import json
import math
import urllib.request
import urllib.parse
from pathlib import Path

QUERY = '''[out:json][timeout:45];
area["ISO3166-1"="GB"]["admin_level"="2"]->.uk;
(
 nwr["motorhome_stopover"~"^(yes|designated)$"](area.uk);
 nwr["caravan_site"="motorhome_stopover"](area.uk);
 nwr["overnight"~"^(yes|designated)$"]["amenity"~"^(parking|pub|restaurant)$"](area.uk);
 nwr["camping:overnight"~"^(yes|designated)$"](area.uk);
);
out body center;'''
ENDPOINT='https://overpass-api.de/api/interpreter'
KEYS=set('name name:en tourism amenity caravan_site motorhome_stopover access motor_vehicle vehicle motorhome motorcaravan overnight camping:overnight camping access:conditional overnight:conditional motorhome:conditional fee:conditional fee charge fee:amount maxheight maxwidth maxlength caravans tents website contact:website toilets shower showers drinking_water sanitary_dump_station seasonal opening_hours'.split())
def extract(data):
    stamp=data.get('osm3s',{}).get('timestamp_osm_base')
    if not isinstance(stamp,str):
        raise ValueError('Missing OSM snapshot timestamp')
    updated=dt.datetime.fromisoformat(stamp.replace('Z','+00:00'))
    now=dt.datetime.now(dt.timezone.utc)
    if updated.tzinfo is None or updated>now+dt.timedelta(hours=1) or now-updated>dt.timedelta(days=7):
        raise ValueError('Invalid or stale OSM timestamp')
    if 'remark' in data or not isinstance(data.get('elements'),list) or len(data['elements'])>20000:
        raise ValueError('Incomplete query')
    rows={}
    for x in data['elements']:
        if not isinstance(x,dict) or x.get('type') not in ('node','way','relation') or type(x.get('id')) is not int or x['id']<=0:
            continue
        t=x.get('tags',{})
        if not isinstance(t,dict) or any(not isinstance(k,str) or not isinstance(v,str) for k,v in t.items()):
            continue
        if not (t.get('motorhome_stopover') in ('yes','designated') or t.get('caravan_site')=='motorhome_stopover' or t.get('overnight') in ('yes','designated') or t.get('camping:overnight') in ('yes','designated')):
            continue
        lat,lon=x.get('lat',x.get('center',{}).get('lat')),x.get('lon',x.get('center',{}).get('lon'))
        if any(type(v) not in (int,float) or not math.isfinite(v) for v in (lat,lon)) or not (49<=lat<=61 and -9<=lon<=3):
            continue
        rows[(x['type'],x['id'])]=dict(type=x['type'],id=x['id'],lat=lat,lon=lon,tags={k:v for k,v in t.items() if k in KEYS})
    if not rows:
        raise ValueError('No valid stopovers returned; retain previous data')
    return dict(updated=stamp,source=ENDPOINT,licence='ODbL 1.0; © OpenStreetMap contributors',elements=list(rows.values()))
def main():
    request=urllib.request.Request(ENDPOINT,data=urllib.parse.urlencode({'data':QUERY}).encode(),headers={'User-Agent':'ROAM open stopover research (github.com/TribalSpamdex/camping)'})
    with urllib.request.urlopen(request,timeout=65) as response:
        raw=response.read(8_000_001)
    if len(raw)>8_000_000:
        raise ValueError('Response too large')
    data=extract(json.loads(raw))
    path=Path('overnight-stopovers.json')
    if path.exists():
        old=json.loads(path.read_text())
        if dt.datetime.fromisoformat(data['updated'].replace('Z','+00:00'))<dt.datetime.fromisoformat(old['updated'].replace('Z','+00:00')) or len(data['elements'])<len(old['elements'])*.8:
            raise ValueError('Older or unexpectedly sparse query; previous retained')
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    tmp.replace(path)
    print(f"{len(data['elements'])} explicit stopover map records; no legal permission verified.")
if __name__=='__main__':
    main()
