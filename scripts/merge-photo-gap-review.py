"""Merge explicitly reviewed gap photographs into a pinned baseline review.

The original artifact remains intact; only three explicitly selected and
hash-verified preview files are appended. No automatic approval.
"""
import hashlib
import json
import shutil
from pathlib import Path
from photo_inventory import ROOT, load_catalogue

BASELINE_ARTIFACT = 15592619988
BASELINE_RUN = 46863163682
GAP_ARTIFACT = 15602299103
GAP_RUN = 46879927501
CHOICES = {
    "d0": {"preview": "previews/d0-3.webp",
           "sha": "688761ff79f0604fb72b9b10e40a1753ec7f5f4ba6cec9528e5f2fb863abc05d",
           "file": "File:Woolacombe beach-2.jpg",
           "subject": "Woolacombe beach and the North Devon coastline"},
    "d87": {"preview": "previews/d87-1.webp",
            "sha": "bb32b913a9422b98b120ba1d20787ca8b1c6a069bd46bd92d1f963e30b69bd7f",
            "file": "File:Llyn Gwynant - geograph.org.uk - 1941908.jpg",
            "subject": "Llyn Gwynant reflecting the surrounding mountains"},
    "d91": {"preview": "previews/d91-3.webp",
            "sha": "748cd070ce46a3237deacc11d61c62d3d8cf21b01432e9fc2b2b04cd92e388ab",
            "file": "File:Saddlers Knowe - geograph.org.uk - 95113.jpg",
            "subject": "Saddlers Knowe in the Otterburn Ranges, Northumberland National Park"},
}


def load(p):
    return json.loads(p.read_text(encoding="utf-8"))


def write(p, data):
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")


def main():
    base = ROOT / "evidence/photo-review"
    gap = ROOT / "evidence/photo-gap-review"
    approvals_path = ROOT / "scripts/photo-approvals.json"
    approvals = load(approvals_path)
    if (approvals["reviewedArtifact"], approvals["reviewedRun"]) != (BASELINE_ARTIFACT, BASELINE_RUN):
        raise ValueError("Unexpected baseline approval artifact")
    if approvals.get("additionalReviewArtifacts"):
        raise ValueError("Gap review already merged; use a pristine baseline")
    manifest = load(base / "manifest.json")
    additions = load(gap / "manifest.json")
    records = load(ROOT / "photo-data.json")
    rows = {r["id"]: r for r in load_catalogue()}
    pending = []
    # Validate every selection before modifying any baseline files.
    for key, choice in CHOICES.items():
        row, record = rows[key], records[key]
        old, new = manifest["destinations"][key], additions["destinations"][key]
        for candidate_row in (old, new):
            if any(candidate_row[k] != row[k] for k in ("id", "place", "county")):
                raise ValueError("Destination identity mismatch: " + key)
        if record["precision"] not in ("locality", "representative"):
            raise ValueError("Unexpected existing precision: " + key)
        if new["previousFile"] != record["file"]:
            raise ValueError("Acquisition baseline mismatch: " + key)
        matches = [c for c in new["candidates"] if c["preview"] == choice["preview"]]
        if len(matches) != 1:
            raise ValueError("Missing selected preview: " + key)
        c = dict(matches[0])
        source = gap / choice["preview"]
        if (c["file"] != choice["file"] or c["previewSha256"] != choice["sha"]
                or hashlib.sha256(source.read_bytes()).hexdigest() != choice["sha"]
                or c["reviewStatus"] != "unreviewed"):
            raise ValueError("Review evidence mismatch: " + key)
        if any(x["file"] == c["file"] for x in old["candidates"]):
            # Prior acquisition may include the same file, but the new preview
            # has its own verified bytes. Preserve both provenance records.
            pass
        used = {x["preview"] for x in old["candidates"]}
        n = 1
        while f"previews/{key}-{n}.webp" in used or (base / f"previews/{key}-{n}.webp").exists():
            n += 1
        dest = f"previews/{key}-{n}.webp"
        c["preview"] = dest
        c["acquisitionArtifact"] = GAP_ARTIFACT
        c["acquisitionRun"] = GAP_RUN
        c["originalPreview"] = choice["preview"]
        pending.append((key, old, c, source, dest, choice))
    for key, old, c, source, dest, choice in pending:
        shutil.copyfile(source, base / dest)
        old["candidates"].append(c)
        approvals["approved"][key] = {
            "preview": dest, "subject": choice["subject"], "precision": "place",
            "sourceArtifact": GAP_ARTIFACT, "sourceRun": GAP_RUN,
            "originalPreview": choice["preview"], "previewSha256": choice["sha"]}
        approvals["representative"].pop(key, None)
    approvals["additionalReviewArtifacts"] = [{"run": GAP_RUN, "artifact": GAP_ARTIFACT,
        "destinations": list(CHOICES), "reviewDate": "2026-12-02"}]
    manifest["additionalReviewArtifacts"] = approvals["additionalReviewArtifacts"]
    write(base / "manifest.json", manifest)
    write(approvals_path, approvals)
    print("Merged three explicitly reviewed, hash-verified replacements")


if __name__ == "__main__":
    main()
