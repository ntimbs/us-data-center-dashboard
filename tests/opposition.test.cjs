const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const model = require('../dist/opposition/model.js');
const { events, facilities, meta } = JSON.parse(fs.readFileSync(new URL('../dist/opposition/data.json', 'file://' + __filename)));

test('undated records, date bounds and empty ranges are explicit', () => {
  assert.equal(model.filterEvents(events, {}).length, 879);
  assert.equal(model.filterEvents(events, { undated: false }).length, 749);
  const range = { from: '2026-11-01', through: '2026-12-10', undated: false };
  assert.ok(model.filterEvents(events, range).every(e => e.eventDate >= range.from && e.eventDate <= range.through));
  assert.equal(model.filterEvents(events, { from: '2027-01-01', through: '2026-01-01' }).length, 0);
});
test('state, county, verified concerns and review filters combine', () => {
  const rows = model.filterEvents(events, { state: 'MI', county: 'MI:washtenaw', review: 'checked', concern: 'Water' });
  assert.deepEqual(rows.map(e => e.id), ['EVT_0417']);
  assert.equal(model.filterEvents(events, { state: 'HI' }).length, 0);
  assert.ok(model.filterEvents(events, { review: 'unreviewed' }).every(e => !e.reviewedAt));
});
test('facility context includes direct evidence once and excludes other counties', () => {
  const facility = facilities.dc_9b8142c8c671;
  const rows = model.filterEvents(events, {}, facility);
  assert.equal(rows.filter(e => e.id === 'EVT_0417').length, 1);
  assert.ok(rows.every(e => e.state === 'MI'));
  assert.ok(!rows.some(e => e.id === 'EVT_0403'));
});
test('sort leaves undated records last and does not mutate the collection', () => {
  const original = events[0].id;
  for (const order of ['newest', 'oldest']) assert.equal(model.sortEvents(events, order).at(-1).eventDate, null);
  assert.equal(events[0].id, original);
});
test('CSV retains source provenance and neutralizes spreadsheet formulas', () => {
  const row = { ...events[0], jurisdiction: '=HYPERLINK("https://example.org")' };
  const csv = model.toCsv([row], meta.importedAt);
  assert.ok(csv.includes('"\'=HYPERLINK('));
  assert.ok(csv.includes(row.sources[0]));
  assert.ok(csv.includes('"source_checked_at"'));
  assert.ok(csv.includes('"2026-12-10"'));
});

test('county map separates reported enactments from scheduled and proposed actions', () => {
  const { eventAssociations } = JSON.parse(fs.readFileSync(new URL('../dist/opposition/counties.json', 'file://' + __filename)));
  const defaults = model.filterEvents(events, { action: 'Moratorium', status: 'Enacted; current status unverified' });
  assert.equal(defaults.length, 526);
  assert.ok(!defaults.some(e => e.id === 'EVT_0146'));
  const summary = model.countySummary(defaults, eventAssociations);
  assert.equal(summary.mapped + summary.unmapped, defaults.length);
  assert.equal([...summary.counties.values()].reduce((n, c) => n + c.county + c.local, 0), summary.mapped);
  assert.equal(new Set([...summary.counties.values()].flatMap(c => c.ids)).size, summary.mapped);
  const allStatuses = model.countySummary(events, eventAssociations);
  assert.equal(allStatuses.mapped + allStatuses.unmapped, 595);
  assert.ok(allStatuses.counties.get('26161').local > 0);
});

test('county counts keep municipal context separate and omit other action types', () => {
  const rows = [{ id: 'a', action: 'Moratorium' }, { id: 'b', action: 'Moratorium' }, { id: 'c', action: 'Ban' }, { id: 'd', action: 'Moratorium' }];
  const summary = model.countySummary(rows, { a: { countyId: '01043', scope: 'county' }, b: { countyId: '01043', scope: 'local' }, c: { countyId: '01043', scope: 'county' } });
  assert.deepEqual(summary.counties.get('01043'), { county: 1, local: 1, ids: ['a', 'b'] });
  assert.equal(summary.unmapped, 1);
  assert.equal(summary.mapped, 2);
});
