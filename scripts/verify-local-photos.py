"""Verify every committed image byte and its relation to the pinned reviewed artifact."""
import hashlib
import base64
import json
import re
from pathlib import Path
from PIL import Image
from photo_inventory import ROOT, load_catalogue, inventory

def load(path):
    return json.loads((ROOT/path).read_text(encoding="utf-8"))

rows=load_catalogue()
records=load("photo-data.json")
review=load("evidence/photo-review/manifest.json")["destinations"]
approvals=load("scripts/photo-approvals.json")
cache=load("photos/cache-manifest.json")
licences=load("photos/licences.json")
report=inventory(rows,records)
assert report["mapped"]==len(rows) and report["missing"]==0
assert approvals["approvalStatus"]=="complete"
if approvals.get("additionalReviewArtifacts"):
    for item in approvals["additionalReviewArtifacts"]:
        for k in item["destinations"]:
            choice=approvals["approved"][k]
            candidate=next(c for c in review[k]["candidates"] if c["preview"]==choice["preview"])
            assert choice["sourceArtifact"]==candidate["acquisitionArtifact"]==item["artifact"]
            assert choice["sourceRun"]==candidate["acquisitionRun"]==item["run"]
            assert choice["originalPreview"]==candidate["originalPreview"]
            assert choice["previewSha256"]==candidate["previewSha256"]
            assert records[k]["precision"]=="place"
assert len(approvals["approved"]) >= (len(rows)*9+9)//10
assert set(records)==set(licences)
assets={}
for row in rows:
    k=row["id"]
    record=records[k]
    source=k if k in approvals["approved"] else approvals["representative"][k]
    choice=approvals["approved"][source]
    candidate=next(c for c in review[source]["candidates"] if c["preview"]==choice["preview"])
    assert record["sourceDestination"]==source
    assert record["subject"]==choice["subject"]
    assert record["precision"]==(choice["precision"] if source==k else "representative")
    assert record["reviewPreviewSha256"]==candidate["previewSha256"]
    assert hashlib.sha256((ROOT/"evidence/photo-review"/choice["preview"]).read_bytes()).hexdigest()==candidate["previewSha256"]
    for name in ("file","author","source","licence","licenceUrl","description"):
        assert record[name]==candidate[name], (k,name)
    assert record["reviewStatus"]==("approved" if source==k else "approved-representative")
    for name in ("assetId","subject","file","source","author","licence","licenceUrl","changes","card","detail"):
        assert licences[k][name]==record[name]
    for kind,limit in (("card",45*1024),("detail",140*1024)):
        a=record[kind]
        path=a["path"]
        assert re.fullmatch(r"photos/[0-9a-f]{24}-"+kind+r"\.webp",path)
        binary=ROOT/path
        data=binary.read_bytes()
        sha=hashlib.sha256(data).hexdigest()
        assert len(data)==a["bytes"]<=limit and sha==a["sha256"] and path[7:31]==sha[:24]
        with Image.open(binary) as im:
            im.load()
            assert im.format=="WEBP" and im.size==(a["width"],a["height"])
        assets[path]=a
assert {p.name for p in (ROOT/"photos").glob("*.webp")}=={Path(p).name for p in assets}
assert cache["assets"]=={p:v["bytes"] for p,v in assets.items()}
bundle_source=(ROOT/"photo-fallbacks.js").read_text()
bundle=json.loads(bundle_source.split("const ROAM_PHOTO_FALLBACKS=",1)[1].rstrip().removesuffix(";"))
assert set(bundle)==set(cache["essential"])
for name,data_url in bundle.items():
    assert data_url.startswith("data:image/webp;base64,")
    assert base64.b64decode(data_url.split(",",1)[1],validate=True)==(ROOT/name).read_bytes()
assert len(bundle_source.encode())<512*1024
assert all(records[k]["card"]["path"] in cache["essential"] and k in approvals["approved"] for k in cache["categories"].values())
card=sum(a["bytes"] for p,a in assets.items() if p.endswith("-card.webp"))
detail=sum(a["bytes"] for p,a in assets.items() if p.endswith("-detail.webp"))
assert card<=5*1024*1024 and detail<=15*1024*1024
report.update(visual_review_verified=True,binary_availability_verified=True,cardBytes=card,detailBytes=detail,assets=assets,reviewedRun=approvals["reviewedRun"],reviewedArtifact=approvals["reviewedArtifact"],representative_destinations=[k for k,v in records.items() if v["precision"]=="representative"])
(ROOT/"evidence/photo-release-audit.json").write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
print(json.dumps({k:report[k] for k in ("total","mapped","metadata_classifications","cardBytes","detailBytes")},indent=2))
