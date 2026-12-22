const test = require('node:test');
const assert = require('node:assert/strict');
const filters = require('../dist/view-filters.js');
const core = require('../dist/facility-explorer.js');
const defaults = {
  operator: '', state: '', land: '0', basis: 'inventory', year: 2026,
  status: ['Operating', 'Development', 'Expanding', 'Proposed', 'Pre-proposal', 'Suspended', 'Cancelled'],
  activity: ['Existing', 'Active pipeline'], capacity: ['Small', 'Large', 'Unknown'], power: ['Grid', 'Unknown'],
  outcome: 'facilityCount', comparison: 'hvLineKm', display: 'outcome', points: false, hex: '', query: '', sort: 'name', direction: 'asc', page: 1
};

test('chips reflect map restrictions and do not mislabel inspection or display settings as filters', () => {
  assert.deepEqual(filters.describeFilters(defaults, defaults), []);
  assert.deepEqual(filters.describeFilters({ ...defaults, status: [...defaults.status].reverse(), hex: 'HEX_1', query: 'Amazon', outcome: 'pipelineMw', points: true }, defaults), []);
  const state = { ...defaults, operator: 'Microsoft', state: 'VA', land: '0.5', status: ['Operating'], activity: [], capacity: ['Unknown'], power: ['Grid'], basis: 'online', year: 2025 };
  const chips = filters.describeFilters(state, defaults);
  assert.deepEqual(chips.map(c => c.key), ['operator', 'state', 'land', 'status', 'activity', 'capacity', 'power', 'timeline']);
  assert.equal(chips.find(c => c.key === 'land').label, 'Land share: 50% or more');
  assert.equal(chips.find(c => c.key === 'activity').label, 'Activity: None');
  assert.match(chips.find(c => c.key === 'timeline').label, /Online \/ active through 2025/);
  const almostAll = filters.describeFilters({ ...defaults, status: defaults.status.filter(s => s !== 'Cancelled') }, defaults);
  assert.equal(almostAll[0].label, 'Status: All except Cancelled');
  assert.match(almostAll[0].title, /Operating, Development/);
});

test('clearing one chip restores only that filter and clearing timeline restores its basis and year together', () => {
  const state = { ...defaults, operator: 'Microsoft', state: 'VA', status: [], basis: 'online', year: 2025, hex: 'HEX_1', query: 'campus', sort: 'operator', page: 2 };
  assert.deepEqual(filters.resetFilterState(state, defaults, 'operator'), { ...state, operator: '' });
  assert.deepEqual(filters.resetFilterState(state, defaults, 'status'), { ...state, status: defaults.status });
  assert.deepEqual(filters.resetFilterState(state, defaults, 'timeline'), { ...state, basis: 'inventory', year: 2026 });
  assert.deepEqual(filters.resetFilterState(state, defaults, '__proto__'), state);
  assert.deepEqual(state.status, []);
});

test('clear filters preserves the map measures, selected area, and table settings and round-trips through share links', () => {
  const state = { ...defaults, operator: 'Amazon', state: 'VA', land: '0.25', status: [], activity: [], basis: 'online', year: 2025,
    outcome: 'pipelineMw', comparison: 'waterFactor', display: 'bivariate', points: true, hex: 'HEX_1', query: 'campus', sort: 'mw', direction: 'desc', page: 2 };
  const cleared = filters.resetFilterState(state, defaults, 'all');
  assert.deepEqual(filters.describeFilters(cleared, defaults), []);
  for (const key of ['outcome', 'comparison', 'display', 'points', 'hex', 'query', 'sort', 'direction', 'page']) assert.deepEqual(cleared[key], state[key]);
  assert.deepEqual(core.readState(core.writeState(cleared, defaults), defaults), cleared);
  cleared.status.pop();
  assert.equal(defaults.status.length, 7, 'Restored arrays must not mutate the default selection');
  const vaDefaults = { operator: '', basis: 'inventory', year: 2026, county: '', query: '' };
  const va = filters.resetFilterState({ ...vaDefaults, operator: 'Amazon', county: '51107', query: 'campus', basis: 'online', year: 2024 }, vaDefaults, 'all');
  assert.deepEqual(va, { ...vaDefaults, county: '51107', query: 'campus' });
});

test('chip markup escapes operator names and includes descriptive keyboard-accessible clear controls', () => {
  const html = filters.chipsMarkup(filters.describeFilters({ ...defaults, operator: '"><img onerror=bad>' }, defaults));
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&quot;&gt;&lt;img onerror=bad&gt;/);
  assert.match(html, /type="button"/);
  assert.match(html, /aria-label="Clear operator filter:/);
  assert.match(filters.chipsMarkup([]), /No active filters/);
});

test('national search and layer filters have clear labels and reset independently', () => {
  const national = { ...defaults, q: '', topic: '', billStatus: ['Active', 'Pass', 'Fail', 'Veto'], generation: '', view: 'status', hazard: 'risk', opposition: 'evidence', transmission: false, facility: '' };
  const policy = { ...national, q: 'Microsoft', view: 'policy', topic: 'Water', billStatus: ['Pass', 'Veto'] };
  assert.deepEqual(filters.describeFilters(policy, national).map(c => c.label), ['Search: Microsoft', 'Bill status: Passed, Vetoed', 'Bill topic: Water']);
  assert.deepEqual(filters.resetFilterState(policy, national, 'q'), { ...policy, q: '' });
  assert.deepEqual(filters.resetFilterState(policy, national, 'topic'), { ...policy, topic: '' });
  assert.deepEqual(filters.resetFilterState(policy, national, 'billStatus'), { ...policy, billStatus: national.billStatus });
  const generation = { ...national, view: 'generation', generation: 'Natural gas', transmission: true };
  assert.equal(filters.describeFilters(generation, national)[0].label, 'Plant source: Natural gas');
  assert.deepEqual(filters.resetFilterState(generation, national, 'generation'), { ...generation, generation: '' });
});

test('national clear filters resets search and layer restrictions while preserving the view and facility', () => {
  const national = { ...defaults, q: '', topic: '', billStatus: ['Active', 'Pass', 'Fail', 'Veto'], generation: '', view: 'status', hazard: 'risk', opposition: 'evidence', transmission: false, facility: '' };
  const state = { ...national, q: 'Microsoft', state: 'VA', status: ['Operating'], basis: 'online', year: 2025,
    topic: 'Water', billStatus: [], generation: 'Natural gas', view: 'generation', hazard: 'heat', opposition: 'house2026', transmission: true, facility: 'DC_1', sort: 'mw', direction: 'desc' };
  const cleared = filters.resetFilterState(state, national, 'all');
  assert.deepEqual(filters.describeFilters(cleared, national), []);
  for (const key of ['view', 'hazard', 'opposition', 'transmission', 'facility', 'sort', 'direction']) assert.equal(cleared[key], state[key]);
  assert.deepEqual(core.readState(core.writeState(state, national), national), state);
  assert.deepEqual(core.readState(core.writeState(cleared, national), national), cleared);
  assert.doesNotMatch(filters.chipsMarkup(filters.describeFilters({ ...national, q: '"><img src=x>' }, national)), /<img/);
});
