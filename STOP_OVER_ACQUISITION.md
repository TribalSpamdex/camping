# ROAM bulk stopover acquisition — decision record, 2026-11-30

## Baseline
Staged V1.1.17 has 177 curated records (31 source-backed free, 114 reported free, 32 other). These are catalogue counts, not universal vehicle/date compatibility. The 490-entry VanStops feed supplies names and links, not GPS or tariffs. The national explicit OSM snapshot contains 37 records; overnight-stopovers.json contains 40, only one tagged fee=no. Do not inflate free counts using generic parking.

## Acquisition order
1. **Licensed provider feed**: request a free, attributed UK-only export or read API containing ID, coordinates, category, current overnight charge, permission basis and last confirmation. First contact VanStops (existing authorised feed), then StopOffs (community free stops), Campercation and Camperisles. No partnership or full-coordinate permission is established yet.
2. **Open-data harvest**: OSM (ODbL, keep a separate attributed layer), council/land-manager published orders and tariffs, open-government parking/rest-area records only as candidates until overnight permission and charge are established. Geographical existence is not permission. Use per-authority rule application to named locations rather than one search per car park.
3. **User-authorised private imports**: existing Settings/Stops file import accepts GPX, KML, CSV, JSON, 2,500 per batch and 5,000 stored locally. Do not upload private exports into public GitHub. Use only provider-authorised exports; do not assume export implies redistribution permission.
4. **Community reports**: add owner/traveller contributions with permission to reuse, evidence date and corrections. Distinguish explicit zero price reports from unspecified price.
5. **Live discovery fallback**: link to provider search for destination and route when no compatible result exists; never imply the external directory was integrated or that a candidate is booked.

## Source register
- https://vanstops.uk/vanstops-data-api-for-uk-campervan-site-data/ — explicitly permits existing public feed with attribution; GPS withheld. Full feed requires permission.
- https://stopoffs.com/ — free UK community map; hello@stopoffs.com; bulk permission not established.
- https://www.campercation.com/ — public search, not a licensed bulk feed.
- https://camperisles.com/en/about/ — starts from OSM, with independent corrections; reuse original OSM data under ODbL, not their editorial additions.
- https://www.searchforsites.co.uk/download.php — KML/CSV/OV2 export requires subscription; public reuse not established.
- https://wildcamping.co.uk/ — member POI downloads; public reuse not established.
- https://www.openstreetmap.org/copyright — ODbL.
- https://nationalhighways.co.uk/our-contribution/innovation-and-technology/digital-data-and-technology/open-data-services/ — open geospatial data; validate individual dataset licence, access and restrictions.
- https://www.legislation.gov.uk/uksi/1997/3032/regulation/16 — systematic extraction of protected database contents may infringe database right.

## Acceptance criteria
- Obtain an authorised source with coordinates and explicit category or price, not just names.
- Import a sample of at least 100 records before full bulk ingestion; verify licence, coordinates, category, duplicate handling, restricted sites, positive fees and missing costs.
- Keep source-specific IDs and attribution; never promote unknown overnight permission to confirmed.
- Preserve existing verified catalogue and user data; do not overwrite a healthy snapshot after a failed or sparse refresh.
- Test 300 distinct free records (source-backed plus clearly labelled reported), then regional route coverage; target 1,000 only when supported. No target guarantees without source coverage.
- Strict free excludes paid, mandatory purchase, membership-only and price-unknown options; optional donation shown transparently. No generic parking automatically placed into itinerary.
- Check Dorset/Jurassic Coast, Devon, Cornwall, Pembrokeshire, North Wales, Lake District and Scotland using realistic vehicle settings and distinct consecutive night stops. Record tested outcomes and deficits.
- Release only after integrated browser tests and live-version verification. No new records or runtime change is claimed by this decision record.

## Provider request
ROAM is a zero-running-cost campervan itinerary planner. We would like to link back to your original listings and credit your service, rather than reproduce reviews, descriptions or photos. Is there an authorised free UK export or read-only API with names, coordinates, stopover categories, overnight tariffs and update dates? Please confirm whether those fields may be displayed and cached in a public, non-commercial planner, with attribution, links and your preferred refresh limits.
