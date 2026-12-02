"""Acquire better open photographs for missing/approximate destinations, never publish.

Geograph photographs are obtained via Wikimedia Commons with per-file licence
metadata. Search coordinates are evidence for review, not proof of subject.
"""
import argparse
import importlib.util
import json
from pathlib import Path
from photo_inventory import ROOT, load_catalogue, inventory

spec = importlib.util.spec_from_file_location(
    "roam_photo_collector", Path(__file__).with_name("collect-photo-candidates.py"))
collector = importlib.util.module_from_spec(spec)
spec.loader.exec_module(collector)

SCENES = {
    "Woolacombe": "Woolacombe beach",
    "Llyn Gwynant": "Llyn Gwynant lake",
    "Northumberland National Park": "Northumberland National Park landscape",
}
ORDER = {"missing": 0, "representative": 1, "locality": 2, "place": 3}


def targets(rows, records, ids=None):
    """Missing first, then representative, then nearby; no accidental full refresh."""
    inventory(rows, records)
    if ids is not None:
        unknown = set(ids) - {r["id"] for r in rows}
        if unknown:
            raise ValueError("Unknown destination IDs: " + ", ".join(sorted(unknown)))
    selected = [r for r in rows if (
        r["id"] in ids if ids is not None
        else records.get(r["id"], {}).get("precision", "missing") != "place")]
    return sorted(selected, key=lambda r: (
        ORDER[records.get(r["id"], {}).get("precision", "missing")],
        int(r["id"][1:])))


def queries(row):
    name, county = row["place"], row["county"]
    scene = SCENES.get(name, name)
    return [
        ("Geograph via Commons", '"' + name + '" geograph.org.uk ' + county),
        ("Exact destination", '"' + name + '" ' + county),
        ("Scenic subject", scene),
        ("Geograph broad", '"' + name + '" geograph.org.uk'),
    ]


def collect(row, previous):
    """Balanced results from different searches, deduplicated by actual file."""
    batches, rejected = [], []
    common = dict(action="query", prop="imageinfo|coordinates",
                  iiprop=collector.INFO, iiurlwidth=960)
    methods = [(method, dict(generator="search", gsrsearch=query,
                gsrnamespace=6, gsrlimit=8)) for method, query in queries(row)]
    methods.append(("Geographic proximity (review required)",
                    dict(generator="geosearch", ggscoord=f'{row["lat"]}|{row["lon"]}',
                         ggsradius=5000, ggsnamespace=6, ggslimit=12)))
    for method, params in methods:
        batch = []
        try:
            pages = collector.api(collector.COMMONS, **common, **params).get("pages", [])
            for page in pages:
                try:
                    c = collector.metadata(page)
                    c["method"] = method
                    c["sourceCoordinates"] = [
                        {"lat": p.get("lat"), "lon": p.get("lon")}
                        for p in page.get("coordinates", [])]
                    if c["file"] != previous.get("file"):
                        batch.append(c)
                except Exception as error:
                    rejected.append({"method": method, "file": page.get("title", ""),
                                     "reason": str(error)})
        except Exception as error:
            rejected.append({"method": method, "reason": str(error)})
        batches.append(batch)
    results, seen = [], set()
    for i in range(max(map(len, batches), default=0)):
        for batch in batches:
            if i < len(batch):
                c = batch[i]
                if c["file"] not in seen:
                    results.append(c)
                    seen.add(c["file"])
    return results, rejected


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ids", nargs="+", help="Explicit stable destination IDs")
    parser.add_argument("--limit", type=int, default=12)
    parser.add_argument("--output", default="evidence/photo-gap-review")
    args = parser.parse_args()
    if not 1 <= args.limit <= 30:
        parser.error("--limit must be 1..30")
    output = (ROOT / args.output).resolve()
    if not output.is_relative_to((ROOT / "evidence").resolve()):
        parser.error("review output must be within evidence")
    if output == (ROOT / "evidence/photo-review").resolve():
        parser.error("cannot overwrite the baseline approval artifact")
    previews = output / "previews"
    previews.mkdir(parents=True, exist_ok=True)
    rows = load_catalogue()
    records = json.loads((ROOT / "photo-data.json").read_text(encoding="utf-8"))
    selected = targets(rows, records, args.ids)
    manifest = {"status": "unreviewed candidates only; not a release",
                "totalDestinations": len(rows), "pendingTargets": len(selected),
                "destinations": {}}
    for row in selected[:args.limit]:
        key = row["id"]
        previous = records.get(key, {})
        candidates, rejected = collect(row, previous)
        good = []
        for candidate in candidates:
            try:
                collector.preview(candidate, previews, f'{key}-{len(good)+1}')
                good.append(candidate)
            except Exception as error:
                rejected.append({"file": candidate["file"], "reason": str(error)})
            if len(good) >= 6:
                break
        manifest["destinations"][key] = {
            "id": key, "place": row["place"], "county": row["county"],
            "lat": row["lat"], "lon": row["lon"],
            "previousPrecision": previous.get("precision", "missing"),
            "previousFile": previous.get("file"),
            "candidates": good, "rejected": rejected}
        collector.write_json(output / "manifest.json", manifest)
        print(key, row["place"], len(good), "unreviewed alternatives", flush=True)
    collector.write_json(output / "manifest.json", manifest)
    collector.contact_sheets(manifest, output)
    covered = sum(bool(r["candidates"]) for r in manifest["destinations"].values())
    print(f"{covered}/{len(manifest['destinations'])} targets with candidates; "
          f"{len(selected)} total gaps; no production changes or automatic approvals")
    if covered != len(manifest["destinations"]):
        raise SystemExit("Incomplete acquisition; inspect rejected evidence")


if __name__ == "__main__":
    main()
