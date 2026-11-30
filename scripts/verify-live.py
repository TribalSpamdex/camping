"""Verify the public deployment byte-for-byte, including both data mirrors."""
import concurrent.futures
import datetime
import hashlib
import json
import subprocess
import tempfile
import time
from pathlib import Path

BASE = 'https://tribalspamdex.github.io/camping/'
FILES = ['index.html', 'sw.js', 'version.json', 'roam-engine.js', 'route-client.js',
         'vehicle-lookup.js', 'photo-data.js', 'overnight-verified.js',
         'overnight-open.json', 'vanstops-public.json']
if Path('overnight-stopovers.json').exists():
    FILES.append('overnight-stopovers.json')
version = json.loads(Path('version.json').read_text())['version']
commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()


def check(file):
    expected = Path(file).read_bytes()
    with tempfile.NamedTemporaryFile() as tmp:
        response = subprocess.run(['curl', '--silent', '--show-error', '--fail', '--location',
                                   '--max-time', '20', BASE+file+'?check='+commit, '-o', tmp.name],
                                  capture_output=True, text=True)
        live = Path(tmp.name).read_bytes()
    return {'file': file, 'httpSuccess': response.returncode == 0,
            'sha256': hashlib.sha256(live).hexdigest(),
            'expected': hashlib.sha256(expected).hexdigest(),
            'match': response.returncode == 0 and live == expected,
            **({'error': response.stderr.strip()[:200]} if response.returncode else {})}


for attempt in range(1, 7):
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(check, FILES))
    report = {'version': version, 'commit': commit, 'attempt': attempt,
              'checkedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(),
              'base': BASE, 'verified': all(x['match'] for x in results), 'files': results}
    Path('evidence').mkdir(exist_ok=True)
    Path('evidence/deployed-hashes.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps({'attempt': attempt, 'verified': report['verified'],
                      'mismatched': [x['file'] for x in results if not x['match']]}), flush=True)
    if report['verified']:
        break
    if attempt < 6:
        time.sleep(10)
else:
    raise SystemExit('Public deployment does not match this commit')
