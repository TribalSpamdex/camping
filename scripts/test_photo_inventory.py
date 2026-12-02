"""Run with: python3 -m unittest discover -s scripts -p test_photo_inventory.py"""
import unittest
from photo_inventory import parse_catalogue, load_catalogue, inventory

SOURCE = """const DEST=[
['A','Devon',51,-4,'coast walk','A description',''],
["B","Cornwall",50,-5,"beach","B description",""]
].map((d,i)=>({id:'d'+i}));"""
BASE = [{"id":"d0","place":"A","county":"Devon","lat":51,"lon":-4},
        {"id":"d1","place":"B","county":"Cornwall","lat":50,"lon":-5}]


class PhotoInventoryTests(unittest.TestCase):
    def test_mixed_quotes(self):
        self.assertEqual([r["id"] for r in load_catalogue(SOURCE, BASE)], ["d0", "d1"])

    def test_changed_identity_rejected(self):
        with self.assertRaises(ValueError):
            load_catalogue(SOURCE.replace('"B"', '"C"'), BASE)

    def test_dropped_row_rejected(self):
        with self.assertRaises(ValueError):
            load_catalogue(SOURCE.replace('["B","Cornwall",50,-5,"beach","B description",""]', ''), BASE)

    def test_duplicate_rejected(self):
        with self.assertRaises(ValueError):
            parse_catalogue(SOURCE.replace('"B","Cornwall"', '"A","Devon"'))

    def test_code_not_executed(self):
        with self.assertRaises((ValueError, SyntaxError)):
            parse_catalogue(SOURCE.replace('"B description"', '__import__("os").getcwd()'))

    def test_metadata_mismatch_rejected(self):
        with self.assertRaises(ValueError):
            inventory(parse_catalogue(SOURCE), {"d1":{"place":"A","county":"Devon","precision":"place"}})

    def test_orphan_rejected(self):
        with self.assertRaises(ValueError):
            inventory(parse_catalogue(SOURCE), {"d3":{"place":"B","county":"Cornwall","precision":"place"}})

    def test_coverage_is_not_visual_review(self):
        report = inventory(parse_catalogue(SOURCE), {"d1":{"place":"B","county":"Cornwall","precision":"place"}})
        self.assertEqual(report["missing"], 1)
        self.assertFalse(report["visual_review_verified"])
        self.assertFalse(report["binary_availability_verified"])


if __name__ == "__main__":
    unittest.main()
