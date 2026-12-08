"""Mirror ROAM's own OSM-derived snapshot; no external directory scraping."""
import json
import urllib.request
from pathlib import Path
from overnight_contract import retain_catalogue_rows, validate
URL = 'https://raw.githubusercontent.com/TribalSpamdex/camping-backend./main/overnight-data.json'
with urllib.request.urlopen(URL, timeout=45) as response:
    raw = response.read(20_000_001)
if len(raw) > 20_000_000:
    raise ValueError('Snapshot too large')
data = json.loads(raw)
if not isinstance(data.get('updated'), str) or not isinstance(data.get('elements'), list) or len(data['elements']) < 500:
    raise ValueError('Incomplete snapshot; previous copy retained')
keys = set('name name:en tourism amenity caravan_site motorhome_stopover access motor_vehicle vehicle motorhome motorcaravan overnight camping:overnight camping access:conditional overnight:conditional motorhome:conditional fee:conditional fee charge fee:amount maxheight maxwidth maxlength caravans tents website contact:website toilets shower showers drinking_water sanitary_dump_station'.split())
rows = []
for x in data['elements']:
    t = x.get('tags', {})
    lat, lon = x.get('lat', x.get('center',{}).get('lat')), x.get('lon', x.get('center',{}).get('lon'))
    if not isinstance(lat,(int,float)) or not isinstance(lon,(int,float)):
        continue
    if not (t.get('tourism') in ('camp_site','caravan_site','camp_pitch') or t.get('motorhome_stopover') in ('yes','designated') or t.get('caravan_site') == 'motorhome_stopover' or t.get('overnight') in ('yes','designated') or t.get('camping:overnight') in ('yes','designated')):
        continue
    rows.append(dict(type=x['type'],id=x['id'],lat=lat,lon=lon,tags={k:v for k,v in t.items() if k in keys}))
if len(rows)<500:
    raise ValueError('Mirror too sparse')
path=Path('overnight-open.json')
result=dict(updated=data['updated'],source=URL,licence='ODbL 1.0; © OpenStreetMap contributors',elements=rows)
previous=json.loads(path.read_text(encoding='utf-8')) if path.exists() else None
validate(result,previous)
review=json.loads(Path('scripts/overnight-expansion-1.1.54.json').read_text())
retain_catalogue_rows(result,data['elements'],previous,review)
validate(result,previous)
tmp=path.with_suffix('.tmp')
tmp.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
tmp.replace(path)
print(f'{len(rows)} OSM overnight-related map leads mirrored. No permission verified.')
