import json,glob,re,hashlib,math,collections
from pathlib import Path
from shapely.geometry import shape,Point,mapping
from shapely.ops import unary_union
import argparse
parser=argparse.ArgumentParser(description='Rebuild an append-only scenery expansion from the baseline catalogue and a UK-GeoJSON boundary checkout.')
parser.add_argument('boundaries',type=Path)
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
boundaries=args.boundaries
regions=[]
for country,key,file in [('England','eng','lad'),('Wales','wal','lad'),('Scotland','sco','lad'),('Northern Ireland','ni','lgd')]:
 for f in json.load(open(boundaries/'json'/'administrative'/key/(file+'.json')))['features']:
  p=f['properties'];regions.append((country,p.get('LAD13NM',p.get('LGDNAME')),shape(f['geometry'])))
county_groups={
'Devon':'East Devon|Exeter|Mid Devon|North Devon|South Hams|Teignbridge|Torridge|West Devon|Plymouth|Torbay',
'Somerset':'Mendip|Sedgemoor|South Somerset|Taunton Deane|West Somerset|North Somerset|Bath and North East Somerset',
'Dorset':'Christchurch|East Dorset|North Dorset|Purbeck|West Dorset|Weymouth and Portland|Bournemouth|Poole',
'Cumbria':'Allerdale|Barrow-in-Furness|Carlisle|Copeland|Eden|South Lakeland',
'North Yorkshire':'Craven|Hambleton|Harrogate|Richmondshire|Ryedale|Scarborough|Selby|York',
'Norfolk':"Breckland|Broadland|Great Yarmouth|King\u2019s Lynn and West Norfolk|King's Lynn and West Norfolk|North Norfolk|Norwich|South Norfolk",
'Suffolk':'Babergh|Forest Heath|Ipswich|Mid Suffolk|St Edmundsbury|Suffolk Coastal|Waveney',
'Lincolnshire':'Boston|East Lindsey|Lincoln|North Kesteven|South Holland|South Kesteven|West Lindsey|North Lincolnshire|North East Lincolnshire',
'Essex':'Basildon|Braintree|Brentwood|Castle Point|Chelmsford|Colchester|Epping Forest|Harlow|Maldon|Rochford|Tendring|Uttlesford|Southend-on-Sea|Thurrock',
'Kent':'Ashford|Canterbury|Dartford|Dover|Gravesham|Maidstone|Sevenoaks|Shepway|Swale|Thanet|Tonbridge and Malling|Tunbridge Wells|Medway',
'Hampshire':'Basingstoke and Deane|East Hampshire|Eastleigh|Fareham|Gosport|Hart|Havant|New Forest|Rushmoor|Test Valley|Winchester|Portsmouth|Southampton',
'West Sussex':'Adur|Arun|Chichester|Crawley|Horsham|Mid Sussex|Worthing',
'East Sussex':'Eastbourne|Hastings|Lewes|Rother|Wealden|Brighton and Hove',
'Derbyshire':'Amber Valley|Bolsover|Chesterfield|Derbyshire Dales|Erewash|High Peak|North East Derbyshire|South Derbyshire|Derby',
'Gloucestershire':'Cheltenham|Cotswold|Forest of Dean|Gloucester|Stroud|Tewkesbury|South Gloucestershire',
'Lancashire':'Burnley|Chorley|Fylde|Hyndburn|Lancaster|Pendle|Preston|Ribble Valley|Rossendale|South Ribble|West Lancashire|Wyre|Blackburn with Darwen|Blackpool',
'Staffordshire':'Cannock Chase|East Staffordshire|Lichfield|Newcastle-under-Lyme|South Staffordshire|Stafford|Staffordshire Moorlands|Tamworth|Stoke-on-Trent',
'Shropshire':'Shropshire|Telford and Wrekin',
'Worcestershire':'Bromsgrove|Malvern Hills|Redditch|Worcester|Wychavon|Wyre Forest',
'Herefordshire':'Herefordshire, County of',
'East Riding of Yorkshire':'East Riding of Yorkshire|Kingston upon Hull, City of',
'Tyne and Wear':'Newcastle upon Tyne|North Tyneside|South Tyneside|Sunderland|Gateshead',
'County Durham':'County Durham|Darlington|Hartlepool',
'West Yorkshire':'Bradford|Calderdale|Kirklees|Leeds|Wakefield',
'South Yorkshire':'Barnsley|Doncaster|Rotherham|Sheffield',
'Merseyside':'Knowsley|Liverpool|St. Helens|Sefton|Wirral',
'Cheshire':'Cheshire East|Cheshire West and Chester|Halton|Warrington',
'Surrey':'Elmbridge|Epsom and Ewell|Guildford|Mole Valley|Reigate and Banstead|Runnymede|Spelthorne|Surrey Heath|Tandridge|Waverley|Woking',
'Nottinghamshire':'Ashfield|Bassetlaw|Broxtowe|Gedling|Mansfield|Newark and Sherwood|Rushcliffe|Nottingham',
'Oxfordshire':'Cherwell|Oxford|South Oxfordshire|Vale of White Horse|West Oxfordshire',
'Buckinghamshire':'Aylesbury Vale|Chiltern|South Bucks|Wycombe|Milton Keynes',
'Cambridgeshire':'Cambridge|East Cambridgeshire|Fenland|Huntingdonshire|South Cambridgeshire|Peterborough',
'Leicestershire':'Blaby|Charnwood|Harborough|Hinckley and Bosworth|Melton|North West Leicestershire|Oadby and Wigston|Leicester',
'Warwickshire':'North Warwickshire|Nuneaton and Bedworth|Rugby|Stratford-on-Avon|Warwick',
'Northamptonshire':'Corby|Daventry|East Northamptonshire|Kettering|Northampton|South Northamptonshire|Wellingborough',
'Hertfordshire':'Broxbourne|Dacorum|Hertsmere|North Hertfordshire|Three Rivers|Watford|St Albans|Welwyn Hatfield|East Hertfordshire|Stevenage',
'Bedfordshire':'Bedford|Central Bedfordshire|Luton',
'Berkshire':'Bracknell Forest|West Berkshire|Reading|Slough|Windsor and Maidenhead|Wokingham',
'Greater Manchester':'Bolton|Bury|Manchester|Oldham|Rochdale|Salford|Stockport|Tameside|Trafford|Wigan',
'West Midlands':'Birmingham|Coventry|Dudley|Sandwell|Solihull|Walsall|Wolverhampton',
}
county_map={area:county for county,areas in county_groups.items() for area in areas.split('|')}
county_map.update({'Isle of Anglesey':'Anglesey','Eilean Siar':'Western Isles','Orkney Islands':'Orkney','Shetland Islands':'Shetland','Aberdeen City':'Aberdeen','Glasgow City':'Glasgow','Dundee City':'Dundee','City of Edinburgh':'Edinburgh','East Coast':'Ards and North Down','Bristol, City of':'Bristol'})
# Stable road-connected areas. Joined islands are listed explicitly; all other islands remain separate.
gb=unary_union([g for c,n,g in regions if c!='Northern Ireland'])
ni=unary_union([g for c,n,g in regions if c=='Northern Ireland'])
polys=sorted(gb.geoms,key=lambda p:p.area,reverse=True)
bridged=[Point(-6.2,57.3),Point(-4.3,53.25),Point(-4.62,53.3),Point(-0.98,50.8),Point(-1.07,50.8)]
land=[]
for i,p in enumerate(polys):
 if p.area<.00008:continue
 key='gb' if i==0 or any(p.covers(q) for q in bridged) else 'island-'+str(i)
 land.append((key,p))
for i,p in enumerate(sorted(ni.geoms,key=lambda p:p.area,reverse=True)):
 if p.area>.00008:land.append(('ni' if i==0 else 'ni-island-'+str(i),p))
def area_at(pt):
 choices=[(p.distance(pt),key) for key,p in land if p.bounds[0]-.02<=pt.x<=p.bounds[2]+.02 and p.bounds[1]-.02<=pt.y<=p.bounds[3]+.02]
 return min(choices)[1] if choices and min(choices)[0]<.02 else None
def region_at(pt):
 choices=[(g.distance(pt),c,n) for c,n,g in regions if g.bounds[0]-.02<=pt.x<=g.bounds[2]+.02 and g.bounds[1]-.02<=pt.y<=g.bounds[3]+.02]
 if not choices or min(choices)[0]>.015:return None
 _,c,n=min(choices);return c,county_map.get(n,n)
def norm(s):return re.sub(r'[^a-z0-9]+','',s.lower().replace('beach','').replace('bay',''))
def km(a,b):return 111*math.hypot(a[0]-b[0],(a[1]-b[1])*math.cos(math.radians(a[0])))
base=json.load(open(root/'scripts/photo-destination-identities.json'))
seen={norm(x['place']) for x in base};chosen=[];rejected=collections.Counter()
raw=[r for f in sorted(glob.glob(str(root/'uk-catalogue/tiles/*.json'))) for r in json.load(open(f))]
for r in sorted(raw,key=lambda r:r['id']):
 name=r['name'].strip();cats=r['categories'];t=r['tags']
 if not name or len(name)<4 or len(name)>90 or not any(c in cats for c in ['beach','waterfall','viewpoint']):continue
 if any(t.get(k) in ['no','private','customers','permit'] for k in ['access','foot']):rejected['restricted']+=1;continue
 if re.fullmatch(r'(the )?(waterfall|falls|beach|viewpoint|view point|view|unnamed|unknown|beaches|rapids|weir)( [0-9]+)?',name,re.I):rejected['generic']+=1;continue
 if 'viewpoint' in cats and not any(c in cats for c in ['beach','waterfall']) and not re.search(r'head|cliff|hill|fell|crag|tor\b|loch|lake|moor|mount|ridge|summit|peak|edge|valley|dale|cove|bay|coast|pass|glen|water|rock|linn|cape|point|ben\b|pen y|pen-y',name,re.I):continue
 pt=Point(r['lon'],r['lat']);region=region_at(pt);landarea=area_at(pt)
 if not region or not landarea:rejected['unassigned']+=1;continue
 country,county=region
 if norm(name) in seen:rejected['same_name']+=1;continue
 if any(km((r['lat'],r['lon']),(x['lat'],x['lon']))<.35 for x in chosen):rejected['near_duplicate']+=1;continue
 if any(norm(name)==norm(x['place']) or km((r['lat'],r['lon']),(x['lat'],x['lon']))<.35 for x in base):rejected['existing_destination']+=1;continue
 kind='waterfall' if 'waterfall' in cats else 'beach' if 'beach' in cats else 'viewpoint'
 tags={'waterfall':'waterfall walk','beach':'coast beach walk','viewpoint':'viewpoint walk'}[kind]
 chosen.append({'name':name,'county':county,'country':country,'lat':r['lat'],'lon':r['lon'],'tags':tags,'description':{'waterfall':'Mapped waterfall — check the approach and current trail conditions','beach':'Mapped beach — check tides, access and local parking','viewpoint':'Mapped scenic viewpoint — check the approach and vehicle access'}[kind],'osm':r['id'],'source':'https://www.openstreetmap.org/'+r['type']+'/'+r['osmId'],'coordinatePrecision':r['coordinatePrecision'],'landArea':landarea,'kind':kind})
 seen.add(norm(name))
for i,r in enumerate(chosen,114):r['id']='d'+str(i)
# Keep order and original identities; append-only import.
s=(root/'index.html').read_text()
# Rebuild from the immutable 114-row baseline; never append twice.
import ast
match=re.search(r'const DEST=(\[[\s\S]*?\])\.map\(\(d,i\)=>',s)
original=ast.literal_eval(match.group(1))[:114]
s=s[:match.start(1)]+json.dumps(original,ensure_ascii=False,indent=0)+s[match.end(1):]
marker='\n].map((d,i)=>';insert=',\n'+',\n'.join(json.dumps([r[k] for k in ['name','county','lat','lon','tags','description']]+[''],ensure_ascii=False) for r in chosen);s=s.replace(marker,insert+marker,1);(root/'index.html').write_text(s)
data=json.load(open(root/'activity-details.json'));data['records']=data['records'][:114]
for r in data['records']:
 b=base[int(r['id'][1:])];r['landArea']=area_at(Point(b['lon'],b['lat']));r['country']=region_at(Point(b['lon'],b['lat']))[0] if region_at(Point(b['lon'],b['lat'])) else None
for r in chosen:
 data['records'].append({k:r[k] for k in ['id','name','county','country','landArea']}|{'guide':r['source'],'guideTitle':'OpenStreetMap mapped '+r['kind'],'kind':'destination','distanceKm':None,'durationMinutes':None,'grade':None,'routeName':None,'mapReported':True,'sourceDate':'2026-11-29','coordinatePrecision':r['coordinatePrecision'],'note':'Mapped location is not a reviewed trail entrance or campervan parking place.'})
(root/'activity-details.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');(root/'activity-data.js').write_text('/* Official references and ODbL OpenStreetMap scenery references. */\nconst ROAM_ACTIVITY_DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\nif(typeof module===\'object\'&&module.exports)module.exports=ROAM_ACTIVITY_DATA;\n')
used={r['landArea'] for r in data['records']};landdata=[]
for key,p in land:
 if key not in used:continue
 q=p.simplify(.0015,preserve_topology=True)
 coords=[[round(x,5),round(y,5)] for x,y in q.exterior.coords]
 landdata.append({'id':key,'bounds':list(p.bounds),'ring':coords})
(root/'destination-land.js').write_text('/* ONS/OS boundary derivative: see DESTINATION-SOURCES.md. */\nconst ROAM_LAND_AREAS='+json.dumps(landdata,separators=(',',':'))+';\nif(typeof module===\'object\'&&module.exports)module.exports=ROAM_LAND_AREAS;\n')
report={'schema':1,'sourceDate':'2026-11-29','originalDestinations':114,'added':len(chosen),'total':len(data['records']),'countries':dict(collections.Counter(r['country'] for r in chosen)),'categories':dict(collections.Counter(r['kind'] for r in chosen)),'rejected':dict(rejected),'records':chosen}
(root/'scripts/destination-expansion.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='records'},indent=2))
