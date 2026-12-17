const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const review = require('../dist/facility-review.js');
const raw = fs.readFileSync(path.join(__dirname, '../dist/dashboard-data.js'), 'utf8');
const data = JSON.parse(raw.slice(raw.indexOf('=') + 1).trim().replace(/;$/, ''));
const sites = new Map(data.facilities.map(f => [f.id, f]));
const qts = sites.get('dc_cc8d7753325e');
const atl2 = sites.get('dc_c1028825c3d7');
const atl3 = sites.get('dc_851ac71d36fb');

test('Santa Clara counts one physical building with unknown building capacity', () => {
  assert.equal(data.facilities.filter(f => f.address?.startsWith('2807 Mission College')).length, 1);
  assert.equal(qts.operator, 'QTS Data Centers');
  assert.equal(qts.mw, null);
  assert.equal(qts.acres, null);
  assert.equal(qts.utility, null);
  assert.equal(qts.facilityReview.connections[0].relationship, 'Colocation service provider');
  assert.match(review.render(qts), /current occupancy unconfirmed/);
  assert.match(review.searchText(qts), /China Telecom Americas/);
});

test('Alibaba building evidence preserves operator, address and tenancy distinctions', () => {
  assert.equal(atl2.operator, 'Edged');
  assert.equal(atl3.operator, 'Edged');
  assert.match(atl2.address, /^1760 /);
  assert.match(atl3.address, /^1740 /);
  assert.match(review.render(atl2), /Unconfirmed at this address/);
  assert.match(review.render(atl2), /\?facility=dc_851ac71d36fb/);
  assert.match(review.render(atl3), /Contracted tenant/);
  assert.equal(atl3.phase, 'Development');
  assert.equal(atl3.activity, 'Active pipeline');
  assert.equal(atl3.onlineYear, 2027);
  for (const f of [atl2, atl3]) assert.match(review.searchText(f), /Alibaba Cloud/);
});

test('exports retain uncertainty, provenance and review dates', () => {
  const fields = review.csvFields(atl2);
  assert.equal(fields.length, 6);
  assert.match(fields[2], /Unconfirmed at this address/);
  assert.match(fields[2], /does not establish tenancy/);
  assert.equal(fields[3], '2026-12-17');
  assert.match(fields[5], /alibabacloud.com/);
  assert.match(fields[5], /edged.us/);
});

test('review markup escapes text and rejects executable source links', () => {
  const f = { operator: '<img src=x onerror=alert(1)>', facilityReview: {
    reviewedAt: '2026-12-17', note: '<script>alert(1)</script>',
    sources: [{label: '<b>bad</b>', url: 'javascript:alert(1)'}],
    connections: [{ company: '<svg onload=alert(1)>', relatedFacilityId: '" onclick="alert(1)', sources: [] }]
  }};
  const html = review.render(f);
  assert.ok(!html.includes('<script>'));
  assert.ok(!html.includes('<svg'));
  assert.ok(!html.includes('javascript:'));
  assert.ok(!html.includes('href="?facility='));
  assert.match(html, /&lt;script&gt;/);
  assert.equal(review.render({}), '');
});
