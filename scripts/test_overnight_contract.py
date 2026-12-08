import copy
import datetime as dt
import unittest
from overnight_contract import validate


class SnapshotContractTests(unittest.TestCase):
    def setUp(self):
        self.data = {'updated': '2026-11-29T12:00:00Z', 'elements': [
            {'type': 'node', 'id': i+1, 'lat': 51.1, 'lon': -4.1, 'tags': {'overnight': 'yes'}} for i in range(1000)]}
        self.now = dt.datetime(2026, 11, 29, tzinfo=dt.timezone.utc)

    def check(self, data, previous=None):
        return validate(data, previous, self.now)

    def test_valid_same_count_update(self):
        newer = copy.deepcopy(self.data)
        newer['elements'][0]['tags']['overnight'] = 'no'
        self.assertIs(self.check(newer, self.data), newer)

    def test_shrink_is_rejected(self):
        old = copy.deepcopy(self.data)
        self.data['elements'] = self.data['elements'][:799]
        with self.assertRaisesRegex(ValueError, '20 percent'):
            self.check(self.data, old)

    def test_rollback_is_rejected(self):
        old = copy.deepcopy(self.data)
        self.data['updated'] = '2026-11-28T12:00:00Z'
        with self.assertRaisesRegex(ValueError, 'roll back'):
            self.check(self.data, old)

    def test_future_or_naive_timestamp(self):
        for stamp in ('2027-01-01T12:00:00Z', '2026-11-29T12:00:00', 'bad', None):
            self.data['updated'] = stamp
            with self.subTest(stamp=stamp), self.assertRaises(ValueError):
                self.check(self.data)

    def test_duplicates_are_rejected(self):
        self.data['elements'][1]['id'] = 1
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            self.check(self.data)

    def test_invalid_coordinates(self):
        for value in (True, None, float('nan'), float('inf'), 91, '51'):
            self.data['elements'][0]['lat'] = value
            with self.subTest(value=value), self.assertRaises(ValueError):
                self.check(self.data)

    def test_invalid_tags_and_identifiers(self):
        for tags in (None, [], {'fee': False}, {'price': 0}):
            self.data['elements'][0]['tags'] = tags
            with self.subTest(tags=tags), self.assertRaises(ValueError):
                self.check(self.data)

    def test_reject_error_page_or_wrong_shape(self):
        for data in ('<html>Error</html>', {}, {'updated': self.data['updated'], 'elements': []}):
            with self.subTest(data=data), self.assertRaises(ValueError):
                self.check(data)


if __name__ == '__main__':
    unittest.main()

class SecondarySourceTests(unittest.TestCase):
    def test_newer_facts_win_and_secondary_source_keeps_its_date(self):
        from overnight_contract import retain_catalogue_rows
        original = {'type':'node','id':1,'sourceUrl':'https://www.openstreetmap.org/node/1'}
        restricted = dict(original, id=2, sourceUrl='https://www.openstreetmap.org/node/2')
        updated = dict(original, id=3, sourceUrl='https://www.openstreetmap.org/node/3')
        review = {'additionalSnapshot':'2026-11-29', 'records':[
            {'id':f"osm-node-{r['id']}",'source':r['sourceUrl']} for r in [original, restricted, updated]]}
        previous = {'elements':[original,restricted,updated], 'additionalSources':[{'updated':'2026-11-29','recordsAdded':3}]}
        current = {'type':'node','id':3,'tags':{'fee':'yes'}}
        result = {'elements':[current]}
        retain_catalogue_rows(result,[dict(restricted,tags={'overnight':'no'}),current],previous,review)
        self.assertEqual(result['elements'],[current,original])
        self.assertEqual(result['additionalSources'],[{'updated':'2026-11-29','recordsAdded':1}])
