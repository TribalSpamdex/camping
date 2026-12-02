"""Deterministic recovery bundle from the reviewed, content-hashed essential card assets."""
import base64
import hashlib
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
def build():
    m=json.loads((ROOT/"photos/cache-manifest.json").read_text())
    bundle={}
    for name in sorted(m["essential"]):
        data=(ROOT/name).read_bytes()
        assert len(data)==m["assets"][name] and hashlib.sha256(data).hexdigest().startswith(name[7:31])
        bundle[name]="data:image/webp;base64,"+base64.b64encode(data).decode("ascii")
    return "// Generated essential recovery photos; attribution from photo-data.js.\nconst ROAM_PHOTO_FALLBACKS="+json.dumps(bundle,separators=(",",":"))+";\n"
if __name__=="__main__":
    (ROOT/"photo-fallbacks.js").write_text(build(),encoding="utf-8")
