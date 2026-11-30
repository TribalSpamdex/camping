"""Audit the public National Highways layer and link it to the licensed app.
Only metadata, counts, field names and aggregate summaries are written until
the exact source and OGL scope have been reviewed. Never infer van permission.
"""
import json, urllib.parse, urllib.request
from pathlib import Path
BASE='https://www.arcgis.com/sharing/rest/content/items/'
APP='0b10c72167ab4005a6a9574edf7c732b'
LAYER='68f61127e9cb494191fb39719e9c28e2'
def get(url,**params):
    with urllib.request.urlopen(url+'?'+urllib.parse.urlencode({'f':'json'}|params),timeout=30) as r:
        j=json.load(r)
    if 'error' in j: raise ValueError(str(j['error']))
    return j
def strings(x):
    if isinstance(x,dict):
        for v in x.values(): yield from strings(v)
    elif isinstance(x,list):
        for v in x: yield from strings(v)
    elif isinstance(x,str): yield x
def main():
    app=get(BASE+APP); appdata=get(BASE+APP+'/data'); layer=get(BASE+LAYER); server=layer['url']
    assert app['owner']=='NationalHighways_Spatial' and layer['access']=='public'
    assert server=='https://services-eu1.arcgis.com/mZXeBXkkZpekxjXT/arcgis/rest/services/Laybys/FeatureServer'
    refs=set(s for s in strings(appdata) if len(s)==32 and all(c in '0123456789abcdef' for c in s))
    linked=any(server in s or LAYER in s for s in strings(appdata)); maps=[]
    for ref in sorted(refs)[:20]:
        try:
            meta=get(BASE+ref)
            if meta.get('type')!='Web Map': continue
            data=get(BASE+ref+'/data')
            match=any(server.lower() in s.lower() or LAYER in s for s in strings(data))
            linked=linked or match; maps.append({'id':ref,'title':meta.get('title'),'linked':match,'licence':meta.get('licenseInfo')})
        except Exception: continue
    meta=get(server); results=[]
    for l in meta.get('layers',[]):
        url=server+'/'+str(l['id']); info=get(url); n=get(url+'/query',where='1=1',returnCountOnly='true')['count']
        fields=[{'name':x['name'],'alias':x.get('alias'),'type':x['type']} for x in info['fields']]
        results.append({'layer':l,'count':n,'fields':fields,'copyright':info.get('copyrightText')})
    report={'app':APP,'appTerms':app.get('licenseInfo'),'source':server,'layerItem':LAYER,'layerTerms':layer.get('licenseInfo'),'linkedToApp':linked,'maps':maps,'layers':results,'publicationApproved':False}
    Path('evidence').mkdir(exist_ok=True);Path('evidence/highways-layer-audit.json').write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report))
if __name__=='__main__':main()
