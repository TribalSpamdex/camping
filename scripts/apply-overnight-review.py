"""Apply reviewed public facts by stable ID and rebuild both runtime companions.

Never reads personal history. Running twice must preserve the same bytes.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def apply_review():
    target = ROOT / 'overnight-verified.json'
    data = json.loads(target.read_text())
    review = json.loads((ROOT / 'scripts/overnight-review-1.1.49.json').read_text())
    assert review['schema'] == 1
    rows = {row['id']: row for row in data['stops']}
    assert len(rows) == len(data['stops']), 'Existing duplicate IDs'
    for patch in review['patches']:
        assert patch['id'] in rows, 'Unknown patch target'
        rows[patch['id']].update(patch)
    for row in review['records']:
        assert row['website'].startswith('https://') and row['locationSource'].startswith('https://')
        assert 49 <= row['lat'] <= 61 and -9 <= row['lon'] <= 3
        assert row['cost'] is None or row['cost'] > 0, 'No new free tariff inferred'
        assert row.get('coordinatePrecision') and row.get('accessNote')
        rows[row['id']] = row
    data['stops'] = list(rows.values())
    data['updated'] = max(row['checked'] for row in data['stops'])
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')
    (ROOT / 'overnight-verified.js').write_text('const ROAM_STOPS='+json.dumps(data, ensure_ascii=False, indent=2)+';\n')
    print(json.dumps({'records': len(rows), 'newReviewed': len(review['records']), 'updated': data['updated']}))


if __name__ == '__main__':
    apply_review()
