"""Convert the Transport Scotland OGL inventory into separately labelled roadside-rest leads."""
import json, math, sys
from collections import Counter
from pathlib import Path
from openpyxl import load_workbook
from pyproj import Transformer

SOURCE = "https://www.gov.scot/publications/foi-202100267655/"
POLICY = "https://www.highland.gov.uk/downloads/file/2307/enjoying-the-highlands-in-your-motorhome-or-campervan-english"
HEADERS = ["Road Name","Section Code","Item","Item Type","Start Metres","End Metres","Easting","Northing","Rmms Xsp","Asset Owner","Layby Type","Surface","Width"]
def convert(rows):
    t = Transformer.from_crs(27700,4326,always_xy=True)
    result, seen, counts = [], set(), Counter()
    for row in rows:
        if not any(v is not None for v in row): continue
        counts["sourceRows"] += 1
        road,section,item,kind,start,end,easting,northing,side,owner,typ,surface,width = row
        typ=str(typ or "").strip().upper()
        if kind!="LAYBY" or owner!="SCOTTISH MINISTERS" or typ not in ("TYPE A","TYPE A WITH TAPER","TYPE B"):
            counts["notSelectedType"] += 1; continue
        if not isinstance(road,str) or not road.startswith("A") or not road[1:].isdigit():
            counts["notARoad"] += 1; continue
        try:
            length=float(end)-float(start); width=float(width); lon,lat=t.transform(float(easting),float(northing))
        except (ValueError,TypeError,OverflowError):
            counts["missingDimensionsOrCoordinates"] += 1; continue
        if not all(map(math.isfinite,(length,width,lat,lon))) or not (54.5<=lat<=59.5 and -8.5<=lon<=-0.5):
            counts["badCoordinates"] += 1; continue
        if width<3 or length<20:
            counts["narrowOrShort"] += 1; continue
        key=(road,round(lat,4),round(lon,4),str(side))
        if key in seen:
            counts["duplicates"] += 1; continue
        seen.add(key)
        result.append(dict(id="ts-layby-"+str(item)+"-"+str(section).replace("/","-"), name=road+" formal roadside lay-by",road=road,lat=round(lat,5),lon=round(lon,5),width=width,length=length,side=str(side or ""),design=typ,surface=str(surface or ""),cost=None,overnightStatus="conditional_rest_lead",sourceDate="2022-01-18",source=SOURCE,policy=POLICY))
    assert len({x["id"] for x in result})==len(result),"Duplicate IDs"
    counts["selected"]=len(result)
    assert counts["sourceRows"]==sum(v for k,v in counts.items() if k!="sourceRows")
    return result,dict(counts)

def main():
    w=load_workbook(sys.argv[1],read_only=True,data_only=True)
    rows=w.active.iter_rows(values_only=True)
    assert list(next(rows))==HEADERS,"Source schema changed"
    result,counts=convert(rows)
    assert 3000<=counts["sourceRows"]<=4000 and len(result)>=100,"Unexpected sparse source"
    assert all(x["cost"] is None and x["overnightStatus"]=="conditional_rest_lead" for x in result)
    data={"schema":1,"source":SOURCE,"licence":"Open Government Licence v3.0","attribution":"Contains public sector information licensed under the Open Government Licence v3.0; Transport Scotland, Crown copyright.","sourceDate":"2022-01-18","policy":POLICY,"warning":"Historical asset inventory, not a current overnight permission or tariff register. Verify the actual lay-by, road access, restrictions, signs and price. Never use passing places, bus stops, emergency bays or unsuitable parking. Rest inside vehicle only.","audit":counts,"records":result}
    Path(sys.argv[2]).write_text(json.dumps(data,separators=(",",":"))+"\n")
    print(json.dumps(counts,indent=2))
if __name__=="__main__":main()
