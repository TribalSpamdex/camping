# Destination catalogue and activity references

V1.1.53 retains the original 114 stable destination IDs and appends 2,191 named scenic locations (2,305 total). New locations are map-reported scenery, not reviewed trailheads, parking places or overnight permissions. Their 1,096 beaches, 547 waterfalls and 548 scenic viewpoints were selected from the existing UK OpenStreetMap snapshot dated 29 November 2026. Names and coordinates refer to OSM features; area geometry centres can be approximate. No path distance, walking time, price, legal access or facilities are inferred from a point.

`activity-details.json` is the downloadable reference database; `activity-data.js` is its offline browser mirror. `scripts/destination-expansion.json` records each new OSM identity, source URL, mapped coordinate precision, administrative area, country and road-area assignment. Source data is already distributed in `uk-catalogue/tiles/`. A named route's figures apply only to that route; planned visit allowance stays independently editable.

## OpenStreetMap

© OpenStreetMap contributors, ODbL 1.0: https://www.openstreetmap.org/copyright . The new destination inventory and its OSM-derived fields are available under ODbL 1.0. The independently sourced official guide references and application code are separate. Each record links directly to its source OSM feature. Existing photographs are unchanged; related fallback photos are labelled representative and retain their credits. No new place-specific photograph has been claimed.

## Geographic classification

Administrative boundaries originate from Martin Chorley's UK-GeoJSON repository: https://github.com/martinjc/UK-GeoJSON . Boundary licence: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ . Contains Ordnance Survey data © Crown copyright and database right [2014], supplied under the OS OpenData Licence. Boundary classification is an approximate geographic aid, not a statement about current council boundaries. English districts are grouped to familiar county names where explicitly mapped; otherwise the administrative area name is retained.

`destination-land.js` is a simplified boundary derivative for detecting separate land areas. The major Great Britain landmass and explicitly bridged Skye, Anglesey, Holy Island, Hayling and Portsea areas share a driving group. Other islands and Northern Ireland require a local departure area; ROAM does not invent ferry mileage, sailing times or fares. It is not a road accessibility or vehicle suitability guarantee.

## Rebuilding

Use Python 3 with Shapely 2.1.2, an unmodified checkout of UK-GeoJSON, and the checked-in national OSM snapshot:

```
python scripts/build-destination-expansion.py /path/to/UK-GeoJSON
node --test scripts/test-destination-expansion.cjs scripts/test-activity-details.cjs
```

The builder reconstructs the append-only expansion from the immutable first 114 rows. Stable ordering is by OSM feature ID. The import excludes empty/generic labels, explicitly restricted access, duplicate names, near-duplicate points and records without a defensible UK area assignment. It does not claim to cover every UK attraction or establish that a destination is currently visitable.
