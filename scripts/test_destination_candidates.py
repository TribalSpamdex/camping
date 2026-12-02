import unittest
from collect_destination_candidates import query, stage, normal
def binding(q="Q123",name="Test Beach",point="Point(-4 51)",country="Q145",admin="Devon",image="https://commons.wikimedia.org/wiki/File:Test.jpg"):
    return {k:{"value":v} for k,v in dict(item="http://www.wikidata.org/entity/"+q,label=name,coord=point,country="http://www.wikidata.org/entity/"+country,adminLabel=admin,image=image).items()}
class TestStage(unittest.TestCase):
    def test_query_bounded(self):
        self.assertIn("wd:Q40080",query("beach",350))
        with self.assertRaises(ValueError):query("beach",501)
        with self.assertRaises(KeyError):query("unknown",10)
    def test_dedupe_and_no_permissions(self):
        rows,_=stage({"beach":[binding(),binding()],"bay":[binding()]},[])
        self.assertEqual(len(rows),1)
        self.assertEqual(rows[0]["categories"],["bay","beach"])
        self.assertEqual(rows[0]["status"],"review_required")
        self.assertEqual(rows[0]["overnightPermission"],"unknown")
        self.assertIsNone(rows[0]["price"])
        self.assertEqual(rows[0]["photoStatus"],"unreviewed")
    def test_coordinate_conflict(self):
        rows,_=stage({"beach":[binding(),binding(point="Point(-4.1 51)") ]},[])
        self.assertIn("coordinate_conflict",rows[0]["reviewFlags"])
        self.assertNotIn("lat",rows[0])
    def test_wrong_country_bounds(self):
        rows,rejected=stage({"beach":[binding(country="Q142"),binding(point="Point(0 0)")]},[])
        self.assertEqual(len(rows),0);self.assertEqual(len(rejected),2)
    def test_existing_duplicate(self):
        rows,_=stage({"beach":[binding()]},[{"id":"d1","place":"Test Beach","lat":51,"lon":-4}])
        self.assertEqual(rows[0]["possibleExistingIds"],["d1"])
    def test_same_name_different_entities(self):
        rows,_=stage({"beach":[binding(),binding(q="Q124",point="Point(-5 52)")]},[])
        self.assertEqual(len(rows),2)
        self.assertTrue(all("same_name_other_entity" in r["reviewFlags"] for r in rows))
    def test_untrusted_image_ignored(self):
        rows,_=stage({"beach":[binding(image="https://example.com/image.jpg")]},[])
        self.assertEqual(rows[0]["imageHints"],[])
        self.assertIn("photo_candidate_missing",rows[0]["reviewFlags"])
    def test_normalisation(self):self.assertEqual(normal("Lŷn!"),"lyn")
if __name__=="__main__":unittest.main()
