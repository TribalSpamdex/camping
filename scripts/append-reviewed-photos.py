"""Append reviewed photographs to a previously verified release, preserving old bytes.

The new approved previews are pinned by artifact, file title and hash.
Previous records are anchored to the exact verified main commit, not re-encoded.
"""
import argparse
import base64
import hashlib
import importlib.util
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
from PIL import Image
from photo_inventory import ROOT, load_catalogue, inventory
spec=importlib.util.spec_from_file_location("builder",Path(__file__).with_name("build-local-photos.py"))
builder=importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)

def read(path):return json.loads((ROOT/path).read_text(encoding="utf-8"))
def old_bytes(commit,path):
    return subprocess.check_output(["git","show",f"{commit}:{path}"],cwd=ROOT)
def old_json(commit,path):return json.loads(old_bytes(commit,path))

def run(baseline,directory):
    rows=load_catalogue()
    rowmap={r["id"]:r for r in rows}
    old=old_json(baseline,"photo-data.json")
    current=read("photo-data.json")
    assert all(current.get(k)==v for k,v in old.items()),"Existing photo metadata changed"
    base_ids=old_json(baseline,"scripts/photo-destination-identities.json")
    assert all(all(rows[i][k]==v for k,v in r.items()) for i,r in enumerate(base_ids))
    assert len(old)==len(base_ids)
    choices=read("scripts/scenic-photo-approvals.json")
    assert (choices["run"],choices["artifact"])==(46891645812,15609362595)
    approved=choices["approved"]
    assert set(approved)==set(rowmap)-set(old)
    assert len(approved)==10
    manifest=json.loads((directory/"manifest.json").read_text())
    access=json.loads((directory/"reviewed-access.json").read_text())
    assert access["productionPromotions"]==0 and access["run"]==46886612112 and access["artifact"]==15606157504
    reviewed={r["proposedId"]:r for r in access["rows"]}
    assert set(reviewed)==set(approved)
    records=dict(old)
    existing_approvals=old_json(baseline,"scripts/photo-approvals.json")
    previous_cache=old_json(baseline,"photos/cache-manifest.json")
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        out=Path(tmp)
        for k,choice in approved.items():
            row=rowmap[k];r=reviewed[k]
            assert all(row[f]==r[f] for f in ("place","county","lat","lon","tags","description"))
            assert r["price"] is None and r["overnight"] in ("prohibited","unknown")
            entry=manifest["destinations"][k]
            assert entry["place"]==row["place"] and entry["county"]==row["county"]
            matches=[c for c in entry["candidates"] if c["preview"]==choice["preview"]]
            assert len(matches)==1
            candidate=matches[0]
            assert candidate["file"]==choice["file"] and candidate["previewSha256"]==choice["previewSha256"]
            assert choice["precision"]=="place"
            records[k]=builder.approved_record(row,candidate,choice,directory,out)
            existing_approvals["approved"][k]={**choice,"sourceArtifact":choices["artifact"],
                "sourceRun":choices["run"],"originalPreview":choice["preview"]}
        existing_approvals.setdefault("additionalReviewArtifacts",[]).append(
            {"run":choices["run"],"artifact":choices["artifact"],"destinations":list(approved),"reviewDate":choices["reviewDate"]})
        assets={v[k]["path"]:v[k] for v in records.values() for k in ("card","detail")}
        old_assets=set(previous_cache["assets"])
        for path,a in assets.items():
            assert re.fullmatch(r"photos/[0-9a-f]{24}-(card|detail)\.webp",path)
            binary=ROOT/path if path in old_assets else out/Path(path).name
            data=binary.read_bytes()
            sha=hashlib.sha256(data).hexdigest()
            assert sha==a["sha256"] and path[7:31]==sha[:24] and len(data)==a["bytes"]
            assert len(data)<=(45*1024 if path.endswith("-card.webp") else 140*1024)
            if path in old_assets:assert data==old_bytes(baseline,path)
            with Image.open(binary) as im:
                im.load();assert im.format=="WEBP" and im.size==(a["width"],a["height"])
        assert old_assets.issubset(assets)
        card=sum(v["bytes"] for p,v in assets.items() if p.endswith("-card.webp"))
        detail=sum(v["bytes"] for p,v in assets.items() if p.endswith("-detail.webp"))
        assert card<=5*1024*1024 and detail<=15*1024*1024
        cache={**previous_cache,"assets":{k:v["bytes"] for k,v in assets.items()}}
        bundle=old_bytes(baseline,"photo-fallbacks.js")
        assert (ROOT/"photo-fallbacks.js").read_bytes()==bundle
        embedded=json.loads(bundle.decode().split("const ROAM_PHOTO_FALLBACKS=",1)[1].rstrip().removesuffix(";"))
        assert set(embedded)==set(cache["essential"])
        for name,value in embedded.items():
            assert base64.b64decode(value.split(",",1)[1],validate=True)==(ROOT/name).read_bytes()
        report=inventory(rows,records)
        assert report["missing"]==0 and all(v["precision"]=="place" for v in records.values())
        for path in out.glob("*.webp"):
            target=ROOT/"photos"/path.name
            if target.exists():assert target.read_bytes()==path.read_bytes()
            else:shutil.copy2(path,target)
        assert {p.name for p in (ROOT/"photos").glob("*.webp")}=={Path(p).name for p in assets}
        builder.write_json(ROOT/"photo-data.json",records)
        (ROOT/"photo-data.js").write_text("// Generated reviewed local photographs. Rights per asset.\nconst ROAM_PHOTOS="+json.dumps(records,ensure_ascii=False)+";\n",encoding="utf-8")
        builder.write_json(ROOT/"photos/cache-manifest.json",cache)
        builder.write_json(ROOT/"photos/licences.json",{k:{f:v[f] for f in ("assetId","subject","file","source","author","licence","licenceUrl","changes","card","detail")} for k,v in records.items()})
        builder.write_json(ROOT/"scripts/photo-approvals.json",existing_approvals)
        builder.write_json(ROOT/"scripts/photo-destination-identities.json",[{k:r[k] for k in ("id","place","county","lat","lon")} for r in rows])
        report.update(visual_review_verified=True,binary_availability_verified=True,baseline=baseline,
            reviewedRun=choices["run"],reviewedArtifact=choices["artifact"],newRecords=len(approved),cardBytes=card,detailBytes=detail)
        builder.write_json(ROOT/"evidence/photo-increment-audit.json",report)
        print(json.dumps({k:report[k] for k in ("total","mapped","newRecords","metadata_classifications","cardBytes","detailBytes")}))
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("--baseline",required=True);p.add_argument("--review-directory",default="evidence/destination-visit-review");a=p.parse_args()
    run(a.baseline,ROOT/a.review_directory)
