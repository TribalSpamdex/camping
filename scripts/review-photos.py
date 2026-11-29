import json,urllib.request,urllib.parse,re,time
from pathlib import Path
p=json.load(open('photo-candidates.json'))
# Reject nonphotos, shop-front image for a bay, drink for a place, village for a bay.
for k in ['d9','d19','d22','d38','d49']:p.pop(k,None)
files={'d9':('Beer','Devon','Beer Beach, Devon.jpg','Beach at Beer, Devon'), 'd19':('Studland Bay','Dorset','Studland Bay and beach (2594).jpg','Studland Bay and its beach'), 'd25':('Four Waterfalls Walk','Powys','Sgwd yr Eira.jpg','Sgwd yr Eira, one waterfall on the Four Waterfalls Walk'), 'd38':('Forest of Dean','Gloucestershire','Woodland, Forest of Dean - geograph.org.uk - 7539507.jpg','Woodland in the Forest of Dean')}
for k,(name,county,file,assoc) in files.items():
 try:
  url='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(action='query',format='json',titles='File:'+file,prop='imageinfo',iiprop='url|extmetadata',iiurlwidth=600))
  j=json.load(urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'ROAM/0.7 (https://github.com/TribalSpamdex/camping)'}),timeout=25));info=next(iter(j['query']['pages'].values()))['imageinfo'][0];m=info['extmetadata'];val=lambda k:re.sub('<[^>]+>','',m.get(k,{}).get('value','')).strip();lic=val('LicenseShortName');assert re.match(r'^(CC BY(?:-SA)? [1-4]\.0|CC0|Public domain)$',lic)
  p[k]=dict(place=name,county=county,association=assoc,precision='place',file=file,url=info['thumburl'],source=info['descriptionurl'],author=val('Artist'),licence=lic,licenceUrl=val('LicenseUrl') or 'https://creativecommons.org/publicdomain/mark/1.0/',description=val('ImageDescription')[:600],checked='2026-11-29')
  print(k,name,lic,flush=True)
 except Exception as e:print('SKIP',k,str(e),flush=True)
for k,v in p.items():
 v['url']=v['url'].replace('https://thumb.wikimedia.org/','https://upload.wikimedia.org/').split('?')[0]
 if v['place']=='Woolacombe':v['precision']='locality';v['association']='Woolacombe village and surrounding coastline'
 if v['place']=='Tintagel Coast':v['precision']='locality';v['association']='Tintagel Castle on the Tintagel coast'
p['d22']={**p['d21'],'place':'Rhossili Bay','association':'Rhossili beach, on the Gower peninsula','precision':'place'}
Path('photo-data.json').write_text(json.dumps(p,ensure_ascii=False,indent=2)+'\n');Path('photo-data.js').write_text('// Reviewed, real place photography. Image rights and credits are per record.\nconst ROAM_PHOTOS='+json.dumps(p,ensure_ascii=False)+';\n');print(len(p),'reviewed photo mappings')
