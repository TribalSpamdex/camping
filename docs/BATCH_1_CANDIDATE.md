# Batch 1 candidate (not released)
Baseline: ebc30dc7ced45f90c4831c1c8a630fc02339292a, version 1.1.34. Four workstreams: coverage, speed, route positioning, recovery.
- Reuse named explicit overnight-tagged unknown-fee ODbL records already loaded as possible park-ups only; no new persistent records or confirmed free claims. Strict budget unchanged.
- Target outbound road lookups to query-matching destinations; record local-only search stage and total timing. No phone measurements yet.
- First-night positioning uses onward stop-to-destination road distance, not reverse distance; deterministic directional route fixture, not live Dinas Rock routing.
- Reserve later pinned nights and keep better-filled draft when unknown-price retry would not improve coverage.
- Focused regression script added; inline JS parsed and 18 assertions passed in JS harness. Full CI, regional before/after coverage, live South Wales route, installed iPhone timing and update verification are outstanding. Do not release until full gates pass and version/shell markers advance together. No storage changes.
