# ROAM: authority-first stopover discovery
Date: 2026-11-30. Baseline: V1.1.17, release commit f5453aadd44602c9d8a17aad72c692e4a31dc5fa. V1.1.18 reported as staged in prior conversation, not present on inspected default branch. This document does not alter runtime or release version.

## Change in acquisition strategy
Use an authority policy + location + restriction + tariff join, rather than one search per location. Maintain separate evidence dimensions for existence, official permission, fee, suitability, report recency and licence. Never count an unverified candidate as confirmed free. Distinguish roadside overnight rest from camping, including outdoor cooking/awnings.

## Scotland pilot
- Location inventory (OGL v3): https://www.gov.scot/publications/foi-202100267655/ (published 2022-02-23; warns bus stops and informal stopping points can be mislabeled; no warranty/usage rights).
- Authority permission: https://www.parliament.scot/-/media/files/committees/citizen-participation-and-public-petitions-committee/correspondence/2024/pe2191/pe2191_a.pdf (Scottish Government submission 2025-11-17, page 2; overnight parking on trunk-road lay-bys permitted subject to orders/signage).
- https://www.gov.scot/publications/foi-202400414667/ (2024; Transport Scotland describes no general parking-time restriction in lay-bys but identifies particular road restrictions).
- https://www.highland.gov.uk/download/downloads/id/23767/enjoying_the_highlands_in_your_motorhome_or_campervan.pdf (formal lay-by overnight rest inside vehicle, obey charges and local signs).
- Restrictions: https://www.transport.gov.scot/transport-network/roads/road-orders-and-records-of-determination/ ; request complete current geospatial exceptions, including temporary restrictions, from authority rather than assuming search results exhaustive.
- Prior session reports 3,174 source rows -> 1,694 candidates; staged dataset must be recovered or regenerated. Cross-match independent OSM formal parking/lay-by geometry and authority inventory, including road identity, direction and spatial ambiguity. Reject passing places, bus stops, emergency areas, verges, unsafe pull-ins, known closures, conflicting uses. Check current vehicle dimensions, hours, fee evidence and rule exceptions. Unresolved exceptions or fees remain conditional/unknown.
- Priority request to Transport Scotland: current machine-readable list of designated public trunk-road lay-bys (coordinates, direction, designation, geometry/dimensions, restrictions/orders, dates, any parking tariffs, closures and permitted overnight rest), ideally OGL; ask whether any formal lay-bys charge and for an exhaustive list of exceptions. No contact has been sent.

## England and Wales
- DfT digital TRO service: https://www.gov.uk/guidance/digital-traffic-regulation-orders-d-tro-service ; free data with registration; https://d-tro.dft.gov.uk/api-documentation/ ; bulk extract endpoint documented. No credentials yet; coverage and permissible use must be validated. 2026 regulations concern new/amended orders, not evidence of complete legacy coverage.
- National Highways open GIS: https://opendata.nationalhighways.co.uk/ ; validate formal lay-by source, not emergency refuge layer.
- Wales road orders: https://www.gov.wales/road-orders ; explicit overnight restrictions exist e.g. https://www.gov.wales/a483-trunk-road-llandovery-road-llanwrtyd-wells-powys-prohibition-waiting-order-2023 . Need separate authority rules, not Scotland extrapolation.
- Batch council/landowner permission and tariff rules against only locations actually covered by those orders. Request structured lists rather than individual sites. Use OGL/ODbL source layers with attribution and licence separation.
- Parallel authorised provider feed outreach from existing STOP_OVER_ACQUISITION.md. No automated extraction of proprietary listings, or copying private exports to GitHub. Build consented reports from actual stays and corrections.

## Classification contract
1. confirmed free: precise location, explicit applicable permission (site or authority scope), zero overnight tariff evidence, no applicable exclusion, current suitability.
2. reported free: explicit reported free stay, source and date, permission not independently confirmed, no known conflict. Clearly label.
3. conditional roadside rest: formal location and applicable general permission, site-specific restrictions/fee unverified; separate optional discovery layer, never strict free result or automatic itinerary.
4. unknown/potential: incomplete permission or location/type.
5. excluded: prohibition, fee, dangerous/inappropriate type or vehicle/time mismatch for the selected filters. Positive fee or mandatory purchase never meets strict free.
Restrictions override positive rules. No missing data -> inferred zero price. No stale or failed refresh overwrites healthy catalogue.

## Release acceptance
Recover staged V1.1.18, audit actual rows and dedupe. Pilot match 100 Scottish candidates against independent formal-location evidence and exception/fee evidence. Publish counts at each stage and sampled precision (not hypothetical counts); expand whole inventory only with passing tests. Prioritise Devon, Cornwall, Dorset/Jurassic Coast, Wales, Lake District and Scotland, measuring complete two-distinct-night free itineraries with realistic vehicle and distance constraints, not simply national pin count. Preserve all current stops, imports and user data; run regression and verify deployed assets before changing live version. No implementation, imported records, live test or provider permission is claimed by this document.
