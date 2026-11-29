# Roadmap reconciliation, V1.0.3

All 67 historical IDs are retained. Open/unverified means the acceptance criterion was not closed here; it does not assert that no partial implementation exists. Source details and original measurable acceptance criteria remain in DEVELOPMENT_BACKLOG.md. No physical-device or commercial-data-rights acceptance is inferred from a passing unit test.

| ID | Assessment | Priority | Effort | Item | Current evidence / gap |
| --- | --- | --- | --- | --- | --- |
| A01 | Blocked / unmet | P1 | M | Free coverage near Barnstaple remains insufficient | Zero qualifying free stays through 300 estimated miles; lawful evidence/feed shortfall remains. |
| A02 | Open / unverified | P1 | L | Dorset winter trips lack quoted campsites | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| A03 | Partial | P1 | M | Cornwall council permission is known but tariffs missing | 11 Cornwall records exist; seasonal tariffs and two quarantines remain. See overnight-verified.json. |
| A04 | Partial | P1 | M | Pub meals can masquerade as free stays | Required-purchase engine and discovery cap tests pass; real regional pub evidence still missing. |
| A05 | Open / unverified | P1 | L | Farm and aire coverage is thin | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| A06 | Open / unverified | P1 | M | Council stop coordinates are approximate | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| A07 | Partial | P1 | L | Scheme conditions are partly text only | Structured dimensions/dates exist; arrival/no-return history not fully enforced. |
| A08 | Partial | P1 | M | Known permits are not live vacancy | Availability text avoids reservation claims; no complete booking-state model. |
| A09 | Partial | P2 | S | Nine Powys leads disappear from automatic plans | Conditional Powys leads appear in nightly discovery; no current policy promotion. |
| A10 | Partial | P1 | M | Permissions can become stale | Date expiry enforced; no source-hash change review queue. |
| A11 | Open / unverified | P1 | M | Conflicting source evidence is not modelled | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| A12 | Partial | P1 | M | Facilities remain sparse | Facilities lists exist; tri-state requirements/hours remain. |
| A13 | Open / unverified | P2 | S | Personal confirmations have no expiry | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| A14 | Partial | P2 | M | Source ingestion has no curator queue | OSM contract guard and CI added; no full curated-submission queue. |
| A15 | Partial | P1 | M | Council content reuse rights vary | SOURCES_1.0.3.md records current investigation; full per-field commercial reuse register open. |
| A16 | Open / unverified | P2 | M | Consecutive stops are always different | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| R01 | Partial | P1 | L | Most stop eligibility distances still use estimates | Outbound and selected all-leg routes exist; every candidate leg is not preverified. |
| R02 | Partial | P1 | XL | Car routing cannot check campervan restrictions | Car-profile limitation disclosed; no campervan-safe routing claim. |
| R03 | Open / unverified | P1 | M | Provisional timetable does not enforce daylight | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| R04 | Open / unverified | P1 | L | Opening hours are not integrated | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| R05 | Open / unverified | P2 | L | Activity duration is a fixed provisional window | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| R06 | Open / unverified | P1 | M | Breaks are not included in driving time | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| R07 | Partial | P1 | L | Route corridor discovery uses limited seed coverage | Estimated interim-detour exception now consistent; actual route-corridor search remains. |
| R08 | Partial | P2 | M | Routing has a single free public provider | Single provider with labelled estimates fallback; no reviewed alternate. |
| R09 | Partial | P1 | L | Itinerary edits change estimates before road verification | Stable-ID transactional local swaps and sibling preservation tested; late road rollback remains. |
| R10 | Partial | P2 | XL | Arbitrary-date plans revisit one base destination | Arbitrary dates and activity alternatives exist; route cluster optimiser absent. |
| F01 | Open / unverified | P1 | L | Fuel station hours are not in the mirror | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| F02 | Partial | P1 | L | Fuel stops remain advisory | Route fuel schedule is advisory, not inserted waypoints. |
| F03 | Partial | P1 | M | Simplified road geometry may miss roadside stations | Simplified geometry remains. |
| F04 | Partial | P2 | L | Refuelling uses a bounded greedy strategy | Reserve-aware greedy schedule; no global optimiser. |
| F05 | Partial | P1 | M | The price mirror is unofficial | Dated live mirror contract checked; alternative/licence work remains. |
| F06 | Open / unverified | P1 | L | Parking, admission and tolls remain unknown | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| F07 | Open / unverified | P1 | M | Party costs are not modelled | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| F08 | Open / unverified | P2 | M | Manual cost adjustments replace rather than explain evidence | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| F09 | Open / unverified | P2 | M | Actual trip spending does not improve estimates | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| F10 | Partial | P1 | M | Budget uncertainty is a flat unknown list | Unknown essential-cost list preserved; no full confidence model. |
| V01 | Partial | P1 | M | Alphard coverage still uses representative trims | 2003 Alphard regression tested; representative trims remain. |
| V02 | Partial | P1 | L | Generic engine availability uses generation-wide ranges | Selected model year retained; individual engine build dates incomplete. |
| V03 | Open / unverified | P1 | M | Catalogue licence may not resolve upstream source rights | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| V04 | Partial | P2 | M | Vehicle corrections are inferred from old values | Manual corrected height/MPG preserved in browser; per-field reset UI missing. |
| V05 | Partial | P1 | M | Fuel compatibility is import-specific | Import E5 guidance tested for fixture; broader makes unreviewed. |
| V06 | Open / unverified | P2 | M | Town names can be ambiguous | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| D01 | Open / unverified | P1 | L | No official severe-weather warning feed | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| D02 | Partial | P1 | M | Weather score lacks activity-specific thresholds | Existing weather score; activity thresholds not closed. |
| D03 | Open / unverified | P2 | L | Tides are not checked | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| D04 | Partial | P1 | L | Catalogue is limited to fifty destinations | Fifty-place premise superseded by 72 destinations; diversity/access metadata incomplete. |
| D05 | Partial | P2 | M | Surprise ranking is too deterministic | Existing ranking; novelty acceptance not closed. |
| D06 | Partial | P2 | M | Nine destinations still have no reviewed photograph | Image provenance tests pass; complete human geography/rights review not closed. |
| D07 | Partial | P2 | M | Photo refresh currently requires manual scripts | Existing resolver/review scripts; automated rejection history not closed. |
| D08 | Open / unverified | P2 | S | Photograph failures have no persisted health state | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| D09 | Partial | P1 | M | Best-weather results can have sparse eligible geography | Forecast horizon disclosed; full geography/coverage acceptance not closed. |
| U01 | Partial | P1 | L | No complete offline trip pack | Shell offline reopen verified; complete trip pack absent. |
| U02 | Partial | P1 | L | Saved trips are destination IDs rather than immutable plans | Current choices persist; immutable dated saved-plan schema absent. |
| U03 | Open / unverified | P2 | L | Bad-weather or closed-stop plans lack an automatic Plan B | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| U04 | Open / unverified | P2 | L | Water, waste and shower needs are not planned | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| U05 | Open / unverified | P2 | M | Completed trip feedback is minimal | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| U06 | Open / unverified | P2 | L | Accessibility and walking ability are absent | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| U07 | Partial | P1 | M | Keyboard and screen-reader behaviour lacks Safari coverage | Chromium viewport and keyboard tests; physical VoiceOver/Safari pending. |
| U08 | Open / unverified | P2 | M | Share/export may expose departure information | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| Q01 | Blocked / unmet | P1 | M | No physical iPhone acceptance evidence | Physical iPhone 15 not available to this audit. |
| Q02 | Blocked / unmet | P1 | M | Worker source/deployment names disagree | Live health checked; no authenticated Cloudflare identity/deployment binding, service names disagree. |
| Q03 | Completed | P1 | M | No release gate for Pages content hashes | Post-Pages workflow compares ten public assets/mirrors to the exact checked-out source commit; final public result recorded in return package. |
| Q04 | Partial | P1 | L | Multi-tab updates are lightly covered | Two old tabs and exact offline modules tested; concurrent data edits not solved. |
| Q05 | Open / unverified | P1 | M | Storage exhaustion tests are incomplete | No completion evidence established in this bounded audit; retain original acceptance criteria. |
| Q06 | Blocked / unmet | P1 | L | Public scale can exceed free upstream limits | No application-wide free-service usage coordinator or public-scale evidence. |
| Q07 | Partial | P1 | M | Source data contracts can drift | OSM source contract now tested; fuel/vehicle schemas not comprehensively covered. |
| Q08 | Partial | P1 | M | Scenario outcomes need continuous coverage tracking | Before/after evidence funnel added; broader real-route/full-total matrix remains. |

Next priorities: A01 permitted regional free-sleeping evidence; A02 quoted winter Dorset stays; F06 complete essential costs; R01 verified candidate road legs; Q02 authorised Worker identity; Q01 physical iPhone acceptance. New defects to address: cross-tab concurrent-edit merging, exact-entrance navigation, full stale-evidence claim resolution, and road-invalidated manual-choice rollback.
