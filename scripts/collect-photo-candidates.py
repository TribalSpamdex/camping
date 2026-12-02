"""Collect licensed photograph candidates and review previews; NEVER publish photo-data."""
import argparse
import hashlib
import html
import io
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageOps, ImageDraw
from photo_inventory import ROOT, load_catalogue, inventory

UA = "ROAM/1.1.37 (https://github.com/TribalSpamdex/camping; open destination photography review)"
COMMONS = "commons.wikimedia.org"
WIKI = "en.wikipedia.org"
UPLOAD = "upload.wikimedia.org"
THUMB = "thumb.wikimedia.org"
MAX_BYTES = 8 * 1024 * 1024
Image.MAX_IMAGE_PIXELS = 30_000_000
ALIAS = {
    "Glencaple and the Nith Estuary": "Glencaple",
    "Boroughbridge and River Ure": "Boroughbridge",
    "Happisburgh Coast": "Happisburgh",
    "Byland Abbey countryside": "Byland Abbey",
    "Dover and Deal Coast": "White Cliffs of Dover",
    "Bibury and Coln Valley": "Bibury",
    "Balintore and the Seaboard villages": "Balintore, Easter Ross",
    "Lynton & Lynmouth": "Lynton and Lynmouth",
    "St Ives": "St Ives, Cornwall",
    "Beer": "Beer, Devon",
    "Tintagel Coast": "Tintagel",
    "Bedruthan Steps": "Carnewas and Bedruthan Steps",
    "Studland Bay": "Studland",
    "Rhossili Bay": "Rhossili",
    "Brecon Beacons": "Brecon Beacons",
    "Four Waterfalls Walk": "Sgwd yr Eira",
    "Pembrokeshire Coast": "Pembrokeshire Coast National Park",
    "Newborough Beach": "Newborough Warren",
    "Cairngorms": "Cairngorms National Park",
    "Glencoe": "Glen Coe",
    "Morton Lochs, Tentsmuir": "Tentsmuir National Nature Reserve",
    "St Cyrus NNR main": "St Cyrus National Nature Reserve",
    "Burn O’Vat": "Burn O'Vat",
    "Forvie": "Forvie National Nature Reserve",
    "Rydal and Grasmere": "Rydal Water",
    "Monsal Trail and Chee Dale": "Monsal Trail",
    "Wooler and the Cheviots": "Cheviot Hills",
    "Harlech Coast": "Harlech",
    "Newport, Pembrokeshire": "Newport, Pembrokeshire",
}
SCENIC = {
    "d3": "Lynmouth harbour",
    "d4": "Clovelly harbour",
    "d5": "Dartmoor Haytor",
    "d7": "Salcombe estuary",
    "d9": "Beer beach Devon",
    "d19": "Studland beach Dorset",
    "d25": "Sgwd yr Eira waterfall",
    "d31": "Barmouth estuary beach",
    "d32": "Betws-y-Coed river bridge",
    "d36": "Porlock Weir harbour",
    "d38": "Forest of Dean woodland",
    "d40": "River Wye valley Tintern",
    "d41": "Cotswold Water Park lake",
    "d42": "Malvern Hills Worcestershire Beacon",
    "d47": "Glencoe Three Sisters",
    "d49": "Skye Quiraing landscape",
    "d51": "Morton Lochs Tentsmuir",
    "d58": "Padstow harbour",
    "d63": "Exmouth beach estuary",
    "d64": "Budleigh Salterton beach",
    "d66": "Tarr Steps bridge",
    "d72": "Glencaple Nith estuary",
    "d77": "North York Moors heather landscape",
    "d84": "Holkham beach Norfolk",
    "d85": "Happisburgh beach cliffs",
    "d87": "Llyn Gwynant lake",
    "d91": "Northumberland National Park Cheviot landscape",
    "d94": "Dedham Vale river Stour photograph",
    "d98": "Harlech beach dunes",
    "d103": "Newport Pembrokeshire estuary beach",
}
LICENCE = re.compile(r"^(CC BY(?:-SA)? (?:1\.0|2\.0|2\.5|3\.0|4\.0)|CC0|CC0 1\.0|Public domain)$")
INFO = "url|size|mime|extmetadata"


def safe_url(url, host):
    parsed = urllib.parse.urlsplit(url)
    return parsed.scheme == "https" and parsed.netloc == host and not parsed.username


def request(url, host, limit, accept):
    if not safe_url(url, host):
        raise ValueError("Unexpected URL host or scheme")
    for attempt in range(3):
        time.sleep(0.4)
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": accept})
            with urllib.request.urlopen(req, timeout=25) as response:
                if not safe_url(response.geturl(), host):
                    raise ValueError("Unexpected redirect")
                body = response.read(limit + 1)
                if len(body) > limit:
                    raise ValueError("Response exceeds byte limit")
                return body, response.headers.get_content_type()
        except (urllib.error.URLError, TimeoutError) as error:
            if isinstance(error, urllib.error.HTTPError) and error.code not in (429, 500, 502, 503, 504):
                raise
            if attempt == 2:
                raise
            time.sleep(2 ** (attempt + 1))
    raise RuntimeError("Exhausted network retry")


def api(host, **params):
    url = "https://" + host + "/w/api.php?" + urllib.parse.urlencode(
        dict(format="json", formatversion=2, maxlag=5, **params))
    for attempt in range(3):
        body, _ = request(url, host, 4 * 1024 * 1024, "application/json")
        data = json.loads(body)
        if "error" not in data:
            return data.get("query", {})
        if data["error"].get("code") != "maxlag" or attempt == 2:
            raise ValueError(str(data["error"]))
        time.sleep(2 ** (attempt + 1))
    raise RuntimeError("Exhausted API retry")


def clean(value):
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", value or "")).split())


def metadata(page):
    info = page.get("imageinfo", [{}])[0]
    meta = info.get("extmetadata", {})
    get = lambda key: clean(meta.get(key, {}).get("value", ""))
    title = page.get("title", "")
    licence, author, licence_url = get("LicenseShortName"), get("Artist"), get("LicenseUrl")
    if not LICENCE.fullmatch(licence) or not author or author.lower() in ("unknown", "not known"):
        raise ValueError("Missing or ambiguous author or reusable licence")
    if licence == "Public domain" and not licence_url:
        licence_url = "https://creativecommons.org/publicdomain/mark/1.0/"
    if not safe_url(licence_url, "creativecommons.org"):
        raise ValueError("Missing or unsupported licence URL")
    source, image_url = info.get("descriptionurl", ""), info.get("thumburl", "")
    if not title.startswith("File:") or not safe_url(source, COMMONS) or not (safe_url(image_url, UPLOAD) or safe_url(image_url, THUMB)):
        raise ValueError("Unexpected source or thumbnail URL")
    if info.get("mime") not in ("image/jpeg", "image/png", "image/webp"):
        raise ValueError("Unsupported non-raster or non-photographic file format")
    if min(info.get("width", 0), info.get("height", 0)) < 300:
        raise ValueError("Insufficient source dimensions")
    return dict(file=title, source=source, url=image_url, author=author,
                licence=licence, licenceUrl=licence_url, description=get("ImageDescription"),
                sourceWidth=info["width"], sourceHeight=info["height"])


def file_page(file):
    title = file if file.startswith("File:") else "File:" + file
    return api(COMMONS, action="query", titles=title, redirects=1, prop="imageinfo",
               iiprop=INFO, iiurlwidth=960).get("pages", [])


def candidates(row, existing, scenic=False):
    name, county = row["place"], row["county"]
    article = ALIAS.get(name, name)
    found, errors = [], []
    def add(pages, method):
        for page in pages:
            try:
                candidate = metadata(page)
                candidate["method"] = method
                if not any(x["file"] == candidate["file"] for x in found):
                    found.append(candidate)
            except Exception as error:
                errors.append(dict(method=method, file=page.get("title", ""), reason=str(error)))
    def try_query(method, func):
        try:
            add(func(), method)
        except Exception as error:
            errors.append(dict(method=method, reason=str(error)))
    if scenic:
        query = SCENIC[row["id"]]
        for q in (query, '"'+query.split(" ")[0]+'" '+ " ".join(query.split(" ")[1:])):
            try_query("scenic search: "+q, lambda: api(COMMONS, action="query", generator="search", gsrsearch=q, gsrnamespace=6, gsrlimit=12, prop="imageinfo", iiprop=INFO, iiurlwidth=960).get("pages", []))
        try_query("nearby geographic search", lambda: api(COMMONS, action="query", generator="geosearch", ggscoord=f'{row["lat"]}|{row["lon"]}', ggsradius=10000, ggsnamespace=6, ggslimit=15, prop="imageinfo", iiprop=INFO, iiurlwidth=960).get("pages", []))
        return found[:12], errors
    if existing:
        try_query("existing record", lambda: file_page(existing["file"]))
    try:
        pages = api(WIKI, action="query", titles=article, redirects=1,
                    prop="pageimages|pageprops", piprop="name", ppprop="disambiguation").get("pages", [])
        for page in pages:
            if page.get("pageimage") and "disambiguation" not in page.get("pageprops", {}):
                try_query("article lead: " + page["title"], lambda: file_page(page["pageimage"]))
    except Exception as error:
        errors.append(dict(method="article lead", reason=str(error)))
    for query in ('"' + name + '" ' + county, '"' + article + '"', '"' + article.split(",")[0] + '" ' + county, '"' + article.split(",")[0] + '"'):
        try_query("Commons text search: " + query,
                  lambda: api(COMMONS, action="query", generator="search", gsrsearch=query,
                              gsrnamespace=6, gsrlimit=6, prop="imageinfo",
                              iiprop=INFO, iiurlwidth=960).get("pages", []))
        if len(found) >= 4:
            break
    return found[:6], errors


def preview(candidate, directory, number):
    url = candidate["url"]
    host = THUMB if safe_url(url, THUMB) else UPLOAD
    data, mime = request(url, host, MAX_BYTES, "image/*")
    if mime not in ("image/jpeg", "image/png", "image/webp"):
        raise ValueError("Unexpected thumbnail content type: " + mime)
    with Image.open(io.BytesIO(data)) as image:
        image.verify()
    with Image.open(io.BytesIO(data)) as image:
        image = ImageOps.exif_transpose(image).convert("RGB")
        if min(image.size) < 150:
            raise ValueError("Thumbnail is too small")
        image.thumbnail((960, 960), Image.Resampling.LANCZOS)
        candidate["previewWidth"], candidate["previewHeight"] = image.size
        filename = number + ".webp"
        path = directory / filename
        image.save(path, "WEBP", quality=82)
    candidate["preview"] = "previews/" + filename
    candidate["previewSha256"] = hashlib.sha256(path.read_bytes()).hexdigest()
    candidate["downloadSha256"] = hashlib.sha256(data).hexdigest()
    candidate["reviewStatus"] = "unreviewed"


def contact_sheets(manifest, output):
    entries = [(row, candidate) for row in manifest["destinations"].values()
               for candidate in row["candidates"]]
    for offset in range(0, len(entries), 12):
        sheet = Image.new("RGB", (1080, 4 * 284), "#161c24")
        draw = ImageDraw.Draw(sheet)
        for index, (row, candidate) in enumerate(entries[offset:offset + 12]):
            x, y = (index % 3) * 360, (index // 3) * 284
            with Image.open(output / candidate["preview"]) as photo:
                fitted = ImageOps.contain(photo, (348, 224))
                sheet.paste(fitted, (x + (360 - fitted.width) // 2, y + 4))
            draw.text((x + 6, y + 232), row["id"] + " " + row["place"][:44], fill="white")
            draw.text((x + 6, y + 248), candidate["preview"].split("/")[-1], fill="#b5d4ff")
            draw.text((x + 6, y + 264), candidate["licence"], fill="#dddddd")
        sheet.save(output / f"contact-sheet-{offset // 12 + 1:03d}.jpg", quality=88)


def write_json(path, data):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", default="evidence/photo-review")
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--scenic", action="store_true")
    args = parser.parse_args()
    output = ROOT / args.output
    directory = output / "previews"
    directory.mkdir(parents=True, exist_ok=True)
    rows = load_catalogue()
    records = json.loads((ROOT / "photo-data.json").read_text(encoding="utf-8"))
    audit = inventory(rows, records)
    write_json(output / "inventory.json", audit)
    path = output / "manifest.json"
    manifest = json.loads(path.read_text()) if path.exists() else {
        "status": "unreviewed candidates only; not a release",
        "destinations": {}, "baselineCount": len(rows)}
    for row in (rows[:args.limit] if args.limit else rows):
        key = row["id"]
        if args.scenic and key not in SCENIC:
            continue
        existing = manifest["destinations"].get(key)
        if not args.scenic and existing and existing["place"] == row["place"] and existing["county"] == row["county"]:
            if existing["candidates"] and all(
                (output / c["preview"]).is_file()
                and hashlib.sha256((output / c["preview"]).read_bytes()).hexdigest() == c["previewSha256"]
                for c in existing["candidates"]):
                continue
        found, errors = candidates(row, records.get(key), args.scenic)
        good = list(existing["candidates"]) if args.scenic and existing else []
        original_count = len(good)
        for candidate in found:
            try:
                if any(c["file"] == candidate["file"] for c in good):
                    continue
                preview(candidate, directory, f"{key}-{len(good) + 1}")
                good.append(candidate)
            except Exception as error:
                errors.append(dict(file=candidate["file"], reason=str(error)))
            if len(good) >= original_count + (4 if args.scenic else 3):
                break
        manifest["destinations"][key] = dict(id=key, place=row["place"], county=row["county"],
                                            candidates=good, rejected=(existing.get("rejected", []) if args.scenic and existing else []) + errors)
        write_json(path, manifest)
        print(key, row["place"], len(good), "unreviewed candidates", flush=True)
    contact_sheets(manifest, output)
    covered = sum(bool(x["candidates"]) for x in manifest["destinations"].values())
    print(f"{covered}/{len(rows)} destinations with downloaded review candidates; no photos approved")
    if covered != len(rows) and not args.limit:
        raise SystemExit("Incomplete acquisition: review report and continue; do not release")


if __name__ == "__main__":
    main()
