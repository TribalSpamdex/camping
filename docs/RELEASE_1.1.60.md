# ROAM 1.1.60

| Area | Release change |
| --- | --- |
| Search | Phrases such as “under 150 miles” leave the budget alone. A separate money limit can be supplied in the same request. |
| Search speed | The planner calculates the first-evening driving window once per itinerary. It skips unnecessary road-distance checks for out-of-range stops and reuses UK land-area lookups across the inventory. |
| Best Weather | Complete itineraries take priority. Within a group, a full forecast takes priority over a missing forecast, then better weather takes priority over mileage. The ordinary weather refresh keeps the current order. |
| Surprise Me | Each new search varies the shortlist and result order. The order belongs to the search and survives reopening. |
| More results | Pick 10 More continues through further batches if needed. It appends matching results until ten more are visible or the catalogue runs out. Cancelling restores the previous search and pending places. Partial results describe the nights still to resolve. |
| On the road | The current journey shows today's Google Maps links for its activity, overnight and final return where applicable. Saved routes provide access to Met Office warnings and, for coastal visits, the beach tide finder. |
| Home Screen and offline | A web app manifest and icons support standalone installation. The worker installs shell files in small batches, checks release identity and reopens its cached page after a network failure or server error. |
| Backups and updates | Imports check the backup before applying it, verify the storage write and keep a recoverable copy. Storage failures and stale tabs are visible. The update flow allows longer downloads and returns to Settings when initiated by this version. |
| Overnight data | The refreshed primary map is combined with 143 secondary-source accommodation records. More recent primary information takes precedence, including a changed restriction. The council's hourly motorhome bays at Sandhill Drive in Portrush retain an unknown overnight total. Paid map reports also exclude overlapping possible free park-ups. |
| Accessibility | A keyboard user can open a focused result with Space or Enter. Navigation and storage notices have accessible names or status messages. |

## Checks

The regression suite covers the 2,305-destination catalogue, route progression, whole-trip mileage, meaningful first-night progress, overnight facilities and prices, photo fallbacks, shopping, stay history, sharing, skip, head home, undo and upgrades. The release-specific browser suite exercises backup import and recovery, storage failure, two tabs, offline entry, a server returning 503, extended pagination, weather ranking and the current-day navigation controls.

The scenario and coverage reports separate complete itineraries, reported alternatives and gaps. A mapped place does not establish a current price, overnight permission or an available pitch.

## Remaining field checks and coverage

- Run the Home Screen update and a no-signal reopen on a physical iPhone 15 with the owner's existing journeys and pins. Browser-engine tests use isolated profiles.
- Availability, exact entrances, on-site signs and current tariffs still depend on local information. Some strict free-only searches cannot produce two suitable nights.
- Routing uses a car profile. Van height, width and weight restrictions for the full road network are outside that provider's data. Ferry crossings require separate planning.
- Warnings and tides open the official online services. ROAM does not monitor warnings in the background or calculate a safe tidal crossing time. Weather, fuel freshness, new map tiles and live directions depend on their providers.
- Parking, admission and tolls may be unknown. The planner distinguishes a subtotal from a complete estimate. Signed walking grades, opening hours and facilities remain incomplete across the catalogue.

Operator source for Portrush: https://causewaycoastandglens.gov.uk/see-do/caravan-parks/sandhill-drive-motorhome-park
