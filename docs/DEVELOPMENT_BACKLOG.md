# ROAM development backlog

## Reconciliation at V1.1.48

The original audit below is historical, not a current completion ledger. V1.1.45–47 added multi-stop touring, preserved route snapshots, Skip/Head home/Undo, a tested release/deployed-file gate and meaningful first-night progress. V1.1.48 adds daylight-aware suggested visit slots, editable allowances, arrival/return conflicts, per-activity weather fit and user-selected nearby weather alternatives. Timing notes persist in newly saved journeys and offline copies. R03 is partly addressed: no after-dusk allowance is represented as ready, but terrain horizons, measured trail durations, opening hours and live warnings remain unimplemented. D02 is partly addressed with transparent heuristics rather than calibrated safety thresholds. R04, A06/A10/A12, D01/D03 and physical iPhone acceptance remain open.

Next priorities: broader usable overnight coverage with entrance/facility facts; sourced seasonal/opening hours and trail durations; weather-provider/route live checks; iPhone update, responsiveness and private-history confirmation.


Based on the 29 November 2026 source audit and executed tests. These are future tasks, not claims of completed functionality. Effort: S small, M medium, L large, XL architectural. Priorities reflect correctness and useful trip coverage.

Next ten actions: A01, A02, A03, A06, R01, F06, A07, Q01, Q02, Q03.

Suggested batches: (1) A01–A08 plus F06/F07; (2) R01–R09 plus F01–F04; (3) D01–D09 plus U01/U02; (4) remaining learning, accessibility and operational work.

## Accommodation and evidence

### A01 — Free coverage near Barnstaple remains insufficient
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Free coverage near Barnstaple remains insufficient.
- Proposed implementation: Verify the adopted Powys policy and site-specific signs for the nine quarantined records; attach dated permission and tariff sources.
- User benefit / acceptance: At least two distinct reachable free stays complete a genuine weekend; no draft-only approval.
- Dependencies: Source access.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A02 — Dorset winter trips lack quoted campsites
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Dorset winter trips lack quoted campsites.
- Proposed implementation: Record operator-confirmed winter pitch tariffs, opening dates and vehicle rules near Golden Cap.
- User benefit / acceptance: Golden Cap yields two legal priced nights for actual winter dates or a precise reason it cannot.
- Dependencies: Operator tariff sources.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A03 — Cornwall council permission is known but tariffs missing
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Cornwall council permission is known but tariffs missing.
- Proposed implementation: Add all eleven named authorised Cornwall car parks with individual tariffs and bay rules.
- User benefit / acceptance: Each eligible car park has independently checked sleeping permission and correct price basis.
- Dependencies: Cornwall council pages.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A04 — Pub meals can masquerade as free stays
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Pub meals can masquerade as free stays.
- Proposed implementation: Add operator-sourced pub permission with required-purchase pricing and phone-ahead rules.
- User benefit / acceptance: A pub requiring a meal is excluded from free-only searches and its spend affects total cost.
- Dependencies: Party pricing.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A05 — Farm and aire coverage is thin
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Farm and aire coverage is thin.
- Proposed implementation: Curate licensed aires and farm stopovers from operator sources with dates and fixed tariffs.
- User benefit / acceptance: Five additional regions each have multiple evidence-backed alternatives.
- Dependencies: Permission schema.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A06 — Council stop coordinates are approximate
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Council stop coordinates are approximate.
- Proposed implementation: Match every seed to council map coordinates or surveyed entrance points; record precision.
- User benefit / acceptance: All production seeds have reviewed entrance coordinates and navigation opens the correct entrance.
- Dependencies: Official maps.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A07 — Scheme conditions are partly text only
- Status: Partially implemented. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Scheme conditions are partly text only.
- Proposed implementation: Encode arrival windows, no-return periods, maximum stays, onboard equipment and booking conditions.
- User benefit / acceptance: A previous visit or incompatible arrival prevents an invalid suggestion.
- Dependencies: Visit history dates.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A08 — Known permits are not live vacancy
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Known permits are not live vacancy.
- Proposed implementation: Track booking-required, first-come, operator confirmation and confirmed booking as separate states.
- User benefit / acceptance: No stop is labelled reserved without an actual reference supplied by its operator/user.
- Dependencies: Operator availability terms.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A09 — Nine Powys leads disappear from automatic plans
- Status: Proposed. Priority: P2. Relative effort: S.
- Observed issue/opportunity: Nine Powys leads disappear from automatic plans.
- Proposed implementation: Expose a compact separately labelled verification queue with official sources and site-specific questions.
- User benefit / acceptance: User sees the exact unresolved permission; a price of zero alone never promotes the lead.
- Dependencies: A01.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A10 — Permissions can become stale
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Permissions can become stale.
- Proposed implementation: Implement source hashes, refresh dates and review status independent of search date.
- User benefit / acceptance: An expired or changed permission moves to quarantine until reviewed.
- Dependencies: Maintenance workflow.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A11 — Conflicting source evidence is not modelled
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Conflicting source evidence is not modelled.
- Proposed implementation: Store dated claims per attribute and rank current operator/legal sources above map tags.
- User benefit / acceptance: A current council prohibition overrides older permissive map data.
- Dependencies: Claim schema.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A12 — Facilities remain sparse
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Facilities remain sparse.
- Proposed implementation: Add tri-state toilets, showers, waste, water and BBQ availability with hours and source provenance.
- User benefit / acceptance: Unknown showers never satisfy a required-shower night.
- Dependencies: Facility source checks.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A13 — Personal confirmations have no expiry
- Status: Proposed. Priority: P2. Relative effort: S.
- Observed issue/opportunity: Personal confirmations have no expiry.
- Proposed implementation: Record when, how and for what vehicle/date a personal permission was confirmed.
- User benefit / acceptance: An old confirmation is rechecked before reuse and does not become public evidence.
- Dependencies: A10.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A14 — Source ingestion has no curator queue
- Status: Proposed. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Source ingestion has no curator queue.
- Proposed implementation: Add a small Git-based validation and review workflow for new records.
- User benefit / acceptance: Malformed and duplicate submissions fail CI; source review is required before promotion.
- Dependencies: Schema validator.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A15 — Council content reuse rights vary
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Council content reuse rights vary.
- Proposed implementation: Maintain a per-source factual-data licence register and retain only permitted content.
- User benefit / acceptance: Every redistributed field has an identified lawful basis; no proprietary directory text or pictures included.
- Dependencies: Source terms review.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

### A16 — Consecutive stops are always different
- Status: Proposed. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Consecutive stops are always different.
- Proposed implementation: Allow repeat stays only when the chosen site permits them and the traveller opts in.
- User benefit / acceptance: Five-day plans can use a valid two-night base without violating no-return rules.
- Dependencies: A07.
- Risks and data/licence/free-tier implications: Use operator/council facts with per-source reuse review; never import proprietary directory text. No paid API is planned.

## Routing and feasible schedules

### R01 — Most stop eligibility distances still use estimates
- Status: Partially implemented. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Most stop eligibility distances still use estimates.
- Proposed implementation: Route a bounded shortlist of overnight candidate legs with cached sparse matrices before final ranking.
- User benefit / acceptance: Actual first-night road distance above the limit is rejected before recommendation.
- Dependencies: Public routing limits.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R02 — Car routing cannot check campervan restrictions
- Status: Proposed. Priority: P1. Relative effort: XL.
- Observed issue/opportunity: Car routing cannot check campervan restrictions.
- Proposed implementation: Evaluate open truck/access data without claiming unsupported height routing; add explicit restriction gaps.
- User benefit / acceptance: A route under a known too-low bridge is never called campervan-safe.
- Dependencies: Vehicle dimensions; licensed restriction data.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R03 — Provisional timetable does not enforce daylight
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Provisional timetable does not enforce daylight.
- Proposed implementation: Compute sunrise/sunset locally and allocate exposed walks within daylight.
- User benefit / acceptance: A December waterfall walk cannot be scheduled after sunset without an explicit user change.
- Dependencies: Activity duration data.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R04 — Opening hours are not integrated
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Opening hours are not integrated.
- Proposed implementation: Represent activity, campsite check-in and food hours using source dates and timezone-aware intervals.
- User benefit / acceptance: Closed-day activities and late arrivals are rejected or rescheduled.
- Dependencies: A07; operator hours.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R05 — Activity duration is a fixed provisional window
- Status: Proposed. Priority: P2. Relative effort: L.
- Observed issue/opportunity: Activity duration is a fixed provisional window.
- Proposed implementation: Add place-specific walking length, ascent, surface and duration ranges from reusable sources.
- User benefit / acceptance: Easy and strenuous routes receive different time budgets with uncertainty shown.
- Dependencies: Licensed trail sources.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R06 — Breaks are not included in driving time
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Breaks are not included in driving time.
- Proposed implementation: Add configurable rest/meal breaks and conservative drive-duration limits.
- User benefit / acceptance: Long Wales drives include breaks in arrival time and flag an infeasible return deadline.
- Dependencies: R01.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R07 — Route corridor discovery uses limited seed coverage
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Route corridor discovery uses limited seed coverage.
- Proposed implementation: Search near reachable route segments and joining roads rather than a large destination circle.
- User benefit / acceptance: A suitable intermediate stay is found without a large detour.
- Dependencies: R01; A05.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R08 — Routing has a single free public provider
- Status: Partially implemented. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Routing has a single free public provider.
- Proposed implementation: Add a policy-reviewed alternate provider and shared client request coordination.
- User benefit / acceptance: Provider outage produces a labelled fallback and no retry storm or paid call.
- Dependencies: Provider policies.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R09 — Itinerary edits change estimates before road verification
- Status: Partially implemented. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Itinerary edits change estimates before road verification.
- Proposed implementation: Use transactional candidate plans that commit after road and budget feasibility checks.
- User benefit / acceptance: Failed road verification retains the prior confirmed plan and explains the uncertainty.
- Dependencies: R01.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

### R10 — Arbitrary-date plans revisit one base destination
- Status: Proposed. Priority: P2. Relative effort: XL.
- Observed issue/opportunity: Arbitrary-date plans revisit one base destination.
- Proposed implementation: Optimise multi-day activity clusters with accommodation between them.
- User benefit / acceptance: A five-day route has distinct feasible adventures and reasonable daily driving.
- Dependencies: R01; R04; activity inventory.
- Risks and data/licence/free-tier implications: Public routing has usage limits and no vehicle-safety guarantee; any new provider needs terms review. No paid fallback.

## Fuel and full cost

### F01 — Fuel station hours are not in the mirror
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Fuel station hours are not in the mirror.
- Proposed implementation: Find a reusable forecourt-hours source and time each arrival.
- User benefit / acceptance: A station known closed at predicted arrival is excluded; unknown hours remain explicit.
- Dependencies: Hours data licence.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F02 — Fuel stops remain advisory
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Fuel stops remain advisory.
- Proposed implementation: Insert a selected station as an itinerary waypoint and recompute fuel, reserve and timing until stable.
- User benefit / acceptance: The actual detour and extra fuel are included in all totals after selection.
- Dependencies: R09.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F03 — Simplified road geometry may miss roadside stations
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Simplified road geometry may miss roadside stations.
- Proposed implementation: Project stations onto full route geometry or spatially indexed segments with error bounds.
- User benefit / acceptance: A station halfway along a long segment is discovered and an off-route one is rejected.
- Dependencies: R01.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F04 — Refuelling uses a bounded greedy strategy
- Status: Partially implemented. Priority: P2. Relative effort: L.
- Observed issue/opportunity: Refuelling uses a bounded greedy strategy.
- Proposed implementation: Optimise purchase quantities across reachable stations including detours and return reserve.
- User benefit / acceptance: A cheaper reachable later station changes purchase litres without stranding the vehicle.
- Dependencies: F01; F02.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F05 — The price mirror is unofficial
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: The price mirror is unofficial.
- Proposed implementation: Document update cadence/terms and add another permitted public price source.
- User benefit / acceptance: A failed mirror still yields dated fallback prices or a usable manual estimate.
- Dependencies: Fuel data terms.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F06 — Parking, admission and tolls remain unknown
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Parking, admission and tolls remain unknown.
- Proposed implementation: Curate destination parking, free-entry facts, membership conditions and route tolls.
- User benefit / acceptance: A strict under-GBP100 result includes all required known charges or is excluded.
- Dependencies: Licensed tariff facts.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F07 — Party costs are not modelled
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Party costs are not modelled.
- Proposed implementation: Add optional traveller counts and apply adult/child/dog/extra-vehicle tariffs.
- User benefit / acceptance: A per-person campsite and attraction charge uses the correct party without assuming two people silently.
- Dependencies: Tariff schema.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F08 — Manual cost adjustments replace rather than explain evidence
- Status: Proposed. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Manual cost adjustments replace rather than explain evidence.
- Proposed implementation: Store overrides with scope, date and reason while retaining the researched value.
- User benefit / acceptance: User can inspect and reset one correction without losing other costs.
- Dependencies: Cost claim schema.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F09 — Actual trip spending does not improve estimates
- Status: Proposed. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Actual trip spending does not improve estimates.
- Proposed implementation: Record consumed litres and receipts locally and update uncertainty bands.
- User benefit / acceptance: Three completed trips yield an explained personal MPG estimate without overwriting manual MPG.
- Dependencies: Completion feedback.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

### F10 — Budget uncertainty is a flat unknown list
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Budget uncertainty is a flat unknown list.
- Proposed implementation: Separate fixed tariffs, dated estimates, optional allowances and unknown essential costs.
- User benefit / acceptance: Budget ranking cannot favour an apparently cheap trip merely because several prices are missing.
- Dependencies: F06.
- Risks and data/licence/free-tier implications: Fuel mirror is unofficial; use OGL/licensed facts with timestamps. Forecourt hours and operator tariff terms need review.

## Vehicle and setup

### V01 — Alphard coverage still uses representative trims
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Alphard coverage still uses representative trims.
- Proposed implementation: Add manufacturer-sourced 2003 AS/AX/MZ, FWD/AWD and hybrid build-date facts as separate records.
- User benefit / acceptance: Variant selection never silently applies AS width to an AX body.
- Dependencies: Toyota primary catalogues.
- Risks and data/licence/free-tier implications: Manufacturer facts and upstream data rights need independent review; an MIT scraper licence alone is insufficient.

### V02 — Generic engine availability uses generation-wide ranges
- Status: Partially implemented. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Generic engine availability uses generation-wide ranges.
- Proposed implementation: Record engine introduction/withdrawal dates and market codes.
- User benefit / acceptance: A later facelift engine is absent from an earlier selected model year.
- Dependencies: Manufacturer catalogues.
- Risks and data/licence/free-tier implications: Manufacturer facts and upstream data rights need independent review; an MIT scraper licence alone is insufficient.

### V03 — Catalogue licence may not resolve upstream source rights
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Catalogue licence may not resolve upstream source rights.
- Proposed implementation: Audit the origin and reuse rights of vehicle-specification facts separately from scraper code.
- User benefit / acceptance: Only permitted fields are bundled; uncertainty is documented per source.
- Dependencies: Source terms.
- Risks and data/licence/free-tier implications: Manufacturer facts and upstream data rights need independent review; an MIT scraper licence alone is insufficient.

### V04 — Vehicle corrections are inferred from old values
- Status: Partially implemented. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Vehicle corrections are inferred from old values.
- Proposed implementation: Provide per-field auto/manual provenance and explicit reset-to-factory controls.
- User benefit / acceptance: One dimension can be reset while the corrected roof height and real-world MPG remain protected.
- Dependencies: Settings migration.
- Risks and data/licence/free-tier implications: Manufacturer facts and upstream data rights need independent review; an MIT scraper licence alone is insufficient.

### V05 — Fuel compatibility is import-specific
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Fuel compatibility is import-specific.
- Proposed implementation: Extend official E5/E10 guidance to other import makes and engines.
- User benefit / acceptance: No European compatibility statement is applied to a Japanese-only engine without support.
- Dependencies: Manufacturer guidance.
- Risks and data/licence/free-tier implications: Manufacturer facts and upstream data rights need independent review; an MIT scraper licence alone is insufficient.

### V06 — Town names can be ambiguous
- Status: Proposed. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Town names can be ambiguous.
- Proposed implementation: Show a compact candidate picker with county and retained prior location.
- User benefit / acceptance: Two same-name towns cannot silently change the departure location.
- Dependencies: Geocoding terms.
- Risks and data/licence/free-tier implications: Manufacturer facts and upstream data rights need independent review; an MIT scraper licence alone is insufficient.

## Weather, photography and discovery

### D01 — No official severe-weather warning feed
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: No official severe-weather warning feed.
- Proposed implementation: Integrate a reusable official warning source and intersect warnings with route/activity times.
- User benefit / acceptance: An affected coastal plan displays the actual warning area, validity and official link.
- Dependencies: Warning data terms.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

### D02 — Weather score lacks activity-specific thresholds
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Weather score lacks activity-specific thresholds.
- Proposed implementation: Score rain, wind, exposure and uncertainty separately for beaches, woodland and summits.
- User benefit / acceptance: A windy coastal day can rank below a sheltered woodland alternative using the same forecast.
- Dependencies: Activity exposure metadata.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

### D03 — Tides are not checked
- Status: Proposed. Priority: P2. Relative effort: L.
- Observed issue/opportunity: Tides are not checked.
- Proposed implementation: Investigate legally reusable tide predictions and tide-dependent access windows.
- User benefit / acceptance: A tide-dependent beach visit is unscheduled when required tide information is absent.
- Dependencies: Tide licensing.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

### D04 — Catalogue is limited to fifty destinations
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Catalogue is limited to fifty destinations.
- Proposed implementation: Curate reusable nature destinations with stable identifiers, access facts and diversity groups.
- User benefit / acceptance: Pick 10 More supplies new qualifying places without duplicating renamed locations.
- Dependencies: Open place/trail data.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

### D05 — Surprise ranking is too deterministic
- Status: Partially implemented. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Surprise ranking is too deterministic.
- Proposed implementation: Add local novelty and destination-family diversity while keeping hard constraints unchanged.
- User benefit / acceptance: Repeated surprise searches vary useful choices without recommending over-budget or unverified trips.
- Dependencies: Visit feedback.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

### D06 — Nine destinations still have no reviewed photograph
- Status: Partially implemented. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Nine destinations still have no reviewed photograph.
- Proposed implementation: Add precise Commons mappings with licence and geography review.
- User benefit / acceptance: Every added image passes county/place checks and human review; no random fallback used.
- Dependencies: Image rights.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

### D07 — Photo refresh currently requires manual scripts
- Status: Partially implemented. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Photo refresh currently requires manual scripts.
- Proposed implementation: Add a staged resolver with allowlisted place IDs and rejected-match history.
- User benefit / acceptance: Beer the village never resolves to the drink after future refreshes.
- Dependencies: Curator workflow.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

### D08 — Photograph failures have no persisted health state
- Status: Proposed. Priority: P2. Relative effort: S.
- Observed issue/opportunity: Photograph failures have no persisted health state.
- Proposed implementation: Track broken files with short retry windows and preserve credit metadata.
- User benefit / acceptance: A removed image shows a stable no-photo state without repeatedly retrying during search.
- Dependencies: Bounded cache.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

### D09 — Best-weather results can have sparse eligible geography
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Best-weather results can have sparse eligible geography.
- Proposed implementation: Show coverage and forecast-horizon limits before ranking.
- User benefit / acceptance: No historical averages or partial forecasts masquerade as a complete weekend forecast.
- Dependencies: D04.
- Risks and data/licence/free-tier implications: Open-Meteo Free API is non-commercial and rate-limited; Commons images have individual licences. Tide/warning terms need checking.

## Offline use, learning and accessibility

### U01 — No complete offline trip pack
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: No complete offline trip pack.
- Proposed implementation: Save a user-selected plan, source facts, route summary and permitted images in a bounded local pack.
- User benefit / acceptance: The chosen itinerary, stop conditions and essential contacts open in airplane mode.
- Dependencies: Content reuse rights.
- Risks and data/licence/free-tier implications: Personal feedback stays local. Offline/shared assets require redistribution rights and data minimisation.

### U02 — Saved trips are destination IDs rather than immutable plans
- Status: Partially implemented. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Saved trips are destination IDs rather than immutable plans.
- Proposed implementation: Store dated snapshots of chosen nights, edits, evidence and budgets.
- User benefit / acceptance: Changing current search settings does not rewrite a saved itinerary.
- Dependencies: Plan schema.
- Risks and data/licence/free-tier implications: Personal feedback stays local. Offline/shared assets require redistribution rights and data minimisation.

### U03 — Bad-weather or closed-stop plans lack an automatic Plan B
- Status: Proposed. Priority: P2. Relative effort: L.
- Observed issue/opportunity: Bad-weather or closed-stop plans lack an automatic Plan B.
- Proposed implementation: Precompute feasible nearby alternatives for each critical stop/activity.
- User benefit / acceptance: A reported closure offers a valid replacement with recalculated downstream costs.
- Dependencies: R09; A08.
- Risks and data/licence/free-tier implications: Personal feedback stays local. Offline/shared assets require redistribution rights and data minimisation.

### U04 — Water, waste and shower needs are not planned
- Status: Proposed. Priority: P2. Relative effort: L.
- Observed issue/opportunity: Water, waste and shower needs are not planned.
- Proposed implementation: Add optional onboard supply capacities and conservative facility opportunities.
- User benefit / acceptance: A multi-day trip flags an unmet water/waste requirement rather than assuming facilities.
- Dependencies: A12.
- Risks and data/licence/free-tier implications: Personal feedback stays local. Offline/shared assets require redistribution rights and data minimisation.

### U05 — Completed trip feedback is minimal
- Status: Proposed. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Completed trip feedback is minimal.
- Proposed implementation: Add one compact completion flow for enjoyed places, costs and actual fuel.
- User benefit / acceptance: Feedback affects explained future ranking and remains local to that user.
- Dependencies: F09.
- Risks and data/licence/free-tier implications: Personal feedback stays local. Offline/shared assets require redistribution rights and data minimisation.

### U06 — Accessibility and walking ability are absent
- Status: Proposed. Priority: P2. Relative effort: L.
- Observed issue/opportunity: Accessibility and walking ability are absent.
- Proposed implementation: Offer optional step-free, gradient, distance and toilet requirements.
- User benefit / acceptance: A mandatory accessible route filters out unknown/incompatible access.
- Dependencies: Reliable access data.
- Risks and data/licence/free-tier implications: Personal feedback stays local. Offline/shared assets require redistribution rights and data minimisation.

### U07 — Keyboard and screen-reader behaviour lacks Safari coverage
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Keyboard and screen-reader behaviour lacks Safari coverage.
- Proposed implementation: Run VoiceOver-style semantics, large-text and keyboard-focus tests on all dialogs and details.
- User benefit / acceptance: Controls remain operable at large text with clear names and visible focus.
- Dependencies: Physical/device testing.
- Risks and data/licence/free-tier implications: Personal feedback stays local. Offline/shared assets require redistribution rights and data minimisation.

### U08 — Share/export may expose departure information
- Status: Proposed. Priority: P2. Relative effort: M.
- Observed issue/opportunity: Share/export may expose departure information.
- Proposed implementation: Create a redacted plan export with explicit inclusion choices.
- User benefit / acceptance: A shared itinerary omits exact home, notes and personal fuel level by default.
- Dependencies: U02.
- Risks and data/licence/free-tier implications: Personal feedback stays local. Offline/shared assets require redistribution rights and data minimisation.

## Updates, operations and assurance

### Q01 — No physical iPhone acceptance evidence
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: No physical iPhone acceptance evidence.
- Proposed implementation: Run the defined Safari and installed-PWA acceptance checklist on iPhone 15.
- User benefit / acceptance: Tap/blur, Home Screen upgrade, background/resume and offline reopen are documented from the device.
- Dependencies: Physical iPhone.
- Risks and data/licence/free-tier implications: Use existing free GitHub/Cloudflare capabilities within limits; deployment credentials must remain private.

### Q02 — Worker source/deployment names disagree
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Worker source/deployment names disagree.
- Proposed implementation: Resolve the wrangler service name against the actual deployed Worker and establish an authorised deployment workflow.
- User benefit / acceptance: Commit, deployment ID and live health contract agree without creating another billed service.
- Dependencies: Cloudflare deployment access.
- Risks and data/licence/free-tier implications: Use existing free GitHub/Cloudflare capabilities within limits; deployment credentials must remain private.

### Q03 — No release gate for Pages content hashes
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: No release gate for Pages content hashes.
- Proposed implementation: Add a CI job that compares deployed HTML and every versioned module with the release commit.
- User benefit / acceptance: Release stays unverified until all public file hashes match.
- Dependencies: Pages workflow access.
- Risks and data/licence/free-tier implications: Use existing free GitHub/Cloudflare capabilities within limits; deployment credentials must remain private.

### Q04 — Multi-tab updates are lightly covered
- Status: Partially implemented. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Multi-tab updates are lightly covered.
- Proposed implementation: Add two-tab old/new worker tests, interrupted reloads and concurrent edit preservation.
- User benefit / acceptance: No tab loses unsaved committed data or runs mismatched modules after activation.
- Dependencies: Browser tests.
- Risks and data/licence/free-tier implications: Use existing free GitHub/Cloudflare capabilities within limits; deployment credentials must remain private.

### Q05 — Storage exhaustion tests are incomplete
- Status: Proposed. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Storage exhaustion tests are incomplete.
- Proposed implementation: Exercise quota errors, failed backup writes and corrupt imports without clearing the original.
- User benefit / acceptance: A failed update or import leaves the last valid data readable and exportable.
- Dependencies: Storage fault injection.
- Risks and data/licence/free-tier implications: Use existing free GitHub/Cloudflare capabilities within limits; deployment credentials must remain private.

### Q06 — Public scale can exceed free upstream limits
- Status: Proposed. Priority: P1. Relative effort: L.
- Observed issue/opportunity: Public scale can exceed free upstream limits.
- Proposed implementation: Measure and cap application-wide requests, document allowed usage and degrade gracefully.
- User benefit / acceptance: Load tests stay within provider policies and no paid service is invoked implicitly.
- Dependencies: Provider terms; Q02.
- Risks and data/licence/free-tier implications: Use existing free GitHub/Cloudflare capabilities within limits; deployment credentials must remain private.

### Q07 — Source data contracts can drift
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Source data contracts can drift.
- Proposed implementation: Validate upstream shape changes and quarantine malformed responses with diagnostic summaries.
- User benefit / acceptance: A changed fuel/vehicle schema cannot silently create zero costs or incorrect specifications.
- Dependencies: Representative snapshots.
- Risks and data/licence/free-tier implications: Use existing free GitHub/Cloudflare capabilities within limits; deployment credentials must remain private.

### Q08 — Scenario outcomes need continuous coverage tracking
- Status: Partially implemented. Priority: P1. Relative effort: M.
- Observed issue/opportunity: Scenario outcomes need continuous coverage tracking.
- Proposed implementation: Maintain the Barnstaple scenario matrix with valid/no-result/coverage-gap outcomes.
- User benefit / acceptance: CI distinguishes an honest empty state from a useful complete itinerary instead of calling both success.
- Dependencies: Curated fixtures.
- Risks and data/licence/free-tier implications: Use existing free GitHub/Cloudflare capabilities within limits; deployment credentials must remain private.

