"""Fail-closed destination catalogue inventory. No network or JavaScript execution."""
import ast
import json
import math
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PATTERN = re.compile(r"const\s+DEST\s*=\s*(\[[\s\S]*?\])\s*\.map\(\(d,i\)=>")
BASELINE = ROOT / "scripts/photo-destination-identities.json"


def parse_catalogue(source):
    matches = PATTERN.findall(source)
    if len(matches) != 1:
        raise ValueError("Expected exactly one DEST literal and ID mapping")
    rows = ast.literal_eval(matches[0])
    if not isinstance(rows, list) or not rows:
        raise ValueError("Empty or invalid DEST catalogue")
    result = []
    names = set()
    for i, row in enumerate(rows):
        if not isinstance(row, list) or len(row) != 7:
            raise ValueError(f"Invalid DEST row d{i}")
        name, county, lat, lon, tags, description, legacy = row
        if any(not isinstance(v, str) for v in (name, county, tags, description, legacy)):
            raise ValueError(f"Invalid text fields d{i}")
        if not name.strip() or not county.strip() or not tags.strip():
            raise ValueError(f"Empty identity d{i}")
        if type(lat) not in (int, float) or type(lon) not in (int, float):
            raise ValueError(f"Invalid coordinates d{i}")
        if not (math.isfinite(lat) and math.isfinite(lon) and -90 <= lat <= 90 and -180 <= lon <= 180):
            raise ValueError(f"Out-of-range coordinates d{i}")
        identity = (name.casefold().strip(), county.casefold().strip())
        if identity in names:
            raise ValueError(f"Duplicate destination identity d{i}: {name}")
        names.add(identity)
        result.append(dict(id=f"d{i}", place=name, county=county, lat=lat,
                           lon=lon, tags=tags.split(), description=description))
    return result


def load_catalogue(source=None, baseline=None):
    rows = parse_catalogue(source if source is not None else (ROOT / "index.html").read_text(encoding="utf-8"))
    baseline = baseline if baseline is not None else json.loads(BASELINE.read_text(encoding="utf-8"))
    if not baseline or len(rows) < len(baseline):
        raise ValueError("Catalogue rows dropped or baseline empty")
    for i, expected in enumerate(baseline):
        if expected["id"] != f"d{i}" or any(rows[i].get(k) != v for k, v in expected.items()):
            raise ValueError(f"Stable destination identity changed at d{i}; review explicitly")
    return rows


def inventory(rows, records):
    if not isinstance(records, dict):
        raise ValueError("Photo records must be keyed by destination ID")
    mapping = {row["id"]: row for row in rows}
    for key, photo in records.items():
        row = mapping.get(key)
        if not row or not isinstance(photo, dict):
            raise ValueError(f"Invalid or orphan photo record: {key}")
        if photo.get("place") != row["place"] or photo.get("county") != row["county"]:
            raise ValueError(f"Photo identity mismatch: {key}")
        if photo.get("precision") not in ("place", "locality", "representative"):
            raise ValueError(f"Invalid photo classification: {key}")
    counts = Counter(record["precision"] for record in records.values())
    missing = [row for row in rows if row["id"] not in records]
    return dict(total=len(rows), mapped=len(records), missing=len(missing),
                metadata_classifications={k: counts[k] for k in ("place", "locality", "representative")},
                visual_review_verified=False, binary_availability_verified=False,
                destinations=rows, missing_destinations=missing)


def main():
    rows = load_catalogue()
    records = json.loads((ROOT / "photo-data.json").read_text(encoding="utf-8"))
    report = inventory(rows, records)
    # Check that the separately shipped JavaScript metadata has not drifted.
    js = (ROOT / "photo-data.js").read_text(encoding="utf-8")
    match = re.search(r"const\s+ROAM_PHOTOS\s*=\s*(\{[\s\S]*\})\s*;\s*$", js)
    if not match or json.loads(match.group(1)) != records:
        raise ValueError("photo-data.js and photo-data.json disagree")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
