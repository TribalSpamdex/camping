"""Reject broken open-data refreshes before replacing the last good snapshot."""
import datetime as dt
import math


def stamp(value):
    if not isinstance(value, str):
        raise ValueError('Missing snapshot timestamp')
    try:
        result = dt.datetime.fromisoformat(value.replace('Z', '+00:00'))
    except (TypeError, ValueError) as exc:
        raise ValueError('Invalid snapshot timestamp') from exc
    if result.tzinfo is None:
        raise ValueError('Snapshot timestamp must include timezone')
    return result


def validate(data, previous=None, now=None):
    if not isinstance(data, dict) or not isinstance(data.get('elements'), list):
        raise ValueError('Invalid snapshot shape')
    updated = stamp(data.get('updated'))
    now = now or dt.datetime.now(dt.timezone.utc)
    if updated > now + dt.timedelta(days=1):
        raise ValueError('Snapshot timestamp is in the future')
    if not 500 <= len(data['elements']) <= 200000:
        raise ValueError('Snapshot record count outside permitted range')
    seen = set()
    for row in data['elements']:
        if not isinstance(row, dict) or row.get('type') not in ('node', 'way', 'relation'):
            raise ValueError('Invalid map object')
        ident = row.get('id')
        if isinstance(ident, bool) or not isinstance(ident, int) or ident <= 0:
            raise ValueError('Invalid map identifier')
        key = (row['type'], ident)
        if key in seen:
            raise ValueError('Duplicate map identifier')
        seen.add(key)
        lat, lon = row.get('lat'), row.get('lon')
        if any(isinstance(n, bool) or not isinstance(n, (int, float)) or not math.isfinite(n) for n in (lat, lon)) or not (49 <= lat <= 61 and -9 <= lon <= 3):
            raise ValueError('Invalid UK coordinates')
        tags = row.get('tags')
        if not isinstance(tags, dict) or any(not isinstance(k, str) or not isinstance(v, str) for k, v in tags.items()):
            raise ValueError('Invalid map tag contract')
    if previous:
        if updated < stamp(previous.get('updated')):
            raise ValueError('Older snapshot would roll back current data')
        if len(data['elements']) < len(previous['elements']) * .8:
            raise ValueError('Snapshot lost over 20 percent of records; review required')
    return data
