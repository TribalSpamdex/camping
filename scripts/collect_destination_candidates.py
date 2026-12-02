"""Acquire CC0 scenic destination leads, not production destinations.

Only structured Wikidata facts are collected. Images are pointers for later
licence/subject review. No claims about access, parking, tariffs or overnight
permission are derived from these records.
"""
import argparse
import collections
import datetime as dt
import json
import math
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

from photo_inventory import ROOT, load_catalogue

CLASSES = {
    "beach": "Q40080", "waterfall": "Q34038", "forest": "Q4421",
    "lake": "Q23397", "nature reserve": "Q179049", "mountain": "Q8502",
    "hill": "Q54050", "bay": "Q39594",
}
ENDPOINT = "https://query.wikidata.org/sparql"
USER_AGENT = "ROAM/1.2.0 (https://github.com/TribalSpamdex/camping; offline scenic destination evidence)"
COUNTRIES = {"Q145": "United Kingdom", "Q21": "England", "Q22": "Scotland",
             "Q25": "Wales", "Q26": "Northern Ireland"}
POINT = re.compile(r"Point\(\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\)")
QID = re.compile(r"https?://www\.wikidata\.org/entity/(Q[1-9]\d*)")


def normal(text):
    s = unicodedata.normalize("NFKD", text.casefold())
    return " ".join(re.sub(r"[^a-z0-9]+", " ", "".join(c for c in s if not unicodedata.combining(c))).split())


def query(category, limit):
    qid = CLASSES[category]
    if type(limit) is not int or not 1 <= limit <= 500:
        raise ValueError("limit must be 1..500")
    # Direct type matches only; avoids an unbounded subclass traversal.
    return f"""SELECT DISTINCT ?item ?label ?coord ?country ?adminLabel ?image WHERE {{
      VALUES ?country {{ wd:Q145 wd:Q21 wd:Q22 wd:Q25 wd:Q26 }}
      ?item wdt:P31 wd:{qid}; wdt:P17 ?country; wdt:P625 ?coord; rdfs:label ?label.
      FILTER(LANG(?label) = "en")
      OPTIONAL {{ ?item wdt:P131 ?admin. ?admin rdfs:label ?adminLabel. FILTER(LANG(?adminLabel) = "en") }}
      OPTIONAL {{ ?item wdt:P18 ?image. }}
    }} LIMIT {limit}"""


def acquire(category, limit):
    request = urllib.request.Request(ENDPOINT, data=urllib.parse.urlencode(
        {"query": query(category, limit), "format": "json"}).encode(),
        headers={"User-Agent": USER_AGENT, "Accept": "application/sparql-results+json",
                 "Content-Type": "application/x-www-form-urlencoded"})
    with urllib.request.urlopen(request, timeout=35) as response:
        if urllib.parse.urlsplit(response.geturl()).hostname != "query.wikidata.org":
            raise ValueError("Unexpected query endpoint redirect")
        body = response.read(5_000_001)
        if len(body) > 5_000_000:
            raise ValueError("Response exceeds 5 MB bound")
    data = json.loads(body)
    rows = data.get("results", {}).get("bindings")
    if not isinstance(rows, list) or len(rows) > limit:
        raise ValueError("Invalid query result")
    return rows


def value(binding, key):
    v = binding.get(key, {}).get("value", "")
    return v if isinstance(v, str) else ""


def distance(a, b):
    lat1, lat2 = map(math.radians, (a["lat"], b["lat"]))
    x = math.sin((lat2-lat1)/2)**2 + math.cos(lat1)*math.cos(lat2)*math.sin(math.radians(b["lon"]-a["lon"])/2)**2
    return 3958.76*2*math.asin(math.sqrt(min(1, x)))


def stage(batches, existing):
    records, rejected = {}, []
    for category, bindings in batches.items():
        if category not in CLASSES:
            raise ValueError("Unknown category")
        for b in bindings:
            qid = QID.fullmatch(value(b, "item"))
            nation = QID.fullmatch(value(b, "country"))
            point = POINT.fullmatch(value(b, "coord"))
            name = value(b, "label").strip()
            if not qid or not nation or nation[1] not in COUNTRIES or not point or not name or len(name)>200:
                rejected.append({"category":category,"reason":"invalid identifier, country, name or point"});continue
            lon, lat = map(float, point.groups())
            # Bounding-box sanity check is not a land/territory or access check.
            if not (49.8 <= lat <= 61 and -9 <= lon <= 2.2):
                rejected.append({"id":qid[1],"category":category,"reason":"outside UK review bounds"});continue
            key = qid[1]
            r = records.setdefault(key, {"id":"wd-"+key,"wikidata":key,"name":name,
                "source":"https://www.wikidata.org/wiki/"+key,"dataLicence":"CC0-1.0",
                "categories":set(),"countries":set(),"administrativeAreas":set(),"points":set(),
                "imageHints":set(),"labels":set()})
            r["categories"].add(category)
            r["countries"].add(COUNTRIES[nation[1]])
            r["points"].add((lat,lon));r["labels"].add(name)
            if value(b,"adminLabel"): r["administrativeAreas"].add(value(b,"adminLabel"))
            image = value(b,"image")
            if image and urllib.parse.urlsplit(image).hostname in ("commons.wikimedia.org","upload.wikimedia.org"):
                r["imageHints"].add(image)
    output=[]
    for key,r in sorted(records.items(),key=lambda x:int(x[0][1:])):
        points=sorted(r.pop("points"));r["coordinateOptions"]=[{"lat":a,"lon":b} for a,b in points]
        for field in ("categories","countries","administrativeAreas","imageHints","labels"):
            r[field]=sorted(r[field])
        r["name"]=r["labels"][0]
        flags=[]
        if len(points)!=1: flags.append("coordinate_conflict")
        if len(r["labels"])!=1: flags.append("label_conflict")
        if not r["administrativeAreas"]: flags.append("administrative_area_missing")
        if not r["imageHints"]: flags.append("photo_candidate_missing")
        if len(points)==1:
            r["lat"],r["lon"]=points[0]
            nearby=[d for d in existing if distance(r,d)<.35]
            exact=[d for d in existing if normal(r["name"])==normal(d["place"])]
            r["possibleExistingIds"]=sorted({d["id"] for d in nearby+exact})
            if r["possibleExistingIds"]: flags.append("possible_existing_duplicate")
        r["reviewFlags"]=flags
        r["status"]="review_required"
        r["photoStatus"]="unreviewed"
        r["accessStatus"]="unknown"
        r["overnightPermission"]="unknown"
        r["price"]=None
        output.append(r)
    # Flag same-name candidates near one another; do not silently merge entities.
    names=collections.defaultdict(list)
    for r in output: names[normal(r["name"])].append(r)
    for group in names.values():
        if len(group)>1:
            for r in group:
                r["sameNameCandidateIds"]=[x["id"] for x in group if x is not r]
                r["reviewFlags"].append("same_name_other_entity")
    return output,rejected


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--limit",type=int,default=350)
    p.add_argument("--categories",nargs="+",choices=CLASSES,default=list(CLASSES))
    args=p.parse_args()
    if not 1<=args.limit<=500:p.error("limit must be 1..500")
    out=ROOT/"evidence/destination-acquisition";out.mkdir(parents=True,exist_ok=True)
    batches,errors={},{}
    for category in dict.fromkeys(args.categories):
        start=time.monotonic()
        try:
            batches[category]=acquire(category,args.limit)
            print(category,len(batches[category]),"raw source rows",flush=True)
        except Exception as e:
            errors[category]=str(e);print(category,"unavailable:",e,flush=True)
            # On throttling or timeout, stop further requests rather than hammering.
            if getattr(e,"code",None)==429 or isinstance(e,TimeoutError):break
        # At least half a minute between query starts; no parallel traffic.
        if category!=list(dict.fromkeys(args.categories))[-1]:
            time.sleep(max(0,30-(time.monotonic()-start)))
    candidates,rejected=stage(batches,load_catalogue())
    report={"status":"candidate leads only; not a release",
        "checked":dt.datetime.now(dt.timezone.utc).isoformat(),
        "source":ENDPOINT,"licence":"https://creativecommons.org/publicdomain/zero/1.0/",
        "requestedCategories":list(dict.fromkeys(args.categories)),
        "sourceRows":{k:len(v) for k,v in batches.items()},"errors":errors,
        "uniqueCandidates":len(candidates),"rejected":rejected,
        "possibleExistingDuplicates":sum(bool(r.get("possibleExistingIds")) for r in candidates),
        "photoHints":sum(bool(r["imageHints"]) for r in candidates),
        "productionPromotions":0,"candidates":candidates}
    (out/"candidates.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({k:v for k,v in report.items() if k not in ("candidates","rejected")}),flush=True)
    if not candidates:raise SystemExit("No valid source candidates; do not publish")


if __name__=="__main__":main()
