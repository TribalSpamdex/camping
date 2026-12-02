import unittest
from unittest.mock import patch
from collect_photo_gaps import targets, queries, collect, collector


def row(n, name):
    return dict(id=f"d{n}", place=name, county="Devon", lat=51, lon=-4)


def record(r, precision):
    return dict(place=r["place"], county=r["county"], precision=precision)


class GapTests(unittest.TestCase):
    def setUp(self):
        self.rows = [row(0, "Woolacombe"), row(1, "A"), row(2, "B"), row(3, "C")]
        self.records = {"d0": record(self.rows[0], "locality"),
                        "d1": record(self.rows[1], "representative"),
                        "d2": record(self.rows[2], "place")}

    def test_prioritises_gaps(self):
        self.assertEqual([r["id"] for r in targets(self.rows, self.records)],
                         ["d3", "d1", "d0"])

    def test_explicit_selection(self):
        self.assertEqual([r["id"] for r in targets(self.rows, self.records, ["d2"])],
                         ["d2"])

    def test_unknown_id(self):
        with self.assertRaises(ValueError):
            targets(self.rows, self.records, ["d99"])

    def test_wrong_identity(self):
        self.records["d0"]["place"] = "Not Woolacombe"
        with self.assertRaises(ValueError):
            targets(self.rows, self.records)

    def test_geograph_and_exact_queries(self):
        q = queries(self.rows[0])
        self.assertTrue(any("geograph.org.uk" in value for _, value in q))
        self.assertIn(("Scenic subject", "Woolacombe beach"), q)

    def test_balanced_dedup_and_current_exclusion(self):
        def api(host, **kw):
            if kw["generator"] == "geosearch":
                return {"pages": [{"title": "geo", "coordinates": [{"lat": 51, "lon": -4}]}]}
            return {"pages": [{"title": "old"}, {"title": "same"}, {"title": "other"}]}
        with patch.object(collector, "api", side_effect=api), \
             patch.object(collector, "metadata", side_effect=lambda p: {"file": p["title"]}):
            results, errors = collect(self.rows[0], {"file": "old"})
        self.assertEqual([x["file"] for x in results], ["same", "geo", "other"])
        self.assertEqual(results[1]["sourceCoordinates"], [{"lat": 51, "lon": -4}])
        self.assertEqual(errors, [])

    def test_provider_failure_is_evidence(self):
        with patch.object(collector, "api", side_effect=RuntimeError("timeout")):
            results, errors = collect(self.rows[0], {})
        self.assertEqual(results, [])
        self.assertEqual(len(errors), 5)
        self.assertTrue(all("timeout" in e["reason"] for e in errors))


if __name__ == "__main__":
    unittest.main()
