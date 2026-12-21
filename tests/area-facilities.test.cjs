const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const table = require('../dist/area-facilities.js');
const core = require('../dist/facility-explorer.js');
function readData(file) {
  const raw = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  return JSON.parse(raw.slice(raw.indexOf('=') + 1).trim().replace(/;$/, ''));
}
const context = { areaKey: 'countyId', areaId: '51059', areaName: 'Fairfax County', title: 'Facilities in this county', basis: 'inventory', year: 2025 };

test('area rows use only the current filtered records and exact area assignment', () => {
  const rows = [{ id: 'a', countyId: '51059', phase: 'Proposed' }, { id: 'b', countyId: '51600', phase: 'Proposed' }, { id: 'c', countyId: '51059', phase: 'Operating' }];
  assert.deepEqual(table.areaRows(rows.filter(row => row.phase === 'Proposed'), 'countyId', '51059').map(row => row.id), ['a']);
  assert.deepEqual(table.areaRows(rows, 'countyId', ''), []);
  assert.deepEqual(table.areaRows(rows, 'countyId', 'missing'), []);
  assert.equal(rows.length, 3);
});

test('every hex and county roster reconciles with the published area count and national facility IDs', () => {
  const national = readData('dist/dashboard-data.js');
  const hex = readData('dist/hex/hex-data.js');
  const va = readData('dist/virginia/county-data.js');
  const byId = new Map(national.facilities.map(row => [row.id, row]));
  const assignments = new Map(hex.facilityHex.map(row => [row.id, row.hexId]));
  const hexFacilities = national.facilities.map(row => ({ ...row, hexId: assignments.get(row.id) }));
  for (const [cells, records, key, total] of [[hex.cells, hexFacilities, 'hexId', 1734], [va.cells, va.facilities, 'countyId', 466]]) {
    const found = new Set();
    for (const cell of cells) {
      const rows = table.areaRows(records, key, cell.id);
      assert.equal(rows.length, cell.facilityCount, cell.id);
      for (const row of rows) {
        assert.ok(byId.has(row.id));
        assert.equal(found.has(row.id), false, 'A facility must not appear in multiple areas');
        found.add(row.id);
        assert.equal(row.phase, byId.get(row.id).phase);
        assert.equal(row.mw, byId.get(row.id).mw);
        assert.equal(row.operator, byId.get(row.id).operator);
      }
    }
    assert.equal(found.size, total);
  }
});

test('pagination sorts numerically, keeps unknowns last, and clamps invalid or stale pages', () => {
  const records = Array.from({ length: 60 }, (_, i) => ({ id: `dc_${i}`, name: `Site ${i}`, mw: i < 55 ? i : null }));
  const first = table.tablePage(records, { sort: 'mw', direction: 'desc', page: 1 });
  assert.equal(first.rows[0].mw, 54);
  assert.equal(first.rows.length, 25);
  assert.equal(first.total, 60);
  const last = table.tablePage(records, { sort: 'mw', direction: 'desc', page: 99 });
  assert.equal(last.page, 3);
  assert.equal(last.rows.length, 10);
  assert.equal(last.rows[4].mw, 0);
  assert.equal(last.rows[5].mw, null);
  assert.equal(table.tablePage(records, { page: -1 }).page, 1);
  assert.equal(table.tablePage(records, { sort: 'bad', direction: 'bad', page: NaN }).sort, 'name');
  assert.equal(records[0].id, 'dc_0');
  assert.deepEqual(table.tablePage([]).rows, []);
});

test('table markup escapes source text and provides usable links and empty-state controls', () => {
  const id = 'dc_<"&test';
  const html = table.tableMarkup([{ id, name: '<img onerror=bad>', operator: '<svg onload=bad>', phase: '<script>', mw: null }], table.defaults, context);
  assert.doesNotMatch(html, /<img|<script>/);
  assert.match(html, /&lt;img onerror=bad&gt;/);
  assert.doesNotMatch(html, /<svg/);
  assert.match(html, /&lt;svg onload=bad&gt;/);
  assert.match(html, /data-area-sort="operator"/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.equal(new URL(table.facilityHref(id), 'https://example.test/virginia/').searchParams.get('facility'), id);
  assert.match(html, /Unknown/);
  const empty = table.tableMarkup([], table.defaults, context);
  assert.match(empty, /No facilities in this area match/);
  assert.match(empty, /data-area-export disabled/);
  assert.match(empty, /data-area-page="next" disabled/);
  assert.match(empty, /data-area-page="previous" disabled/);
  assert.match(empty, /colspan="4"/);
});

test('shared table state preserves search, sort and page without changing geography', () => {
  const defaults = { ...table.defaults, county: '', year: 2026 };
  const state = { query: 'AWS & Equinix "A"', sort: 'operator', direction: 'desc', page: 4, county: '51107', year: 2025 };
  assert.deepEqual(core.readState(core.writeState(state, defaults), defaults, { sort: table.sortKeys, direction: ['asc', 'desc'], county: ['', '51107'] }), state);
  assert.equal(core.readState('?county=51107', defaults).query, '');
});

test('search matches facility or operator names without case or spacing differences inside the filtered area', () => {
  const records = [
    { id: 'a', countyId: '51059', name: 'Amazon AWS Campus', phase: 'Proposed' },
    { id: 'b', countyId: '51059', name: 'AMAZON   AWS Campus 2', operator: 'Amazon AWS', phase: 'Operating' },
    { id: 'c', countyId: '51600', name: 'Amazon AWS Campus 3', operator: 'Equinix', phase: 'Proposed' },
    { id: 'd', countyId: '51059', name: 'Equinix', operator: 'Equinix', phase: 'Proposed' },
    { id: 'e', countyId: '51059', name: null, operator: 'Equinix', phase: 'Proposed' },
    { id: 'f', countyId: '51059', name: 'East Campus', operator: 'Cloud   Holdings', phase: 'Operating' },
    { id: 'g', countyId: '51059', name: 'West Campus', operator: null, phase: 'Proposed' }
  ];
  const area = table.areaRows(records, 'countyId', '51059');
  assert.deepEqual(table.searchRows(area, ' aMaZoN   aWs ').map(f => f.id), ['a', 'b']);
  assert.deepEqual(table.searchRows(area.filter(f => f.phase === 'Proposed'), 'amazon').map(f => f.id), ['a']);
  assert.deepEqual(table.searchRows(area, 'quin').map(f => f.id), ['d', 'e']);
  assert.deepEqual(table.searchRows(area, ' cLoUd  holdings ').map(f => f.id), ['f']);
  assert.deepEqual(table.searchRows(area.filter(f => f.phase === 'Proposed'), 'holdings'), []);
  assert.equal(table.searchRows(area, '   ').length, area.length);
  assert.equal(table.searchRows(area, '[.*]').length, 0);
  assert.equal(table.searchRows(area, 'Proposed').length, 0);
  assert.equal(records.length, 7);
});

test('operator sorting is alphabetical, stable, and keeps unknown operators last in both directions', () => {
  const records = [
    { id: 'a', name: 'East Campus', operator: 'Zeta' },
    { id: 'b', name: 'North Campus', operator: 'Alpha' },
    { id: 'c', name: 'West Campus', operator: 'Alpha' },
    { id: 'd', name: 'Null Campus', operator: null },
    { id: 'e', name: 'Unknown Campus', operator: 'Unknown' },
    { id: 'f', name: 'Empty Campus', operator: '' }
  ];
  assert.deepEqual(table.tablePage(records, { sort: 'operator' }).rows.map(f => f.id), ['b', 'c', 'a', 'f', 'd', 'e']);
  assert.deepEqual(table.tablePage(records, { sort: 'operator', direction: 'desc' }).rows.map(f => f.id), ['a', 'b', 'c', 'f', 'd', 'e']);
  const html = table.tableMarkup([records[3]], { sort: 'operator' }, context);
  assert.match(html, /<td>Unknown<\/td>/);
  assert.match(html, /aria-sort="ascending"><button type="button" data-area-sort="operator"/);
});

test('searched pages count only matches, clamp stale pages, and escape no-results text', () => {
  const records = Array.from({ length: 70 }, (_, i) => ({ id: `dc_${i}`, name: `${i < 40 ? 'Alpha' : 'Beta'} ${i}`, mw: i === 0 ? null : i }));
  const result = table.tablePage(records, { query: 'ALPHA', sort: 'mw', direction: 'desc', page: 9 });
  assert.equal(result.total, 40);
  assert.equal(result.page, 2);
  assert.equal(result.rows.length, 15);
  assert.equal(result.rows[0].mw, 14);
  assert.equal(result.rows[14].mw, null);
  const html = table.tableMarkup(records, { query: '"><img onerror=bad>' }, context);
  assert.doesNotMatch(html, /<img|<script>/);
  assert.match(html, /value="&quot;&gt;&lt;img onerror=bad&gt;"/);
  assert.match(html, /No facilities match/);
  assert.match(html, /0 matches · 70 facilities in area/);
  assert.match(html, /data-area-export disabled/);
  assert.match(html, /data-area-clear >Clear search/);
});

test('typing preserves the input, resets pages, and exports all operator matches; clearing or changing areas removes search', async () => {
  let blob, focused;
  const handlers = new Map();
  const controls = new Map(['[data-area-results]', '[data-area-export]', '[data-area-clear]', '[data-area-search]'].map(key => [key, { disabled: false, value: '', innerHTML: '', focus() { focused = key; } }]));
  const target = { innerHTML: '', addEventListener(type, callback) { handlers.set(type, callback); }, removeEventListener(type) { handlers.delete(type); }, querySelector(key) { return controls.get(key); } };
  const env = { location: { href: 'https://example.test/hex/' }, Blob,
    URL: { createObjectURL(value) { blob = value; return 'blob:test'; }, revokeObjectURL() {} },
    document: { createElement() { return { click() {} }; } }, setTimeout(callback) { callback(); } };
  const controller = table.createTable(() => {}, env);
  const records = Array.from({ length: 70 }, (_, i) => ({ id: `dc_${i}`, countyId: '51059', name: `Site ${i}`, operator: i < 40 ? 'Alpha' : 'Beta', phase: 'Operating', mw: i }));
  const input = value => handlers.get('input')({ target: { value, matches: selector => selector === '[data-area-search]' } });
  const click = attribute => handlers.get('click')({ target: { closest: () => ({ disabled: false, hasAttribute: key => key === attribute }) } });
  controller.mount(target, records, context);
  controller.setState({ sort: 'mw', direction: 'desc', page: 3 });
  const initialMarkup = target.innerHTML;
  input('alpha');
  assert.equal(controller.getState().query, 'alpha');
  assert.equal(controller.getState().page, 1);
  assert.equal(target.innerHTML, initialMarkup, 'Typing must leave the search input mounted');
  assert.match(controls.get('[data-area-results]').innerHTML, /1–25 of 40 matches/);
  controller.setState({ ...controller.getState(), page: 2 });
  click('data-area-export');
  const csv = await blob.text();
  assert.equal(csv.split('\n').length, 41, 'Export includes both pages of matches');
  assert.doesNotMatch(csv, /Beta/);
  assert.match(csv, /"search_query"/);
  assert.match(csv, /"operator"/);
  assert.match(csv, /"Alpha","Operating"/);
  assert.match(csv, /"2025","alpha"/);
  input('missing');
  assert.equal(controls.get('[data-area-export]').disabled, true);
  click('data-area-clear');
  assert.equal(controller.getState().query, '');
  assert.equal(controls.get('[data-area-export]').disabled, false);
  assert.equal(controls.get('[data-area-clear]').disabled, true);
  assert.equal(focused, '[data-area-search]');
  input('alpha');
  controller.mount(target, records.slice(0, 10), context);
  assert.equal(controller.getState().query, 'alpha', 'Changing filters keeps search within the same area');
  controller.mount(target, [], { ...context, areaId: '51600' });
  assert.equal(controller.getState().query, '');
  controller.reset();
  assert.equal(handlers.size, 0);
  assert.deepEqual(controller.getState(), table.defaults);
});

test('table controller resets pagination on a new area or filtered roster and exports all matching rows', async () => {
  let blob, downloadName;
  const eventHandlers = new Map();
  const target = { innerHTML: '', addEventListener(type, callback) { eventHandlers.set(type, callback); }, removeEventListener(type) { eventHandlers.delete(type); }, querySelector() { return { disabled: false, focus() {} }; } };
  const env = {
    location: { href: 'https://example.test/virginia/?county=51059' }, Blob,
    URL: { createObjectURL(value) { blob = value; return 'blob:test'; }, revokeObjectURL() {} },
    document: { createElement() { return { click() { downloadName = this.download; } }; } }, setTimeout(callback) { callback(); }
  };
  const controller = table.createTable(() => {}, env);
  const records = Array.from({ length: 60 }, (_, i) => ({ id: `dc_${i}`, countyId: '51059', name: `Site ${i}`, phase: 'Operating', mw: i === 0 ? null : i }));
  controller.mount(target, records, context);
  controller.setState({ sort: 'mw', direction: 'desc', page: 2 });
  controller.mount(target, records, context);
  assert.equal(controller.getState().page, 2);
  eventHandlers.get('click')({ target: { closest: () => ({ disabled: false, hasAttribute: key => key === 'data-area-export' }) } });
  const csv = await blob.text();
  assert.equal(csv.split('\n').length, 61);
  assert.match(csv, /"dc_0","Site 0","","Operating",""/);
  assert.match(csv, /"51059","Fairfax County","inventory","2025"/);
  assert.match(csv, /https:\/\/example.test\/\?facility=dc_/);
  assert.equal(downloadName, '51059_facilities.csv');
  controller.mount(target, records.slice(0, 2), context);
  assert.equal(controller.getState().page, 1);
  controller.mount(target, [], { ...context, areaId: '51600' });
  assert.match(target.innerHTML, /0 facilities/);
  controller.reset();
  assert.deepEqual(controller.getState(), table.defaults);
});

test('CSV preserves zero and unknown capacity, quotes names, and neutralizes spreadsheet formulas', () => {
  const csv = table.facilityCsv([
    { id: 'a', name: '=HYPERLINK("x")', operator: '+Operator, "one"', phase: 'Operating', mw: 0 },
    { id: 'b', name: 'Site, "two"', phase: 'Proposed', mw: null }
  ], context, 'https://example.test/hex/');
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.match(csv, /"Operating","0"/);
  assert.match(csv, /"'\+Operator, ""one"""/);
  assert.match(csv, /"Site, ""two""","","Proposed",""/);
});
