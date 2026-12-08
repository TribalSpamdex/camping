// Count distinct stopovers which qualify under the planner's free filter.
const fs = require('node:fs');
const vm = require('node:vm');
const E = require('../roam-engine');
const access = require('../destination-access');
const land = require('../destination-land');
const meta = require('../activity-data');
const html = fs.readFileSync('index.html', 'utf8');
const destinations = vm.runInNewContext(html.match(/const DEST=(\[[\s\S]*?\])\.map\(\(d,i\)=>/)[1]);
const settings = {height: 2.8, width: 2.1, length: 6, weight: 3400, selfContained: true};
const date = process.argv[2] || '2026-12-08';
const curated = JSON.parse(fs.readFileSync(process.argv[3] || 'overnight-verified.json')).stops;
const mapped = require('../overnight-open.json').elements.map(E.classify).filter(Boolean);
const exclusions = JSON.parse(fs.readFileSync(process.argv[4] || 'overnight-exclusion-reports.json'));
const priced = [...curated, ...mapped].map(r => E.pricedStop(r, date));
const blocked = [...exclusions, ...priced.filter(r => r.prohibited || r.requiredPurchase || r.hostTermsUnknown || r.tags?.fee === 'yes' || E.nightCharge(r) > 0 || r.kind === 'Campsite')];
const eligible = priced.filter(r =>
  (E.fits(r, settings, date) && E.match(r, 'free', 0) || E.draftEligible(r, settings, date, 'free', 0)) &&
  !blocked.some(b => Math.abs(b.lat-r.lat)<.002 && E.distance(r,b)<.10)
);
for (const r of eligible) r.landArea = access.landArea(r, land);
const counts = {};
destinations.forEach((d,i) => {
  const {country,landArea} = meta.records[i];
  const point = {lat:d[2], lon:d[3]};
  const unique = [];
  for (const r of eligible) {
    if (r.landArea !== landArea || E.road(point,r)>30 || unique.some(x=>E.distance(x,r)<.10)) continue;
    unique.push(r);
  }
  const c = counts[country] ||= {destinations:0,oneOrMore:0,threeOrMore:0};
  c.destinations++; c.oneOrMore += unique.length>=1; c.threeOrMore += unique.length>=3;
});
console.log(JSON.stringify({date,counts},null,2));
