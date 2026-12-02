"""Build reviewed local photographic assets from a pinned acquisition artifact.

No photo is auto-approved. Approval choices specify the artifact, preview path,
actual subject and relationship. The release audit fails below the approved
coverage threshold. The source preview hash is checked before generating assets.
"""
import argparse
import hashlib
import json
import re
import shutil
import tempfile
from pathlib import Path
from PIL import Image, ImageOps
from photo_inventory import ROOT, load_catalogue, inventory

FALLBACKS = {"beach":"d13","coast":"d18","waterfall":"d6","forest":"d59",
             "mountain":"d53","moor":"d76","lake":"d43","countryside":"d89",
             "gorge":"d34","wildlife":"d73","viewpoint":"d24","walk":"d81"}
MAX_CARD_BYTES = 45 * 1024
MAX_DETAIL_BYTES = 140 * 1024
PATH_RE = re.compile(r"^photos/[0-9a-f]{24}-(card|detail)\.webp$")
PREVIEW_RE = re.compile(r"^previews/d[0-9]+-[1-9][0-9]*\.webp$")
LICENCE_RE = re.compile(r"^(CC BY(?:-SA)? (?:1\.0|2\.0|2\.5|3\.0|4\.0)|CC0|CC0 1\.0|Public domain)$")


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def write_json(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def image_variant(photo, out, kind, limit):
    # Preserve aspect ratio: no upscaling or destructive crops.
    image = photo.copy()
    image.thumbnail((360, 270) if kind == "card" else (800, 600), Image.Resampling.LANCZOS)
    tmp = out / ("temporary-" + kind + ".webp")
    for quality in (84, 78, 72, 66, 60, 54, 48):
        image.save(tmp, format="WEBP", quality=quality, method=6)
        if tmp.stat().st_size <= limit:
            break
    if tmp.stat().st_size > limit:
        raise ValueError("Image cannot fit the byte budget")
    sha = digest(tmp)
    name = sha[:24] + "-" + kind + ".webp"
    dest = out / name
    tmp.replace(dest)
    with Image.open(dest) as decoded:
        decoded.load()
        if decoded.format != "WEBP" or decoded.size != image.size:
            raise ValueError("Invalid encoded image")
    return {"path":"photos/" + name, "width":image.width, "height":image.height,
            "bytes":dest.stat().st_size, "sha256":sha}


def approved_record(row, candidate, selection, directory, out):
    preview = selection["preview"]
    if not PREVIEW_RE.fullmatch(preview) or not preview.startswith("previews/" + row["id"] + "-"):
        raise ValueError("Unsafe or mismatched review preview")
    if candidate.get("preview") != preview or candidate.get("reviewStatus") != "unreviewed":
        raise ValueError("Candidate/approval mismatch")
    path = directory / preview
    if digest(path) != candidate.get("previewSha256"):
        raise ValueError("Review preview hash mismatch")
    for key in ("file","source","author","licence","licenceUrl"):
        if not isinstance(candidate.get(key), str) or not candidate[key].strip():
            raise ValueError("Incomplete provenance: " + key)
    if not candidate["source"].startswith("https://commons.wikimedia.org/") or not candidate["licenceUrl"].startswith("https://creativecommons.org/") or not LICENCE_RE.fullmatch(candidate["licence"]):
        raise ValueError("Unsupported licence or source")
    if "fair use" in candidate.get("description","").lower():
        raise ValueError("Conflicting licence description")
    subject = selection["subject"].strip()
    precision = selection["precision"]
    if not subject or precision not in ("place","locality"):
        raise ValueError("Invalid visual approval")
    with Image.open(path) as original:
        original.load()
        if original.format != "WEBP" or min(original.size) < 150:
            raise ValueError("Invalid reviewed preview")
        photo = original.convert("RGB")
    card = image_variant(photo, out, "card", MAX_CARD_BYTES)
    detail = image_variant(photo, out, "detail", MAX_DETAIL_BYTES)
    record = {k:candidate[k] for k in ("file","source","author","licence","licenceUrl","description")}
    record.update(id=row["id"], place=row["place"], county=row["county"],
        subject=subject, association=subject, alt=subject, precision=precision,
        assetId="asset-"+candidate["previewSha256"][:24], sourceDestination=row["id"],
        tags=row["tags"], lat=row["lat"], lon=row["lon"], card=card, detail=detail,
        checked="2026-12-02", reviewPreviewSha256=candidate["previewSha256"],
        changes="Resized and re-encoded to WebP; display may crop.",
        reviewStatus="approved")
    return record


def score(row, source):
    tags = set(row["tags"]) - {"walk","quiet","nationaltrust"}
    overlap = len(tags.intersection(source["tags"]))
    return (overlap, row["county"] == source["county"],
            -(row["lat"]-source["lat"])**2-(row["lon"]-source["lon"])**2)


def build(directory, approval_path, output):
    rows = load_catalogue()
    manifest = json.loads((directory / "manifest.json").read_text())
    approval = json.loads(approval_path.read_text())
    if approval.get("approvalStatus") != "complete":
        raise ValueError("Visual review is not marked complete")
    if not set(approval["approved"]).issubset({r["id"] for r in rows}):
        raise ValueError("Unknown destination in approvals")
    if len(approval["approved"]) < (len(rows)*9+9)//10:
        raise ValueError("Less than 90% place or locality approvals")
    records = {}
    output.mkdir(parents=True, exist_ok=True)
    for row in rows:
        key = row["id"]
        selection = approval["approved"].get(key)
        if not selection:
            continue
        review = manifest["destinations"][key]
        if review["place"] != row["place"] or review["county"] != row["county"]:
            raise ValueError("Review destination identity mismatch")
        matched = [c for c in review["candidates"] if c["preview"] == selection["preview"]]
        if len(matched) != 1:
            raise ValueError("Missing approved candidate")
        records[key] = approved_record(row, matched[0], selection, directory, output)
    for row in rows:
        if row["id"] in records:
            continue
        # Explicit approval of each representative mapping. No random substitutes.
        target = approval.get("representative", {}).get(row["id"])
        if not target or target not in approval["approved"]:
            raise ValueError("Missing reviewed representative choice " + row["id"])
        source = records[target]
        if score(row, source)[0] == 0:
            raise ValueError("Representative category mismatch")
        records[row["id"]] = dict(source, id=row["id"], place=row["place"], county=row["county"],
             precision="representative", association=source["subject"], reviewStatus="approved-representative")
    report = inventory(rows, records)
    report["visual_review_verified"] = True
    report["binary_availability_verified"] = True
    report["representative_destinations"] = [k for k,v in records.items() if v["precision"]=="representative"]
    report["reviewedArtifact"] = approval["reviewedArtifact"]
    report["reviewedRun"] = approval["reviewedRun"]
    report["rejected_candidates"] = [
        {"destination":k,"file":c["file"],"reason":"not chosen in visual review"}
        for k,v in manifest["destinations"].items() for c in v["candidates"]
        if c["preview"] != approval["approved"].get(k,{}).get("preview")]
    report["acquisition_rejections"] = {k:v["rejected"] for k,v in manifest["destinations"].items() if v["rejected"]}
    # Each physical file counted once.
    assets = {v[k]["path"]:v[k] for v in records.values() for k in ("card","detail")}
    card_bytes = sum(a["bytes"] for path,a in assets.items() if path.endswith("-card.webp"))
    detail_bytes = sum(a["bytes"] for path,a in assets.items() if path.endswith("-detail.webp"))
    if card_bytes > 5*1024*1024 or detail_bytes > 15*1024*1024:
        raise ValueError("Catalogue exceeds image budget")
    report.update(cardBytes=card_bytes, detailBytes=detail_bytes, assets=assets)
    if not all(k in approval["approved"] for k in FALLBACKS.values()):
        raise ValueError("Fallback category lacks an independently approved source")
    fallback_paths = sorted({records[k]["card"]["path"] for k in FALLBACKS.values()})
    cache = {"assets":{k:v["bytes"] for k,v in assets.items()}, "essential":fallback_paths,
             "categories":FALLBACKS}
    write_json(output / "cache-manifest.json",cache)
    write_json(output / "licences.json", {k:{f:v[f] for f in ("assetId","subject","file","source","author","licence","licenceUrl","changes","card","detail")} for k,v in records.items()})
    return records, report


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--review-directory", default="evidence/photo-review")
    parser.add_argument("--approvals", default="scripts/photo-approvals.json")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        out = Path(tmp)/"photos"
        records,report = build(ROOT/args.review_directory,ROOT/args.approvals,out)
        target = ROOT/"photos"
        target.mkdir(exist_ok=True)
        for asset in out.iterdir():
            shutil.copy2(asset,target/asset.name)
        # Remove stale generated binaries only after the complete reviewed build succeeds.
        for old in target.glob("*.webp"):
            if "photos/"+old.name not in report["assets"]:
                old.unlink()
        write_json(ROOT/"photo-data.json",records)
        (ROOT/"photo-data.js").write_text("// Generated reviewed local photographs. Rights per asset.\nconst ROAM_PHOTOS="+json.dumps(records,ensure_ascii=False)+";\n",encoding="utf-8")
        (ROOT/"evidence").mkdir(exist_ok=True)
        write_json(ROOT/"evidence/photo-release-audit.json",report)
        print(json.dumps({k:v for k,v in report.items() if k in ("total","mapped","missing","metadata_classifications","cardBytes","detailBytes","reviewedArtifact")},indent=2))


if __name__ == "__main__":
    main()
