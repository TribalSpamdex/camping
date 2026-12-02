# ROAM independent reliability audit — 2 December 2026

Continue the existing ROAM app; do not restart or roll back.

## Baseline and source recovery

Frontend: https://github.com/TribalSpamdex/camping
Live: https://tribalspamdex.github.io/camping/
Backend: https://github.com/TribalSpamdex/camping-backend. (final full stop is part of name)
Worker: https://camping-backend.bhcharlton.workers.dev
Baseline: e4d7c4431738ef64c98be201df452f7acc688a28, version/shell 1.1.33.
Baseline public deployment was verified byte-for-byte with scripts/verify-live.py, all checked files matching. GitHub main regression, Pages and publication verification workflows were successful. Prior conversation summaries saying 1.1.33 deployment was unverified were superseded by those checks.
Read the latest conversation recovery covering the dark-blue redesign, failed updates, 157-mile Dinas Rock trip with a stop 12 miles from home, missing forecasts and incomplete itineraries. Read the main sections of the V1.1.25 SOL return and master handover; inspect docs/SOL_V1.1.25_HANDOVER.md for full historic evidence. Do not treat those older versions as the current baseline.

## Changes in 1.1.34

1. Weather and address operations previously shared `busy`. A forecast request set it true, silently suppressing settings saves and stop additions; its completion could also clear a genuine address lookup lock. Weather now uses its own pending set and never changes that lock. Browser regression holds a forecast open and verifies both directions of isolation.
2. Added Refresh weather on results and itinerary screens. It refreshes visible destinations or the open destination, selected nights and daily activities. Explicit refresh bypasses the one-minute failure cooldown and two-hour cache. Concurrent requests remain deduplicated; automatic retries retain their cooldown.
3. Validate forecast dates and finite measurements; discard impossible rain percentages, negative rain/wind, duplicate dates and malformed restored caches. Duplicate entries cannot make two forecast days appear to cover a three-day trip. Partial forecasts remain labelled and excluded from complete-weather scoring. Valid personal data remains intact.
4. Update App refuses an older semantic version returned during publication/cache propagation, retaining the installed version and showing an explanation. Existing verified backup and atomic service-worker installation remain intact.
5. Flexible itineraries showed activity controls but rejected every selection because validAlternative immediately returned false for them. Valid changes now work, including partial plans when the filled-night count is retained. Validation preserves selected nights, free-night rules, strict budget, cost and first-evening limits; Undo remains available.
6. Main publication workflow now watches root HTML, JavaScript and JSON plus UK catalogue data, instead of only index.html/sw.js/version.json. Module/data-only updates no longer miss that explicit publication/verification workflow. GitHub Pages may independently build; this broadens the additional gate.
7. Corrected a stale benchmark that compared current route ranking with historical 1.1.24 ranking. Index parity now compares the same current algorithm with and without spatial pruning; historical coverage remains a separate before reference. Includes same-centre and fixed-origin comparisons. The first release attempt failed this old assertion and published nothing.
8. New targeted browser regression runs in Chromium and WebKit in the release workflow. Version markers/cache and exact-version upgrade tests advanced together. No stopover data was added or relabelled.

## Verification provenance

Local: 121/121 Node tests passed (test-independent, test-audit, SOL regressions, on-road). Main browser suite: 48 Chromium scenarios passed, including old-data boot, five widths, in-place alternatives, address/vehicle fixtures, backup/restore, real service-worker upgrade from 0.6.10 to 1.1.34, offline new-shell startup and failed-install recovery. Existing SOL browser suite: 11 Chromium fault/race/weather groups passed before the final version-only advance and targeted activity change; full release reruns the final candidate.
New fault suite covers malformed restored weather; retry cooldown; independent operation locks; duplicate/invalid/out-of-range forecast data; older-release refusal; explicit weather retry; flexible activity selection with retained nights; uncaught errors.
Eight Python overnight-contract tests passed. Catalogue fixture/client, Scottish inventory and flexible tests rerun. Existing 189-case flexible matrix: 161 complete, 28 unresolved; strict-budget and blocked-location checks pass. Expanded supplement matrix: 324 cases, 269 complete without the existing 16-record supplement and 275 with it, no regressions. This improvement belongs to the existing supplement, NOT new audit data.
Live read-only probes: worker /health returned ok:true, version 1; Open-Meteo returned a valid three-day Barnstaple response on 2 December 2026. These are endpoint checks, not universal search, pricing, availability or physical-iPhone verification.
Local Chromium used the actual Chrome headless binary after the default download host was blocked. Local WebKit download unavailable; the release workflow must supply Chromium AND WebKit gates. Do not describe local Chromium as Safari/iPhone testing.
Release workflow: .github/workflows/release-1.1.34.yml. It tests the exact branch candidate, checks baseline and branch heads, fast-forwards main without force only after all gates, requests Pages rebuild and verifies public hashes. Final delivery report must record actual run/commit/deployment outcomes. If the workflow fails, inspect and fix; a committed candidate is not a live release.

## Remaining recommendations, ordered by practical value

P1 — Real overnight coverage, with measured gaps. Existing possible locations (5,519 base + 16 supplement) have unknown overnight permission/tariff; they are not thousands of confirmed free stays. Keep genuine reports, official evidence, map possibilities and known prohibitions distinct. Prioritise North Devon, Pembrokeshire, North Wales and Jurassic Coast gaps. Record source URL, coordinate accuracy, permission, price, restrictions, checked date and reuse basis. Re-run identical regional/origin matrices before/after. Do not inflate totals using car parks, directories or duplicated datasets. Offer permitted source linking and authorised imports; no bulk provider extraction without reuse permission.

P1 — Real journey acceptance matrix. Add repeatable Barnstaple→Dinas Rock / South Wales, Cornwall, Jurassic Coast, Wales, Scotland and ferry cases with actual road fixtures. Test 0/15/60/120/200-mile first-evening caps, one/two/five nights, missing/stale/pinned stops, large/unknown vehicle dimensions and disconnected networks. The existing numeric tests reject the 12-mile-near-home choice on a long trip and enforce the cap; that alone does not establish universally sensible routes. Unsupported ferry legs must remain explicit.

P1 — Search performance measured on a phone. Search still waits for several external sources before final planning; current immediate UI is a loading screen, not completed results. Instrument fetch/route/catalogue/planning/render durations, cache repeated immutable computations, and consider progressive provisional results while clearly indicating remaining checks. Preserve cancellation tokens, snapshots and strict budgets. Do not equate the spatial Node microbenchmark with actual whole-search latency.

P1 — iPhone update acceptance. Verify Settings→Update App from installed 1.1.33, confirm 1.1.34, retained vehicle/preferences/stops/saved trips, offline reopen, interrupted install and resume. Automated service-worker upgrade checks are strong evidence, but no physical iPhone was tested here. Never tell Ben to delete/reinstall as the routine update method.

P2 — Result photos and density. Actual Chromium screenshots were inspected; external image requests were deliberately failed, so placeholders are expected in those captures. Some cards show long attribution below an unavailable photo. Keep licence attribution accessible, compact fallback layout and use actual approved photos. Avoid another wholesale redesign: preserve near-black glass and deeper royal blue. Result cards should distinguish destination distance from total itinerary mileage and unknown-cost subtotal at a glance.

P2 — Best Weather fairness and stability. Continue excluding incomplete forecasts from complete scoring. Current design groups itinerary evidence/completeness before weather, and preserves presentation order after initial display. Consider explaining that tradeoff or offering an explicit refresh-and-rerank action without violating Pick 10 More order/scroll guarantees. Avoid silently reshuffling cards when background weather arrives.

P2 — Maintainability and release gates. index.html still uses layered wrappers and giant inline functions. Extract one concern at a time behind current interfaces, keeping full browser parity; no rewrite. Consolidate duplicated older release workflows only after preserving useful gates. Keep a persistent audit/continuation report and exact commit/live verification instead of relying on conversational claims.

## Product and continuity constraints

Zero ongoing cost; no paid APIs, inference, subscriptions or new billing. iPhone-first, current deployment and existing free backend. Preserve localStorage roamCampervanV01, all backups, vehicle corrections, private imports, saved/visited places and offline snapshots. Do not modify IDC/FORGE. Keep free requests free; unknown prices are not zero; paid campsites only according to chosen preferences. Distinct nights, useful alternatives inside the matching day, memberships, flexible dates/distances, realistic costs and routes, visited places still eligible. Ten initial destination cards and append ten distinct results without losing order/scroll. No routine approval pauses; implement/test/fix/deploy and report verified limitations honestly.

Next session: read the delivered final report and refresh main/version/live hashes/workflows. Start from newest verified commit. Reconcile any concurrent user changes before edits. Never force-push or replace newer work with this audit snapshot.
