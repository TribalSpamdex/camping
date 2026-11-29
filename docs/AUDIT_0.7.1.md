# ROAM 0.7.1 independent audit and remediation

Baseline frontend: `2df019963920e5f673bc86c6baf0e391cae17460` (0.6.10).
Baseline backend: `5dc310d012735724c39ce34ac1c4cd27829d4ed7`.
The public frontend was confirmed to serve 0.6.10 before work began. The live Worker reported gateway version 1. Backend source names its Worker `canpervan-gateway`, which differs from the supplied deployed service; source edits must not be mistaken for a Worker deployment.

## Defects reproduced

- Complete-night filtering admitted OSM-only permission and unknown prices in ordinary modes. A browser search recommended Golden Cap with an incomplete cost subtotal and map-only suggestions.
- Driving estimates crossed the Bristol Channel. Barnstaple→Rhossili displayed about 45 miles; a live FOSSGIS request returned 181.4147 road miles and approximately 235.6 driving minutes.
- Timed notices rebuilt the whole page and detached a navigation control during interaction.
- Destination pictures were unrelated stock photographs. Automated Wikipedia matching alone also produced wrong candidates (Beer the drink, a Studland shop, an Isle of Skye flag). Those matches were rejected.
- Explicit overnight overrides could silently fall back to another stop.
- Greedy selection could consume the only free stop before a later free-only night.
- Vehicle lookup could offer adjacent years and overwrite corrected dimensions/MPG. The generic Alphard dimensions differ from Toyota's representative AS trim.
- Update installation could stall while holding several fetched shell responses. Sequential fetch-and-cache installation resolved the reproduced upgrade stall.
- The backend `/osm` validator treated absent latitude/longitude as zero. Source tests now cover missing/blank coordinates and noncacheable errors. These source fixes require a separate correctly targeted Worker deployment.

## Implemented work

Accommodation: all complete automatic plans require source-backed permission, known cost and compatible recorded conditions. Map-only and unresolved conditional records remain leads. A bounded multi-night search retains competing choices. Invalid explicit choices fail rather than silently changing the user's selection. Nightly and cumulative accommodation budgets remain enforced. A source-attributed manifest now has 16 council-backed records (previously four), plus nine quarantined Powys tariff leads. Only one unconditional source-confirmed free record is substantiated in this manifest; there is no claimed increase in verified free coverage.

Routing and plan edits: one sparse outbound road table is cached for seven days; fallback distances use the Severn crossing for relevant South West↔Wales journeys. Result distance filtering uses this distance function. Opening or editing a trip requests all itinerary road legs. Overnight and activity alternatives expand in their own boxes, trigger mileage/fuel/cost recomputation, validate complete-night/budget constraints and support Undo. Provisional daily departure/activity/arrival times are shown with explicit daylight/opening-hour/break limitations. Stop eligibility still uses estimated legs for many candidates, and approximate stop coordinates need refinement.

Fuel and costs: route-geometry station candidates and bounded purchase schedules expose uncovered refuelling and unknown station hours. Purchase litres/cash are distinct from fuel consumed. Fuel station alternatives appear inside the advisory stop. Manual fuel-price overrides remain selectable. Strict budget mode rejects unknown essential costs; normal results retain the explicit incomplete-subtotal distinction. Most destination parking/admission/toll prices still need research.

Photography: 41 reviewed place/locality mappings have author, source, licence and licence links. Real photographs are used without a random image fallback. Invalid mappings, missing images and failed loads produce a no-photo state. Image fetching does not block search. The reviewed contact sheet and all 40 initially downloaded reviewed URLs were inspected successfully; Rhossili reuses the already reviewed Rhossili beach file with its own exact-place association. Nine catalogue destinations remain without a reviewed photo. No generated destination picture is used.

Search and input: actual button/Enter handlers are guarded, invalid dates produce visible feedback, interrupted persisted searches recover from loading state, notices do not expire by destroying controls, date changes update only nightly controls, background weather refreshes avoid editing screens, and explicit search relaxation changes only its named constraint. Labels are associated with fields, touch disclosures have 44px minimum height, reduced-motion preferences are honoured, and the tested 393px itinerary has no horizontal overflow.

Vehicle and persistence: exact-year lookup removes automatic nearby-year substitutions, version-busts the upstream cache, corrects the representative 2003 Alphard 2.4 AS facts, records published 10–15 cycle economy separately from real-world MPG, corrects inconsistent drivetrain labels, stores the selected variant immediately and preserves manual dimension/MPG corrections. Toyota import guidance selects E5 pending specific E10 confirmation. The manufacturer correction does not establish the exact trim/build date of the user's vehicle.

Updates: every shell module is versioned, service-worker registration bypasses HTTP script cache, incomplete new shell installation is discarded without deleting the old shell, sequential installation completes before activation, the expected running version is checked after reload, and a visible restore-pre-update control retains a recovery copy of replaced data. Existing export/import is preserved. Installed PWA behaviour still needs physical iPhone acceptance.

## Executed evidence

- `node test-roam.cjs`: 39 named legacy logic/simulated-DOM cases, plus the separately reported vehicle/address/update/search assertions and asynchronous offline-search case.
- `node --test test-independent.cjs`: 25 independently added engine, constraint, fuel, provenance and asset cases.
- `node test-browser.cjs`: 29 actual Chromium interaction scenarios at 393×852, including complete two-night plans, in-box alternatives, Undo, keyboard search, address failure retention, vehicle correction persistence, a real 0.6.10→0.7.1 service-worker transition, offline new-shell boot, pre-update restore and deliberately failed installation recovery. External failure/lookup fixtures are identified in the test. These are not physical iPhone tests.
- Backend: 12 existing Python collector cases and eight new Worker contract cases.
- Live source smoke checks separately recorded: frontend/Worker health, national OSM snapshot (12,829 raw elements), fuel snapshot (8,166 stations), road table and dated photo URLs. The first postcode probe used a terminated postcode and correctly received 404; a current public town-centre postcode EX31 1DG returned 200. Live forecast accessibility was intermittent; a later full forecast request returned a valid 16-day response. Mocked browser forecasts are not claimed as real forecasts.

CI now runs independent tests and real browser scenarios. Local browser network restrictions prevented the local live-browser run from loading upstream forecasts/routing/photos; source contracts were checked separately and public-browser verification is required after publication.

A separate 16-search browser matrix records complete priced nights versus coverage gaps and invalid dates. See the downloadable evidence for the final outcome of each scenario; an empty state is not counted as a complete trip.

Public deployment verification of 0.7.0 exposed a saved-search migration defect: retained old result IDs could render before current eligibility checks. The 0.7.1 correction requires explicit rechecking of previous searches, retains their filters, and hides their old cards. A browser upgrade regression now covers this case.

## Limits and next work

This is a safety and reliability improvement, not completion of every product goal. Free-only/mixed free weekends can still have no complete legal plan. Winter Dorset campsite pricing, broader verified free coverage, exact entrance coordinates, candidate road-distance checks, booking availability, official severe warnings, real trail/opening-hour data and complete automatic costs remain unfinished. Routing is a car profile, not campervan-safe routing. Fuel stops are advisory and hours unverified. Saved trips remain primarily destination records rather than immutable itinerary snapshots. No physical iPhone test is claimed.

See the 67-item actionable [development backlog](DEVELOPMENT_BACKLOG.md), including dependencies, acceptance criteria and data/free-tier risks. Highest priorities are real accommodation coverage, road-feasible candidate selection and complete costs.
