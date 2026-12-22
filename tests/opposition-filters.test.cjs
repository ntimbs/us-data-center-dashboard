const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const filters = require('../dist/opposition/filter-state.js');
const model = require('../dist/opposition/model.js');
const chips = require('../dist/view-filters.js');
const { events, facilities } = JSON.parse(fs.readFileSync(require('node:path').join(__dirname, '../dist/opposition/data.json')));

test('opposition defaults preserve the separate moratorium, reviewed-topic, and state samples', () => {
  for (const [mode, count] of [['counties', 595], ['topics', 412], ['states', 879]]) {
    const defaults = filters.defaultsForMode(mode);
    assert.equal(model.filterEvents(events, defaults).length, count);
    assert.deepEqual(filters.describeFilters(defaults, mode), []);
    assert.deepEqual(filters.describeFilters({ ...defaults, color: 'scope', sort: 'place', event: 'EVT_0417' }, mode), []);
  }
  assert.equal(filters.describeFilters({ ...filters.defaultsForMode('counties'), action: 'Ban' }, 'counties').length, 0, 'The map fixes the action to Moratorium; it is not a removable filter');
});

test('opposition chips distinguish topic evidence, reviewed concerns, facility context and date restrictions', () => {
  const state = { ...filters.defaultsForMode('topics'), q: 'water', state: 'MI', county: 'MI:washtenaw', status: '@active', review: 'checked', pipeline: 'proposed', concern: 'Water', topic: 'environment', topicBasis: 'workbook', facility: 'dc_9b8142c8c671', from: '2025-01-01', through: '2026-12-10', undated: false };
  const labels = { state: 'Michigan', county: 'Washtenaw', status: 'Active', review: 'Status / other source checks', pipeline: 'Proposed facilities only', topic: 'Environment', topicBasis: 'Original workbook tags', facility: 'Example facility' };
  const described = filters.describeFilters(state, 'topics', (key, value) => labels[key] || value);
  assert.deepEqual(described.map(c => c.key), ['q', 'state', 'county', 'status', 'review', 'pipeline', 'topicBasis', 'topic', 'concern', 'facility', 'dates', 'undated']);
  assert.equal(described.find(c => c.key === 'state').clearLabel, 'Clear state and county filters: Michigan');
  assert.equal(described.find(c => c.key === 'topicBasis').label, 'Topic evidence: Original workbook tags');
  assert.equal(described.find(c => c.key === 'dates').label, 'Reported dates: 2025-01-01 to 2026-12-10');
  assert.equal(described.find(c => c.key === 'undated').label, 'Undated records: Excluded');
  const hostile = filters.describeFilters({ ...filters.defaultsForMode('states'), q: '"><img src=x onerror=bad>' }, 'states');
  assert.doesNotMatch(chips.chipsMarkup(hostile), /<img/);
});

test('individual clears respect state/county dependencies and keep independent evidence filters', () => {
  const state = { ...filters.defaultsForMode('topics'), state: 'MI', county: 'MI:washtenaw', topicBasis: 'workbook', topic: 'environment', review: 'checked', facility: 'dc_9b8142c8c671', from: '2025-01-01', through: '2026-12-10', undated: false };
  assert.deepEqual(filters.resetFilters(state, 'topics', 'state'), { ...state, state: '', county: '' });
  assert.deepEqual(filters.resetFilters(state, 'topics', 'county'), { ...state, county: '' });
  assert.deepEqual(filters.resetFilters(state, 'topics', 'dates'), { ...state, from: '', through: '' });
  assert.deepEqual(filters.resetFilters(state, 'topics', 'undated'), { ...state, undated: true });
  assert.deepEqual(filters.resetFilters(state, 'topics', 'topicBasis'), { ...state, topicBasis: 'reviewed' });
  assert.deepEqual(filters.resetFilters(state, 'topics', 'facility'), { ...state, facility: '' });
  assert.deepEqual(filters.resetFilters(state, 'topics', '__proto__'), state);
  assert.equal(state.state, 'MI');
});

test('clear all restores each view without dropping map settings, sorting or open records', () => {
  for (const mode of ['counties', 'topics', 'states']) {
    const state = { ...filters.defaultsForMode(mode), q: 'water', state: 'MI', county: 'MI:washtenaw', status: '@active', review: 'checked', pipeline: 'yes', facility: 'dc_9b8142c8c671', from: '2025-01-01', through: '2026-12-10', undated: false, map: mode, color: 'scope', sort: 'proposed', event: 'EVT_0417' };
    const next = filters.resetFilters(state, mode, 'all');
    assert.deepEqual(next, { ...filters.defaultsForMode(mode), map: mode, color: 'scope', sort: 'proposed', event: 'EVT_0417' });
    assert.deepEqual(filters.describeFilters(next, mode), []);
    assert.ok(model.filterEvents(events, next).length > model.filterEvents(events, state, facilities[state.facility]).length);
  }
});
