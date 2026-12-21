const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const core = require('../dist/facility-explorer.js');
const spatial = require('../dist/spatial-explorer.js');
function readData(file) {
  const raw = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  return JSON.parse(raw.slice(raw.indexOf('=') + 1).trim().replace(/;$/, ''));
}

test('area capacity separates lifecycle groups and distinguishes no facilities, unknown MW and reported zero', () => {
  const cells = ['mixed', 'unknown', 'empty', 'zero'].map(id => ({ id, hvLineKm: 123 }));
  const records = [
    { area: 'mixed', phase: 'Operating', mw: 10, directOpposition: 1 },
    { area: 'mixed', phase: 'Operating', mw: null },
    { area: 'mixed', phase: 'Proposed', mw: 30 },
    { area: 'mixed', phase: 'Expanding', mw: 99 },
    { area: 'mixed', phase: 'Suspended', mw: 200 },
    { area: 'mixed', phase: 'Cancelled', mw: 500 },
    { area: 'unknown', phase: 'Operating', mw: null },
    { area: 'zero', phase: 'Operating', mw: 0 },
    { area: 'unmapped', phase: 'Operating', mw: 1000 }
  ];
  spatial.aggregateFacilities(cells, records, 'area');
  const [mixed, unknown, empty, zero] = cells;
  assert.equal(mixed.facilityCount, 6);
  assert.equal(mixed.operatingMw, 10);
  assert.equal(mixed.operatingKnownMwCount, 1);
  assert.equal(mixed.operatingCount, 2);
  assert.equal(mixed.pipelineMw, 30);
  assert.equal(mixed.expandingMw, 99);
  assert.equal(mixed.suspendedMw, 200);
  assert.equal(mixed.cancelledMw, 500);
  assert.equal(mixed.directOppositionCount, 1);
  assert.equal(unknown.reportedMw, null);
  assert.equal(unknown.operatingMw, null);
  assert.equal(unknown.pipelineMw, 0);
  assert.equal(empty.reportedMw, 0);
  assert.equal(zero.operatingMw, 0);
  assert.equal(zero.operatingKnownMwCount, 1);
  spatial.aggregateFacilities(cells, records.filter(row => row.phase === 'Proposed'), 'area');
  assert.equal(mixed.facilityCount, 1);
  assert.equal(mixed.operatingMw, 0);
  assert.equal(mixed.expandingCount, 0);
  assert.equal(mixed.pipelineMw, 30);
  assert.equal(mixed.hvLineKm, 123);
});

test('both spatial datasets reconcile with national definitions and retain all mapped records', () => {
  const national = readData('dist/dashboard-data.js');
  const hex = readData('dist/hex/hex-data.js');
  const va = readData('dist/virginia/county-data.js');
  const assignment = new Map(hex.facilityHex.map(row => [row.id, row.hexId]));
  spatial.aggregateFacilities(hex.cells, national.facilities.map(row => ({ ...row, hexId: assignment.get(row.id) })), 'hexId');
  spatial.aggregateFacilities(va.cells, va.facilities, 'countyId');
  for (const [cells, records, expectedCount] of [[hex.cells, national.facilities, 1734], [va.cells, va.facilities, 466]]) {
    const expected = core.capacitySummary(records);
    assert.equal(cells.reduce((sum, cell) => sum + cell.facilityCount, 0), expectedCount);
    assert.equal(cells.reduce((sum, cell) => sum + cell.knownMwCount, 0), expected.known);
    assert.ok(Math.abs(cells.reduce((sum, cell) => sum + (cell.operatingMw || 0), 0) - expected.operating.mw) < 0.001);
    assert.ok(Math.abs(cells.reduce((sum, cell) => sum + (cell.pipelineMw || 0), 0) - expected.pipeline.mw) < 0.001);
    assert.ok(cells.some(cell => cell.facilityCount > 0 && cell.reportedMw === null));
  }
  assert.equal(core.capacitySummary(va.facilities).known, 47);
  assert.equal(core.capacitySummary(va.facilities).pipeline.mw, 13082);
  const visibleIds = new Set(hex.cells.filter(cell => cell.state === 'VA' && cell.landFraction >= 0.5).map(cell => cell.id));
  const visibleRecords = national.facilities.filter(f => visibleIds.has(assignment.get(f.id)));
  assert.equal(core.capacitySummary(visibleRecords).count, hex.cells.filter(cell => visibleIds.has(cell.id)).reduce((sum, cell) => sum + cell.facilityCount, 0));
});

test('capacity outcome definitions and detail markup preserve uncertainty', () => {
  const source = readData('dist/virginia/county-data.js').variables;
  const revised = spatial.capacityVariables(source);
  assert.equal(revised.filter(v => v.key === 'reportedMw').length, 1);
  assert.match(revised.find(v => v.key === 'reportedMw').label, /all statuses/);
  assert.match(revised.find(v => v.key === 'operatingMw').missing, /unknown, not zero/);
  assert.match(revised.find(v => v.key === 'pipelineMw').definition, /Development, Proposed, and Pre-proposal/);
  assert.ok(spatial.capacityExportKeys.includes('cancelledMw'));
  const html = spatial.capacityMarkup(core.capacitySummary([{ phase: 'Operating', mw: null }]), '<County>', true);
  assert.match(html, /&lt;County&gt;/);
  assert.doesNotMatch(html, /<County>/);
  assert.match(html, /0 of 1 facilities \(0\.0%\)/);
  assert.match(html, /<strong>—<\/strong>/);
  assert.match(html, /Unknown capacity is never counted as zero/);
});

function sharingHarness(search, defaults, choices) {
  const events = {}, elements = {};
  for (const id of ['shareView', 'shareStatus', 'shareLink']) elements[id] = {
    textContent: '', hidden: true, value: '', addEventListener(type, fn) { events[`${id}:${type}`] = fn; },
    focus() { this.focused = true; }, select() { this.selected = true; }
  };
  const env = {
    location: { pathname: '/hex/', search, hash: '', href: `https://example.test/hex/${search}` },
    document: { getElementById: id => elements[id], addEventListener(type, fn) { events[`document:${type}`] = fn; } },
    history: { replaceState(_, unused, url) {
      const parsed = new URL(url, 'https://example.test');
      Object.assign(env.location, { search: parsed.search, href: parsed.href });
    } },
    queueMicrotask, addEventListener(type, fn) { events[type] = fn; },
    navigator: { clipboard: { async writeText(value) { env.copied = value; } } }
  };
  let state = structuredClone(defaults);
  const sharing = spatial.createSharing({ defaults, choices, read: () => state, apply: saved => { state = saved; } }, env);
  return { env, events, elements, sharing, state: () => state };
}

test('hex share state restores geography, empty categories, measures, points and timeline; back restores defaults', async () => {
  const defaults = { state: '', land: '0', hex: '', status: ['Operating', 'Proposed'], activity: ['Existing', 'Active pipeline'],
    capacity: ['Unknown', 'Small (0-10 MW)'], power: ['Grid', 'Unknown'], outcome: 'facilityCount', comparison: 'hvLineKm', display: 'outcome', points: false, basis: 'inventory', year: 2026 };
  const choices = { state: ['', 'VA'], land: ['0', '0.25', '0.5'], hex: ['', 'HEX_1'], outcome: ['facilityCount', 'pipelineMw'], comparison: ['hvLineKm', 'waterFactor'], display: ['outcome', 'comparison', 'bivariate'], basis: ['inventory', 'online'] };
  const wanted = { ...defaults, state: 'VA', land: '0.5', hex: 'HEX_1', status: [], capacity: ['Unknown'], power: ['Grid'], outcome: 'pipelineMw', comparison: 'waterFactor', display: 'bivariate', points: true, basis: 'online', year: 2025 };
  const harness = sharingHarness(`?${core.writeState(wanted, defaults)}`, defaults, choices);
  harness.sharing.restore();
  assert.deepEqual(harness.state(), wanted);
  await harness.events['shareView:click']();
  assert.equal(harness.env.copied, harness.env.location.href);
  assert.equal(harness.elements.shareStatus.textContent, 'View link copied');
  harness.env.location.search = '';
  harness.events.popstate();
  assert.deepEqual(harness.state(), defaults);
  harness.env.navigator.clipboard.writeText = async () => { throw new Error('Unavailable'); };
  await harness.events['shareView:click']();
  assert.equal(harness.elements.shareLink.value, harness.env.location.href);
  assert.equal(harness.elements.shareLink.hidden, false);
  assert.equal(harness.elements.shareLink.selected, true);
});

test('county share state rejects malformed geography and analysis values', () => {
  const defaults = { county: '', outcome: 'facilityCount', comparison: 'hvLineKm', display: 'outcome', points: false, basis: 'inventory', year: 2026 };
  const choices = { county: ['', '51059'], outcome: ['facilityCount', 'operatingMw'], comparison: ['hvLineKm'], display: ['outcome', 'bivariate'], basis: ['inventory', 'online'] };
  const harness = sharingHarness('?county=51059&outcome=operatingMw&display=bad&comparison=bad&basis=online&year=bad&points=1', defaults, choices);
  harness.sharing.restore();
  assert.deepEqual(harness.state(), { ...defaults, county: '51059', outcome: 'operatingMw', basis: 'online', points: true });
  harness.env.location.search = '?county=missing&outcome=__proto__';
  harness.events.popstate();
  assert.deepEqual(harness.state(), defaults);
});
