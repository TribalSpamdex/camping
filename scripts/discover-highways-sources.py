"""Locate public metadata for National Highways lay-by data. No proprietary feed scraping."""
import json, urllib.parse, urllib.request
from pathlib import Path

def get(url, **params):
    with urllib.request.urlopen(url+'?'+urllib.parse.urlencode(params), timeout=30) as r:
        return json.load(r)

def main():
    found={}
    for q in ['title:"Laybys" AND "National Highways"','title:"Laybys" AND type:"Feature Service"','title:"Lorry Parking" AND "National Highways"']:
        data=get('https://www.arcgis.com/sharing/rest/search',q=q,f='json',num=100)
        for item in data.get('results',[]):
            ident=item['id']
            if ident in found: continue
            found[ident]={k:item.get(k) for k in ('id','title','owner','url','type','access','licenseInfo','accessInformation','description')}
    records=list(found.values())
    Path('evidence').mkdir(exist_ok=True)
    Path('evidence/highways-source-discovery.json').write_text(json.dumps(records,indent=2)+'\n')
    for x in records:
        print(json.dumps({k:x[k] for k in ('id','title','owner','url','access','licenseInfo','accessInformation')})[:1800])
    print('Metadata records:',len(records),'No source coordinates imported; licence and provenance must be established.')
if __name__=='__main__': main()
