"""Refresh exact-place, article-associated photographs; never uses image search.
Review photo-candidates.json before copying entries to production photo-data.json.
Metadata is CC0; image licences are per file. APIs: MediaWiki Action API.
"""
import json,urllib.request,urllib.parse,re,time
from pathlib import Path
UA='ROAM/0.7 (https://github.com/TribalSpamdex/camping; open photo provenance audit)'
def api(host,params):
 url='https://'+host+'/w/api.php?'+urllib.parse.urlencode(dict(format='json',**params))
 with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':UA}),timeout=25) as r:return json.load(r)
from photo_inventory import load_catalogue, inventory
catalogue=load_catalogue()
inventory(catalogue,json.loads(Path('photo-data.json').read_text()))
rows=[(r['place'],r['county'],r['lat'],r['lon']) for r in catalogue]
aliases={'Tintagel Coast':'Tintagel','Studland Bay':'Studland','Rhossili Bay':'Rhossili','Brecon Beacons':'Bannau Brycheiniog','Four Waterfalls Walk':'Sgwd yr Eira','Pembrokeshire Coast':'Pembrokeshire Coast National Park','Newborough Beach':'Newborough Warren','Cairngorms':'Cairngorms National Park','Northumberland Coast':'Northumberland Coast'}
selected={}; titles=[aliases.get(r[0],r[0]) for r in rows]
for i in range(0,len(titles),10):
 j=api('en.wikipedia.org',dict(action='query',titles='|'.join(titles[i:i+10]),prop='pageimages',piprop='original',redirects=1))
 for p in j.get('query',{}).get('pages',{}).values():
  if 'original' in p:selected[p['title']]=p['original']['source'].split('/')[-1].split('?')[0]
 time.sleep(.2)
out={}
for i,(name,county,lat,lon) in enumerate(rows):
 title=aliases.get(name,name);file=selected.get(title)
 if not file:continue
 try:
  file=urllib.parse.unquote(file);j=api('commons.wikimedia.org',dict(action='query',titles='File:'+file,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=600)); p=next(iter(j['query']['pages'].values())); info=p.get('imageinfo',[{}])[0];m=info.get('extmetadata',{}); val=lambda k:re.sub('<[^>]+>','',m.get(k,{}).get('value','')).strip();lic=val('LicenseShortName');author=val('Artist')
  if not author or not re.match(r'^(CC BY(?:-SA)? [1-4]\.0|CC0|Public domain)$',lic) or not info.get('thumburl') or not info.get('mime','image/jpeg').startswith('image'):continue
  out['d'+str(i)]={'place':name,'county':county,'article':title,'association':'Exact place article lead photograph'+(' — Sgwd yr Eira on Four Waterfalls route' if name=='Four Waterfalls Walk' else ''),'precision':'place','reviewStatus':'unreviewed-candidate','file':file,'url':info['thumburl'],'source':info['descriptionurl'],'author':author,'licence':lic,'licenceUrl':val('LicenseUrl') or 'https://creativecommons.org/publicdomain/mark/1.0/','description':val('ImageDescription')[:600],'checked':'2026-11-29'}
  print(name,lic,author[:40],file,flush=True)
 except Exception as e:print('SKIP',name,str(e),flush=True)
 time.sleep(.2)
Path('photo-candidates.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
