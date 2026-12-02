"""Validate a small operator-reviewed batch and acquire licensed photo previews.

Input: exact pinned Wikidata acquisition artifact. No production data changes.
The reviewed grid reference anchors are visit starts, not vehicle-fit approval.
"""
import hashlib
import importlib.util
import json
import re
import urllib.parse
from pathlib import Path
from photo_inventory import ROOT, load_catalogue
from collect_destination_candidates import distance

spec=importlib.util.spec_from_file_location("collector",Path(__file__).with_name("collect-photo-candidates.py"))
collector=importlib.util.module_from_spec(spec)
spec.loader.exec_module(collector)
RUN=46886612112
ARTIFACT=15606157504

def validate(review,source,existing):
    by={r["wikidata"]:r for r in source["candidates"]}
    if source["uniqueCandidates"]!=len(by) or source["productionPromotions"]!=0:
        raise ValueError("Invalid source candidate inventory")
    used=set()
    result=[]
    for i,r in enumerate(review):
        if r["proposedId"]!=f"d{len(existing)+i}" or r["qid"] in used:
            raise ValueError("Non-append-only or duplicate proposed identity")
        used.add(r["qid"])
        c=by[r["qid"]]
        if "coordinate_conflict" in c["reviewFlags"] or "possible_existing_duplicate" in c["reviewFlags"]:
            raise ValueError("Unresolved source identity: "+r["qid"])
        if not (49.8<=r["lat"]<=61 and -9<=r["lon"]<=2.2 and distance(r,c)<=3):
            raise ValueError("Visit start too far from feature: "+r["qid"])
        if r["county"] not in c["administrativeAreas"]:
            raise ValueError("County source mismatch: "+r["qid"])
        if not re.fullmatch(r"[A-HJ-Z]{2}(?:\d{6}|\d{10})",r["gridRef"]):
            raise ValueError("Invalid grid evidence")
        if r["overnight"] not in ("prohibited","unknown") or r["price"] is not None:
            raise ValueError("Visit source cannot approve overnight or price")
        if any(not r[k].startswith("https://") for k in ("accessSource","rulesSource")):
            raise ValueError("Missing source")
        if r["releaseStatus"]!="staged" or r["photoStatus"]!="unreviewed":
            raise ValueError("Unexpected approval")
        result.append(dict(r,sourceRecord=c,featureDistanceMiles=round(distance(r,c),3)))
    return result

def acquire(row,out):
    found=[]
    seen=set()
    errors=[]
    c=row["sourceRecord"]
    def add(pages,method):
        for page in pages:
            try:
                p=collector.metadata(page)
                if p["file"] not in seen:
                    p["method"]=method
                    found.append(p);seen.add(p["file"])
            except Exception as e:
                errors.append({"method":method,"reason":str(e)})
    for hint in c["imageHints"][:2]:
        try:
            name=urllib.parse.unquote(urllib.parse.urlsplit(hint).path.split("/Special:FilePath/",1)[1])
            add(collector.file_page(name),"Wikidata image hint")
        except Exception as e:errors.append({"method":"hint","reason":str(e)})
    for q in ('"'+row["place"]+'" '+row["county"],'"'+c["name"]+'" geograph.org.uk'):
        try:
            pages=collector.api(collector.COMMONS,action="query",generator="search",gsrsearch=q,gsrnamespace=6,gsrlimit=8,prop="imageinfo",iiprop=collector.INFO,iiurlwidth=960).get("pages",[])
            add(pages,"Commons exact text: "+q)
        except Exception as e:errors.append({"method":"search","reason":str(e)})
    good=[]
    for candidate in found:
        try:
            collector.preview(candidate,out/"previews",f'{row["proposedId"]}-{len(good)+1}')
            good.append(candidate)
        except Exception as e:errors.append({"file":candidate["file"],"reason":str(e)})
        if len(good)>=4:break
    return {"id":row["proposedId"],"place":row["place"],"county":row["county"],
            "qid":row["qid"],"candidates":good,"rejected":errors}

def main():
    source=json.loads((ROOT/"evidence/destination-acquisition/candidates.json").read_text())
    review=json.loads((ROOT/"scripts/destination-visit-review.json").read_text())
    rows=validate(review,source,load_catalogue())
    out=ROOT/"evidence/destination-visit-review"
    (out/"previews").mkdir(parents=True,exist_ok=True)
    collector.write_json(out/"reviewed-access.json",{"run":RUN,"artifact":ARTIFACT,"rows":rows,"productionPromotions":0})
    manifest={"status":"unreviewed previews; no release","destinations":{}}
    for row in rows:
        r=acquire(row,out)
        manifest["destinations"][r["id"]]=r
        collector.write_json(out/"manifest.json",manifest)
        print(r["id"],r["place"],len(r["candidates"]),"unreviewed photo candidates",flush=True)
    collector.contact_sheets(manifest,out)
    count=sum(bool(x["candidates"]) for x in manifest["destinations"].values())
    print(f"{count}/{len(rows)} access-reviewed candidates have photo previews; zero production promotions")
    if count!=len(rows):raise SystemExit("Incomplete preview acquisition")

if __name__=="__main__":main()
