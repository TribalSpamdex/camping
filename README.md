# ROAM campervan planner

Public application: https://tribalspamdex.github.io/camping/

Version 1.1.66 brings a more compact Explore screen, grouped settings and stop tools, day-by-day itineraries and a black glass interface. Fonts and navigation are available offline. A missing earlier stop no longer blocks opening a touring itinerary. Existing local records and the backup format are unchanged.

Version 1.1.65 adds 34 traveller-reported free overnight stops, five reported restrictions and six advance-booked Tiree croft sites with a 2026 tariff of £15. Across 2,305 destinations, 2,065 now have a free option within 30 estimated road miles and 1,566 have three, including traveller reports.

Version 1.1.64 adds 36 traveller reports and 21 designated Hebridean stops. Seven West Harris Trust sites have an optional £10 donation. North Harris and Vatersay sites with unresolved tariffs stay outside free-only results. On 8 December, 2,004 destinations had at least one free option within 30 estimated road miles and 1,402 had three, including reports.

Version 1.1.63 adds 34 traveller-reported free overnight stops. In the 8 December audit, 1,194 of 2,305 destinations had three distinct free options within 30 estimated road miles when reports were included, up from 988. The audit uses a self-contained 2.8 m high, 3.4 tonne van. Three further locations have reported restrictions and are excluded.

Version 1.1.62 adds 24 overnight locations, including a host-confirmed free stop in Omagh. On 8 December, 988 destinations had three distinct free options within 30 estimated road miles when traveller and map reports were included (828 on 1.1.61 under the same test). Reports remain provisional. Reproduce the comparison with scripts/audit-reported-free.cjs.

Version 1.1.61 adds the three one-night Lossiemouth stops and community-reported alternatives in Glenarm and Whitehead. The December coverage audit now finds three source-backed free options near 69 of 2,305 destinations (previously 55). West Beach is included only through December pending confirmation of future management.

Version 1.1.60 improves trip discovery, offline startup and recovery. Search understands separate mileage and money limits. Best Weather ranks eligible trips by forecast, Surprise Me varies each new search, and Pick 10 More continues through the catalogue. A current journey shows links to today’s activity, overnight and return when applicable. The Home Screen app uses the existing ROAM address and local data.

The [release audit](docs/RELEASE_1.1.60.md) lists the changes, regression coverage and remaining field checks.

The touring planner measures whole-trip mileage including return and supports Skip, Head home now and Undo. Overnight records retain their source and price status; possible park-ups do not become confirmed free stays.

## Run and test

Serve this folder over HTTP. Browser tests start their own local HTTP server.

```
node --test scripts/test-day-planner.cjs
node scripts/test-day-planner-browser.cjs
node test-roam.cjs
node --test test-independent.cjs
npm install --no-save playwright@1.62.1
npx playwright install chromium
node test-browser.cjs
node scripts/test-interface.cjs
python scripts/smoke-services.py
```

`ROAM_CHROME` may point to an installed Chromium executable. Browser tests emulate a 393×852 viewport; they are not physical iPhone tests. Their failed-service, address and vehicle-source fixtures are explicitly identified. `evidence/vehicle-source-sample.json` is a reduced public upstream vehicle snapshot; no personal records are included. The upgrade test reconstructs the pinned 0.6.10 source using git, so the baseline commit must be available locally.

## Sources and limits

- `overnight-verified.json` and its generated JS companion contain independently recorded council facts and source URLs. Coordinates are approximate; the app navigates by site name. Nine Powys entries remain conditional leads, excluded from automatic complete plans. Rebuild both companions together after source review.
- `photo-data.json` and its JS companion contain reviewed place photographs. Image licences and attribution are per record. Wikimedia API metadata is not a substitute for geographic review: `scripts/build-photos.py` writes candidates only. The reviewed manifest rejects drink, shop and flag matches. No random stock imagery is used.
- Routing uses FOSSGIS/OSRM car routes. Requests are bounded and cached for seven days, with a conservative Severn-crossing fallback. Public-service policy: https://routing.openstreetmap.de/about.html . No height/width/weight-safe route is claimed. Outbound destination distances are road-calculated when available; many stop eligibility legs remain estimates. Full itinerary recalculation happens on opening/editing a trip.
- The keyless fuel mirror at cheapfuelnearme.uk supplies dated Fuel Finder snapshots. This is an unofficial mirror with no service guarantee. Contains public sector information licensed under OGL v3.0. Advisory route stations do not have verified opening hours and are not automatically inserted as purchased fuel or booked stops.
- Open-Meteo free APIs are non-commercial, attribution-required and rate-limited: https://open-meteo.com/en/terms . A batch forecast request does not guarantee service availability or include official severe-weather warnings.
- Vehicle lookup retains the MIT upstream catalogue attribution in `VEHICLE-DATA-LICENSE.txt`, adds narrowly scoped manufacturer corrections and preserves manual dimensions/MPG. Manufacturer data reuse rights must be reviewed separately from software licences before commercial expansion. Toyota import fuel guidance comes from https://mag.toyota.co.uk/e10-petrol-what-is-it-and-can-i-use-it/ . Published economy is not a real-world estimate.

Unknown parking, attraction and toll costs remain explicit. Strict budget mode excludes incomplete costs. Ordinary mode shows a known/estimated subtotal, not a guaranteed full total. Local user data remains separate from public source data.

## Updates

The Update App button saves and verifies a pre-update local backup, waits for worker activation, reloads and checks the running version. The new service worker caches versioned modules as one install; failure discards only the incomplete new shell. Restore pre-update backup retains a separate recovery copy of replaced local state. Export backups remain available.

## Development priorities

See [the detailed backlog](docs/DEVELOPMENT_BACKLOG.md). Free verified accommodation, source refreshes, exact stop entrances, actual road-distance eligibility, full costs and physical iPhone acceptance remain priorities.
