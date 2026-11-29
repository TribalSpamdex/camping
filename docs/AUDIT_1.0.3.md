# ROAM V1.0.3 audit and fixes

Baseline frontend: `54f8d2e37f525ad90a456d47806069ad77a4cec2` (V1.0.2).
Backend baseline: `d74c1777fd1ce3846a71a55596e313234ef33b83`.
This is a bounded correctness and coverage audit, not closure of the entire development roadmap.

## Fixed behaviour

- Nightly row actions carry stable stop IDs. A refresh cannot change which named stop an old action selects; removed IDs fail without mutation.
- A successful swap pins the other nights so the solver cannot silently move them. Invalid changes retain prior selections, and Undo restores the prior draft state.
- One row action replaces the redundant quick-change dropdown. Groups remain inside their own night; incompatible or already-used options explain why they cannot be selected.
- Seasonal tariffs resolve before discovery classification, filtering, scoring and price display. Unknown winter prices never inherit a free summer/base price.
- Discovery uses the total compulsory overnight spend, including required purchases, and enforces nightly caps in every mode.
- Discovery's first-night detour exception now agrees with the planner. It no longer offers a beyond-radius detour when the destination itself is reachable within the first-evening limit.
- Different IDs at the same physical location cannot supply two supposedly different overnight stays. Test fixtures for distinct stays now use distinct coordinates.
- Successful snapshot refresh clears all derived caches even when the record count and timestamp are unchanged.
- Unresolved selected nights receive an explicit itinerary-level recovery notice. Historical provisional choices outside the active dates do not mark a new trip draft.
- Service-worker installation rejects HTML/error responses masquerading as scripts or JSON. Failed installation removes its partial cache. The immediately previous shell remains available for old open tabs, with exact versioned module lookup.
- Open-data refresh validates shape, coordinates, IDs, duplicate IDs, tag types, timezone-aware timestamps, future/older timestamps and a greater-than-20% loss before atomically replacing the mirror.
- New CI reproductions, snapshot contract tests, a before/after coverage audit and public asset hash verification were added. Broken photographs now hide the browser error icon and show a clean fallback while retaining credits. Scheduled data-refresh workflows explicitly request a Pages rebuild after a bot commit.

## Coverage remains an unmet requirement

The 29 November snapshot contains 12,829 raw records: 4,600 caravan sites, 4,540 camping pitches and 3,689 campsites. None carries `overnight` or `camping:overnight`. After classification 12,595 remain; their actual overnight prices are unknown. Seventy-one raw objects have `fee=no`, but that parking/map tag does not establish a free commercial pitch. Those objects were not promoted to free sleeping recommendations.

There are 43 curated records: eight source-backed free Scottish stays, 24 source-backed paid stays, nine conditional Powys tariff records and two additional quarantined Cornwall records. These are records, not a physical availability count. No new records were promoted in this release.

With the explicit hypothetical self-contained vehicle and anonymised Barnstaple town-centre fixture in `scripts/coverage-audit.cjs`, there are zero usable source-backed free stays at each 50/100/150/200/300 estimated-road-mile limit, and zero qualifying two-night free weekends. This result is unchanged before/after. The main failure is source coverage and missing evidence, not an empty-state rendering bug. The acceptance target is **not met**.

`evidence/coverage-audit.json` separates raw classification, national evidence/fee classes, road-estimated reach, vehicle/date/permission eligibility, first-evening reach and two-night plans. County-linked 30-mile destination catchments overlap; they are explicitly not administrative county counts. No real-road feasibility or vacancy is inferred from that offline report.

## Validation and limits

Thirteen new unit reproductions find eleven failing cases in the pinned V1.0.2 engine and pass on V1.0.3. Together with the existing independent suite, 75 Node tests pass. The legacy suite reports 39 named tests plus its existing ancillary assertions. Eight new Python snapshot contract tests pass. Existing browser tests cover 35 scenarios; 13 additional browser scenarios cover stable IDs, same-count refresh, sibling preservation, undo, rejection, overflow, two old tabs, offline versioned modules and HTTP-200 error-page installation. Chromium at 393×852 is not physical Safari/iPhone testing.

The 16-scenario actual-snapshot matrix distinguishes ten source-backed priced/day-trip scenarios, five draft-only scenarios and one invalid-date rejection. It is not fifteen useful free weekends. The real-snapshot browser run has zero confirmed free results; unknown-price holiday parks remain clearly provisional alternatives.

Live endpoint checks independently returned the Worker health contract, the 12,829-record backend mirror, an 8,166-station fuel snapshot, postcode lookup, a dated weather forecast and a 181.4-mile Barnstaple-to-Rhossili road lookup. They do not validate every itinerary, station's hours, campervan clearance or final total cost.

The backend Worker was not redeployed. Its source still names `canpervan-gateway`, whereas the live endpoint is `camping-backend.bhcharlton.workers.dev`. No authenticated Cloudflare deployment binding was available in this audit. A healthy endpoint does not establish that it runs the pinned repository source.

Remaining material gaps include free regional evidence, winter campsite prices, comprehensive live-road eligibility, daylight/opening-hour enforcement, fuel waypoint insertion, immutable saved plans, complete offline trip packs, source-licence verification for vehicle facts, physical iPhone acceptance and concurrent local-data edits across tabs.

## Reproduce

```sh
node test-roam.cjs
node --test test-independent.cjs test-audit.cjs
ROAM_AUDIT_BASELINE=1 node --test test-audit.cjs
python -m unittest discover -s scripts -p test_overnight_contract.py
node scripts/coverage-audit.cjs
node test-browser.cjs
mkdir -p ../baseline && git archive 54f8d2e37f525ad90a456d47806069ad77a4cec2 | tar -x -C ../baseline
node test-audit-browser.cjs
node test-scenarios.cjs
node test-live-discovery.cjs
node test-live-browser.cjs
python scripts/verify-live.py
```

The baseline reproduction command intentionally fails on the documented defects. Browser commands require Playwright and Chromium; `ROAM_CHROME` optionally names an installed executable. Browser externals are explicitly fault-injected unless a log says otherwise. The delivered return package contains actual logs and deployment evidence; this source document is not itself a live-release assertion.
