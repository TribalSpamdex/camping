# V1.1.38 photo expansion: candidate stage only

Baseline main: d3c37e267c8950a912f3fa7096af1e05a9ce25b4 (V1.1.37).
104 records: 101 place, 2 locality, 1 representative. First targets: Northumberland National Park, Woolacombe, Llyn Gwynant.

The gap collector prioritises missing records, then representative and locality records, and leaves approved exact photos alone unless specifically requested. It uses Commons text and geographic search, including Geograph images indexed in Commons. It collects only the existing collector's allowed reusable licences, author, source and licence URL. Coordinates and query relevance do not constitute visual approval. It does not query or copy Google Maps or send search data from a device. No new running costs.

Run: python scripts/collect_photo_gaps.py
Target specific destinations: python scripts/collect_photo_gaps.py --ids d0 d87 d91
Tests: python -m unittest discover -s scripts -p 'test_photo*.py' -v

The workflow generates a candidate manifest, preview hashes and visual contact sheets as an artifact. It cannot publish an app update. Keep V1.1.37 unchanged until candidates have been visually reviewed and accepted. For the next production build, merge approved new previews into a copy of the pinned baseline review artifact using collision-free paths, update the corresponding approvals with exact subjects and precision, preserve untouched approvals, rebuild and verify all assets. Record both acquisition artifacts in release evidence. Run the original browser and update regressions and verify production before declaring V1.1.38 live. If no better candidate is available keep the labelled original photo. No blanket approval for tourism or Google imagery; only individual compatible licences and explicit attribution.

Coverage currently means the static DEST catalogue, not every UK location. Future destinations should be appended with stable IDs and matching reviewed photos, not silently represented by unrelated images. Existing photo byte budgets and offline cache must remain intact.

## Reviewed increment
Run 46879927501, artifact 15602299103: 18 previews, six per target; 15/15 offline photo tests passed. Visually selected d0-3 (Woolacombe beach), d87-1 (Llyn Gwynant), and d91-3 (Saddlers Knowe). Northumberland geography cross-checked against https://www.geograph.org.uk/gridref/NT8109 and https://www.northumberlandnationalpark.org.uk/discover-explore/places-to-visit/north-tyne-redesdale/otterburn-ranges/. Photo of the landscape does not imply access or overnight permission. All three selections are pinned by exact preview hash and original file title. Release gates remain required; this is not evidence of deployment.
