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
  const html = table.tableMarkup([{ id, name: '<img onerror=bad>', phase: '<script>', mw: null }], table.defaults, context);
  assert.doesNotMatch(html, /<img|<script>/);
  assert.match(html, /&lt;img onerror=bad&gt;/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.equal(new URL(table.facilityHref(id), 'https://example.test/virginia/').searchParams.get('facility'), id);
  assert.match(html, /Unknown/);
  const empty = table.tableMarkup([], table.defaults, context);
  assert.match(empty, /No facilities in this area match/);
  assert.match(empty, /data-area-export disabled/);
  assert.match(empty, /data-area-page="next" disabled/);
  assert.match(empty, /data-area-page="previous" disabled/);
});

test('shared table state preserves sort and page without changing geography', () => {
  const defaults = { ...table.defaults, county: '', year: 2026 };
  const state = { sort: 'mw', direction: 'desc', page: 4, county: '51107', year: 2025 };
  assert.deepEqual(core.readState(core.writeState(state, defaults), defaults, { sort: table.sortKeys, direction: ['asc', 'desc'], county: ['', '51107'] }), state);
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
  assert.match(csv, /"dc_0","Site 0","Operating",""/);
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
    { id: 'a', name: '=HYPERLINK("x")', phase: 'Operating', mw: 0 },
    { id: 'b', name: 'Site, "two"', phase: 'Proposed', mw: null }
  ], context, 'https://example.test/hex/');
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.match(csv, /"Operating","0"/);
  assert.match(csv, /"Site, ""two""","Proposed",""/);
});
