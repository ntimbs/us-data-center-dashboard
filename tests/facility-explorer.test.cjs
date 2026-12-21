const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const explorer = require('../dist/facility-explorer.js');

test('capacity separates operating, pipeline and expansion without treating missing values as zero', () => {
  const result = explorer.capacitySummary([
    { phase: 'Operating', mw: 10 }, { phase: 'Operating', mw: null },
    { phase: 'Development', mw: 20 }, { phase: 'Proposed', mw: 30 }, { phase: 'Pre-proposal', mw: 0 },
    { phase: 'Expanding', mw: 500 }, { phase: 'Suspended', mw: 100 }, { phase: 'Cancelled', mw: 200 },
    { phase: 'Operating', mw: '40' }, { phase: 'Operating', mw: NaN }, { phase: null, mw: null }
  ]);
  assert.deepEqual(result.operating, { count: 4, known: 1, unknown: 3, mw: 10 });
  assert.deepEqual(result.pipeline, { count: 3, known: 3, unknown: 0, mw: 50 });
  assert.equal(result.known, 7);
  assert.equal(result.phases.reduce((sum, phase) => sum + phase.count, 0), result.count);
  assert.equal(result.phases.find(row => row.phase === 'Expanding').mw, 500);
});

test('empty, all-unknown and reported zero selections remain distinguishable', () => {
  assert.deepEqual(explorer.capacitySummary([]).operating, { count: 0, known: 0, unknown: 0, mw: null });
  assert.equal(explorer.capacitySummary([{ phase: 'Operating', mw: null }]).operating.mw, null);
  assert.equal(explorer.capacitySummary([{ phase: 'Operating', mw: 0 }]).operating.mw, 0);
});

test('current inventory capacity reconciles across every phase', () => {
  const raw = fs.readFileSync(path.join(__dirname, '../dist/dashboard-data.js'), 'utf8');
  const { facilities } = JSON.parse(raw.slice(raw.indexOf('=') + 1).trim().replace(/;$/, ''));
  const result = explorer.capacitySummary(facilities);
  assert.equal(result.count, 1734);
  assert.equal(result.known, 697);
  assert.equal(result.operating.count, 536);
  assert.equal(result.operating.known, 207);
  assert.ok(Math.abs(result.operating.mw - 22954.725) < 0.001);
  assert.equal(result.pipeline.count, 976);
  assert.equal(result.pipeline.known, 401);
  assert.equal(result.pipeline.mw, 255924);
  assert.equal(result.phases.reduce((sum, phase) => sum + phase.known, 0), result.known);
  assert.ok(Math.abs(result.phases.reduce((sum, phase) => sum + (phase.mw || 0), 0) - result.mw) < 0.001);
});

test('capacity sorting is numeric, stable and keeps unknowns last in both directions', () => {
  const rows = [
    { id: 'a', name: 'Alpha', mw: null }, { id: 'b', name: 'Bravo', mw: 100 },
    { id: 'c', name: 'Charlie', mw: 9 }, { id: 'd', name: 'Delta', mw: 0 },
    { id: 'e', name: 'Echo', mw: 100 }
  ];
  assert.deepEqual(explorer.sortFacilities(rows, 'mw', 'asc').map(row => row.id), ['d', 'c', 'b', 'e', 'a']);
  assert.deepEqual(explorer.sortFacilities(rows, 'mw', 'desc').map(row => row.id), ['b', 'e', 'c', 'd', 'a']);
  assert.deepEqual(rows.map(row => row.id), ['a', 'b', 'c', 'd', 'e']);
  assert.deepEqual(explorer.sortFacilities([{ name: 'Site 10' }, { name: 'Site 2' }]).map(row => row.name), ['Site 2', 'Site 10']);
});

const defaults = {
  q: '', state: '', view: 'status', basis: 'inventory', year: 2026,
  status: ['Operating', 'Proposed'], capacity: ['Small (0-10 MW)', 'Hyperscale (100-999 MW)', 'Unknown'],
  billStatus: ['Active', 'Pass'], transmission: false, facility: '', sort: 'name', direction: 'asc', page: 1
};
const choices = { state: ['', 'VA', 'CA'], view: ['status', 'generation'], basis: ['inventory', 'online'],
  facility: ['', 'dc_123'], sort: explorer.sortKeys, direction: ['asc', 'desc'] };

test('share links round-trip search punctuation, empty groups, timeline, selection and sort', () => {
  const state = { ...defaults, q: 'A&B / <Campus> + 1', state: 'VA', view: 'generation', basis: 'online', year: 2025,
    status: ['Proposed'], capacity: [], billStatus: [], transmission: true, facility: 'dc_123', sort: 'mw', direction: 'desc', page: 2 };
  const query = explorer.writeState(state, defaults);
  assert.match(query, /capacity=&/);
  assert.deepEqual(explorer.readState(query, defaults, choices), state);
  assert.deepEqual(explorer.readState(explorer.writeState(defaults, defaults), defaults, choices), defaults);
});

test('malformed links ignore unsupported values, duplicates and invalid numbers', () => {
  const state = explorer.readState('?state=XX&view=bad&year=NaN&page=-5&status=Proposed&status=Proposed&status=Invalid&sort=__proto__&direction=up&facility=missing', defaults, choices);
  assert.equal(state.state, '');
  assert.equal(state.view, 'status');
  assert.equal(state.year, 2026);
  assert.equal(state.page, 1);
  assert.deepEqual(state.status, ['Proposed']);
  assert.equal(state.sort, 'name');
  assert.equal(state.direction, 'asc');
  assert.equal(state.facility, '');
  assert.deepEqual(explorer.readState('?status=invalid', defaults, choices).status, defaults.status);
  assert.deepEqual(explorer.readState('?status=', defaults, choices).status, []);
});
