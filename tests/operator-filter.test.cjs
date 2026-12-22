const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const operators = require('../dist/operator-filter.js');
const core = require('../dist/facility-explorer.js');
const spatial = require('../dist/spatial-explorer.js');
const table = require('../dist/area-facilities.js');
function readData(file) {
  const raw = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  return JSON.parse(raw.slice(raw.indexOf('=') + 1).trim().replace(/;$/, ''));
}

test('operator choices include all and unknown, retain exact company distinctions, and escape names', () => {
  const records = [{ operator: 'Amazon' }, { operator: 'Amazon Web Services' }, { operator: 'Amazon' }, { operator: '  Equinix ' }, { operator: '' }, { operator: null }, {}];
  const choices = operators.choices(records);
  assert.deepEqual(choices, ['', 'Amazon', 'Amazon Web Services', 'Equinix', 'Unknown']);
  assert.equal(records.filter(f => operators.matchesOperator(f, '')).length, 7);
  assert.equal(records.filter(f => operators.matchesOperator(f, 'Amazon')).length, 2);
  assert.equal(records.filter(f => operators.matchesOperator(f, 'Unknown')).length, 3);
  assert.equal(records.filter(f => operators.matchesOperator(f, 'Equinix')).length, 1);
  assert.equal(records.filter(f => operators.matchesOperator(f, 'missing')).length, 0);
  assert.deepEqual(operators.searchChoices(choices, ' aMaZ '), ['Amazon', 'Amazon Web Services']);
  const html = operators.optionsMarkup(['', '<img onerror="bad">'], '<img onerror="bad">');
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img onerror=&quot;bad&quot;&gt;/);
});

test('searching the operator list keeps the active selection and all-operators option available', () => {
  const choices = ['', 'Amazon', 'Equinix', 'Unknown'];
  const html = operators.optionsMarkup(choices, 'Equinix', 'amaz');
  assert.match(html, /value="">All operators/);
  assert.match(html, /value="Equinix" selected/);
  assert.match(html, /value="Amazon"/);
  assert.doesNotMatch(html, /value="Unknown"/);
  assert.deepEqual(operators.searchChoices(choices, 'not a company'), []);
  assert.match(operators.optionsMarkup(choices, 'Equinix', 'not a company'), /value="Equinix" selected/);
});

test('company maps, capacities, and selected-area tables reconcile for both spatial datasets', () => {
  const national = readData('dist/dashboard-data.js');
  const hex = readData('dist/hex/hex-data.js');
  const va = readData('dist/virginia/county-data.js');
  const assignments = new Map(hex.facilityHex.map(f => [f.id, f.hexId]));
  const hexRecords = national.facilities.map(f => ({ ...f, hexId: assignments.get(f.id) }));
  for (const [cells, records, key, count] of [[hex.cells, hexRecords, 'hexId', 87], [va.cells, va.facilities, 'countyId', 53]]) {
    const company = records.filter(f => operators.matchesOperator(f, 'Amazon'));
    assert.equal(company.length, count);
    for (const matches of [company, company.filter(f => f.phase === 'Operating' && f.dateCreated?.slice(0, 4) <= '2025'), []]) {
      spatial.aggregateFacilities(cells, matches, key);
      assert.equal(cells.reduce((n, c) => n + c.facilityCount, 0), matches.length);
      const summary = core.capacitySummary(matches);
      assert.ok(Math.abs(cells.reduce((n, c) => n + (c.reportedMw || 0), 0) - (summary.mw || 0)) < 0.001);
      assert.equal(cells.reduce((n, c) => n + c.knownMwCount, 0), summary.known);
      for (const cell of cells) {
        const rows = table.areaRows(matches, key, cell.id);
        assert.equal(rows.length, cell.facilityCount);
        assert.ok(rows.every(f => f.operator === 'Amazon'));
        if (!rows.length) assert.equal(cell.reportedMw, 0);
        else if (rows.every(f => f.mw === null)) assert.equal(cell.reportedMw, null);
      }
    }
  }
});

test('share links retain operator selection with table search and fall back safely for stale names', () => {
  const defaults = { ...table.defaults, operator: '', county: '', year: 2026 };
  const choices = { operator: ['', 'Amazon', 'Unknown'], county: ['', '51107'], sort: table.sortKeys };
  const state = { ...defaults, operator: 'Amazon', county: '51107', query: 'campus', sort: 'operator', page: 2 };
  assert.deepEqual(core.readState(core.writeState(state, defaults), defaults, choices), state);
  assert.equal(core.readState('?operator=Unknown', defaults, choices).operator, 'Unknown');
  assert.equal(core.readState('?operator=not-listed', defaults, choices).operator, '');
  assert.equal(core.readState('?county=51107', defaults, choices).operator, '');
  assert.equal(operators.csvCell('Company "A", LLC'), '"Company ""A"", LLC"');
  assert.equal(operators.csvCell('=Company'), '"\'=Company"');
  const csv = table.facilityCsv([{ id: 'a', name: 'Campus', operator: 'Amazon', mw: null }], { areaId: '51107', operatorFilter: 'Amazon' }, 'https://example.test/virginia/');
  assert.match(csv, /"operator_filter"/);
  assert.match(csv, /"Amazon","https:\/\/example.test\/\?facility=a"/);
});
