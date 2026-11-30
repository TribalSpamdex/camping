# ROAM V1.1.25 independent audit

Baseline: main and the public app were independently checked at
`5414c98156cc4c34376b5dbc102ef2aa6bcdf472`, version 1.1.24.
Development branch: `roam-sol-audit-v1.1.25`.
Frontend: https://tribalspamdex.github.io/camping/
Backend repository: `TribalSpamdex/camping-backend.` (including the full stop).
No backend or darts-app files are changed by this release.

## Implemented

- Quick park-up search renders free reports and source searches before fetching
  optional possible-location data. A missing, corrupt, blocked or timed-out file
  retains these useful results.
- Quick search and the Scottish rest inventory require a configured departure
  or explicit location. The example coordinates are not a substitute.
- Pending quick searches are cancelled by input changes and navigation; a
  departed request cannot populate a later visit to the screen.
- Flexible discovery applies personal exclusions, the bundled 29 restriction
  reports and known paid/conditional/campsite overlays. The Scottish rest view
  uses the same overlay. These are conservative exclusions within 0.10 miles;
  exact-site temporal conflict adjudication remains future work.
- `fits` rejects explicit access/vehicle/motorhome/overnight prohibitions even
  when other record fields suggest eligibility.
- Flexible source links reject non-HTTP(S) schemes.
- Flexible selection validates explicit choices against the entire dataset,
  preserves them ahead of automatic choices, and never silently substitutes an
  absent or newly incompatible pinned choice.
- Flexible completion uses a bounded beam of competing assignments, considers
  scarce nights early, and filters alternatives against all other chosen
  nights. This fixes a reproduced Friday/Saturday scarcity fixture; it is not
  an exhaustive constraint solver and does not improve national data coverage.
- A private spatial index avoids repeatedly scanning distant points. Vehicle,
  date, restriction and route checks still run for every query. Index lifetime
  follows its immutable dataset array; callers must replace, not mutate, arrays.
  Large radii use the full scan to avoid an unbounded cell walk.
- Weekend presets use Europe/London. On Saturday/Sunday, This weekend starts
  today and ends Sunday; Next weekend starts the following Friday. Existing
  date-specific preferences are retained under their original dates.
- Best Weather requests forecasts for all matching destinations, including
  draft/flexible destinations when no confirmed trips exist. Loading stays
  active until this fetch settles. Flexible cards display weather and rank
  complete available forecasts after night completeness. Partial forecasts are
  labelled with their day count and do not receive a complete weather score.
- Stop-report hierarchy separates evidence, place name and distance, with a
  compact area/count/radius summary. Styles are inline in the actual loaded
  shell; the historical `premium.css` file is not a loaded stylesheet.
- The previously broken supplementary native audit has its missing closing
  parenthesis corrected and is retained in the repository.
- Deployment verification additionally checks the JSON source mirror and the
  exclusion file. The release workflow tests the candidate first, checks both
  branch heads again, and publishes exactly that commit without a force push or
  an `ours` merge that could discard a newer release.

## Evidence and its limits

Local pre-release gates: 112/112 Node tests (105 existing and 7 targeted), the
existing 46 Chromium scenarios including upgrade/offline/recovery, 11 corrected
supplementary Chromium scenarios and 11 new fault/race scenarios passed.
Node coverage benchmarks also check 648 indexed/full-scan result equivalences.
The 8 Python overnight contract tests passed. Inspect the release workflow's
actual outcome for final CI/WebKit status; this file deliberately does not
assert a pending workflow or deployment passed.

`scripts/test-sol-screenshots.cjs` captures the actual baseline and candidate
Explore, Stops, Saved and Settings screens at 320/375/393/430/768px in Chromium
and WebKit. It checks page width and console errors. Local Chromium produced
40 captures. The separate full app suite covers results and itineraries.
No physical iPhone was tested. Neither browser emulation nor the Node timings
are physical-device performance evidence.

The unchanged 5,519 possible-location records have unknown overnight costs.
They are not 5,519 free stays. The 191 curated records contain 70 official and
121 community records; record evidence and current per-vehicle/date eligibility
are different measures. For the benchmark compact self-contained vehicle on
2026-12-04, 35 records satisfy source-backed free matching and 122 satisfy the
reported-free draft check without evidence-backed status. These categories do
not add to the whole dataset. The 29 exclusions are separate from eligible
stops and cannot be added to their total.

The original 189-case stress matrix remains 161 complete/28 unresolved. The
expanded twelve-region matrix is 269 complete/55 unresolved out of 324, before
and after, with the same limits and data. Every unresolved region/profile/
radius/night-count and reason is in `evidence/sol-coverage-benchmark.json`.
The five-origin matrix has 120 rows: 68 have two distinct provisional stops,
30 are excluded because ferry planning is not modelled, and 22 fail destination
or overnight constraints. Distances are geographic road estimates, not live
route verification or booking/sign/availability confirmation.

The microbenchmark uses the same Node process, actual dataset and 100 repeated
15-mile nearby queries, with five interleaved scan/index runs. Report medians
from the evidence file, not a universal app speedup. End-to-end trip planning
also spends time in other engines, rendering and network services.

## Data acquisition follow-up

No new records or provider agreements were invented or obtained. No messages
were sent to providers. No Park4night bulk feed was imported.

Park4night's current published terms were read on 30 November 2026:
https://plus.park4night.com/en/cgu . Article 2 describes individual consultation;
Article 5 does not grant a content/database reuse licence. Keep the existing
external search handoff and authorised-import adapter separate from public
redistribution. A supported data agreement or licensed export is still needed
for provider bulk integration. This is a source/licence finding, not legal
advice or a claim that an agreement has been negotiated.

Northern Ireland needs site-specific acquisition, not a free-parking proxy.
Official sources checked in the audit include:

- https://www.fermanaghomagh.com/services/parks-and-open-spaces/overnight-stay-facilities-for-touring-vehicles/
- https://www.visitderry.com/visitor-information/motorhome-parking
- https://causewaycoastandglens.gov.uk/see-do/caravan-parks/sandhill-drive-motorhome-park
- https://www.midandeastantrim.gov.uk/resident/sport-and-leisure/harbours-marinas/portglenone-marina/portglenone-marina-motorhome-pitches

These do not establish thousands of free sites. Paid official parks and daytime
parking must retain their actual categories. Scotland's rest-in-vehicle policy
also does not establish the exact current sign, tariff or access at every
mapped point. Existing ODbL/OGL metadata is retained unchanged.

## Next priorities with acceptance criteria

P0 — Genuine report acquisition (medium/high effort, free-compatible only with
source permission): close the documented 5-mile North Devon, Pembrokeshire and
North Wales gaps using genuinely distinct current reports. Record exact
coordinates, source, checked date, price, restriction and reuse basis. Re-run
the identical 324-case matrix; never claim ordinary parking as overnight.

P1 — Restriction contract (medium): move duplicated inline/global restrictions
to a versioned normalized module, with exact footprint, effective dates,
source precedence and explicit conflict outcomes. Test all planning and map
views with a newer prohibition over an older positive report. Preserve offline
boot and the last working shell when any new dependency fails.

P1 — End-to-end ranking (medium): consolidate confirmed/draft/flexible sections
into a nonduplicated destination presentation while preserving evidence and
budget isolation. Assert each destination appears once and append never loses
existing order/scroll. Current sections remain in this release.

P1 — Roads/ferries (medium/high): explicitly model ferry legs, prices and
duration, or reject cross-water fallback routes until verified. The new matrix
does not count these as successes. Exercise NI-origin searches separately.

P1 — Forecast and backup adversarial coverage (medium): add all-weather-rank
ordering, malformed forecasts, beyond-horizon, concurrent search and quota/
huge/corrupt-backup cases. Existing budget/fuel/vehicle/backup regressions pass,
but this release is not a complete security or adversarial audit.

P2 — Gradual modularization (medium): extract search state and rendering from
the layered HTML wrappers, one concern at a time; require parity on current
regressions, data preservation and both browsers. Do not rewrite the app.

## Continuation protocol

Read actual main and live `version.json` first. Review this document plus the
latest `roam-1.1.25-independent-release-evidence` Actions artifact and deployed
hash report. Do not treat a branch commit as deployed. Main may have advanced
after this document was written. Preserve `roamCampervanV01`, its backups,
private imports, selected stops and manual conversion dimensions. Use exact
tested candidate ancestry and a compare-and-swap release check. Keep unknown
costs out of strict budgets and do not introduce paid services.

## Deployment follow-up

The first release job passed every code/data/browser gate and published the
candidate, but its six hash checks reused a fixed query URL that had cached
pre-deployment responses. Pages deployment run 46473870852 succeeded for
`ebdc2addb13e7686c928a985bd5b78deedee6118`. Fresh unique requests matched the new
index, version and flexible module. The verification helper now adds a unique
nonce to every file request, including retries. This tooling-only follow-up
changes no app shell, modules, data or version. Retain the failed original
verification as evidence; use the later successful full hash report for live
status. Do not mislabel the original release job as entirely successful.

Full fresh-nonce verification succeeded on attempt 1 for all 25 checked public
files. Both browsers passed: 22 corrected supplementary checks, 22 SOL fault/
race checks and 80 baseline/candidate screenshot captures. The original app
scenario suite passed 46 groups, and all 112 Node tests passed in CI.
