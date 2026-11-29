"""Fetch only the expressly published VanStops developer feed.

No geocoding, scraping, hidden fields, pricing or permission inference.
Source: https://vanstops.uk/vanstops-data-api-for-uk-campervan-site-data/
Data sourced from VanStops.uk – The UK’s trusted campervan stop directory.
"""
import json
import re
import urllib.request
from pathlib import Path

URL = 'https://vanstops.uk/wp-content/uploads/Stops/vanstops_ai_safe.json'
LIMIT = 4_000_000

def normalize(data):
    if not isinstance(data, list) or not 1 <= len(data) <= 10_000:
        raise ValueError('Invalid public feed')
    rows = {}
    for row in data:
        if not isinstance(row, dict):
            continue
        identifier = str(row.get('id', ''))
        name = row.get('name')
        if not re.fullmatch(r'\d{1,12}', identifier) or not isinstance(name, str) or not name.strip():
            continue
        link = 'https://vanstops.uk/map-of-uk-campervan-sites/?markerid=' + identifier
        if row.get('marker_link') != link:
            continue
        rows[identifier] = dict(id=identifier, name=name.strip()[:180],
                                region=str(row.get('region', ''))[:30], marker_link=link)
    if len(rows) < 100:
        raise ValueError('Unexpectedly sparse feed; retain existing snapshot')
    return list(rows.values())

def main():
    request = urllib.request.Request(URL, headers={'User-Agent': 'ROAM campervan planner / public developer feed'})
    with urllib.request.urlopen(request, timeout=30) as response:
        if not response.geturl().startswith('https://vanstops.uk/'):
            raise ValueError('Unexpected feed redirect')
        raw = response.read(LIMIT + 1)
    if len(raw) > LIMIT:
        raise ValueError('Feed exceeds size limit')
    rows = normalize(json.loads(raw))
    destination = Path('vanstops-public.json')
    temp = destination.with_suffix('.tmp')
    temp.write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    temp.replace(destination)
    print(f'{len(rows)} public directory entries; no location, price or overnight permission inferred')

if __name__ == '__main__':
    main()
