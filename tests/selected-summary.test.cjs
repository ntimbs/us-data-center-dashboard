const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../dist/facility-explorer.js');
const summaries = require('../dist/selected-summary.js');

test('selection summary distinguishes reported zero, unknown capacity, and an empty group', () => {
  const unknown = summaries.capacityMarkup(core.capacitySummary([{ phase:'Operating', mw:null }]));
  assert.match(unknown, /Operating capacity<\/dt><dd>Unknown/);
  assert.match(unknown, /Pipeline capacity<\/dt><dd>—<small>No matching facilities/);
  assert.match(unknown, /0 of 1 report MW/);
  assert.doesNotMatch(unknown, /partial coverage/);
  const zero = summaries.capacityMarkup(core.capacitySummary([{ phase:'Operating', mw:0 }]));
  assert.match(zero, /Operating capacity<\/dt><dd>0 MW/);
  const empty = summaries.capacityMarkup(core.capacitySummary([]));
  assert.match(empty, /Matching facilities<\/dt><dd>0/);
  assert.match(empty, /No matching facilities/);
});

test('selection summary preserves lifecycle boundaries and shows partial reporting beside MW', () => {
  const markup = summaries.capacityMarkup(core.capacitySummary([
    { phase:'Operating', mw:50 }, { phase:'Operating', mw:null },
    { phase:'Development', mw:100 }, { phase:'Proposed', mw:200 }, { phase:'Pre-proposal', mw:300 },
    { phase:'Expanding', mw:1000 }, { phase:'Cancelled', mw:2000 }
  ]));
  assert.match(markup, /Matching facilities<\/dt><dd>7/);
  assert.match(markup, /2 operating · 3 in pipeline/);
  assert.match(markup, /Operating capacity<\/dt><dd>50 MW<small>1 of 2 report MW · partial coverage/);
  assert.match(markup, /Pipeline capacity<\/dt><dd>600 MW<small>3 of 3 report MW/);
  assert.match(markup, /Expanding<\/th><td>1,000 MW/);
  assert.match(markup, /Cancelled<\/th><td>2,000 MW/);
});

test('summary values and labels remain plain text for source-provided names', () => {
  const markup = summaries.metricsMarkup({ title:'A & B', items:[
    { label:'<Status>', value:'<img src=x onerror=alert(1)>', detail:'"quoted" operator' }
  ], note:'<not markup>' });
  assert.match(markup, /A &amp; B/);
  assert.match(markup, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(markup, /<img|<not markup>/);
});
