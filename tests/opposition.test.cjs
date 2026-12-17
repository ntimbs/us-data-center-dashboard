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
  const defaults = model.filterEvents(events, { action: 'Moratorium', status: '@current' });
  assert.equal(defaults.length, 521);
  for (const id of ['EVT_0786', 'EVT_0120', 'EVT_0392', 'EVT_0154', 'EVT_0157']) assert.ok(!defaults.some(e => e.id === id));
  assert.ok(!defaults.some(e => e.id === 'EVT_0146'));
  const summary = model.countySummary(defaults, eventAssociations);
  assert.equal(summary.mapped + summary.unmapped + summary.statewide, defaults.length);
  assert.ok([...summary.counties.values()].reduce((n, c) => n + c.county + c.local, 0) > summary.mapped);
  assert.equal(new Set([...summary.counties.values()].flatMap(c => c.ids)).size, summary.mapped);
  const allStatuses = model.countySummary(events, eventAssociations);
  assert.equal(allStatuses.mapped + allStatuses.unmapped + allStatuses.statewide, 595);
  assert.ok(allStatuses.counties.get('26161').local > 0);
});

test('county counts keep municipal context separate and omit other action types', () => {
  const rows = [{ id: 'a', action: 'Moratorium' }, { id: 'b', action: 'Moratorium' }, { id: 'c', action: 'Ban' }, { id: 'd', action: 'Moratorium' }];
  const summary = model.countySummary(rows, { a: { countyId: '01043', scope: 'county' }, b: { countyId: '01043', scope: 'local' }, c: { countyId: '01043', scope: 'county' } });
  assert.deepEqual(summary.counties.get('01043'), { county: 1, local: 1, ids: ['a', 'b'], official: 0, reported: 0, unverified: 0, other: 2, statuses: {unclear: 2} });
  assert.equal(summary.unmapped, 1);
  assert.equal(summary.mapped, 2);
});

test('multi-county filtering and reviewed status remain independent of county context', () => {
  const raleigh = events.find(e => e.id === 'EVT_0497');
  for (const key of ['NC:durham', 'NC:wake']) {
    assert.equal(model.filterEvents([raleigh], {county: key}).length, 1);
    assert.ok(model.matchesFacility(raleigh, {id: 'unrelated', state:'NC', county:key.split(':')[1]}));
  }
  assert.equal(model.filterEvents(events, {review:'status'}).length, 16);
  assert.equal(model.filterEvents(events, {status:'In effect at review'}).length, 8);
  assert.equal(model.filterEvents(events, {county:'NY:statewide'}).length, 1);
  assert.ok(model.filterEvents(events, {pipeline:'yes'}).every(e => e.pipelineFacilityCount > 0));
  const sorted = model.sortEvents(events, 'pipeline');
  assert.ok(sorted.every((e, i) => !i || e.pipelineFacilityCount <= sorted[i-1].pipelineFacilityCount));
});

test('facility cards preserve the reported exemption relationship', async () => {
  const vm = require('node:vm');
  const data = JSON.parse(fs.readFileSync(require('node:path').join(__dirname, '../dist/opposition/facility-index.json')));
  const context = {window:{}, fetch:async () => ({ok:true, json:async () => data})};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname, '../dist/opposition/facility-evidence.js'), 'utf8'), context);
  const container = {dataset:{}, isConnected:true, innerHTML:''};
  await context.window.FacilityEvidence.mount(facilities.dc_abe855f1d977, container);
  assert.ok(container.innerHTML.includes('Reported exemption from July moratorium'));
  assert.ok(!container.innerHTML.includes('Documented project opposition'));
  assert.ok(container.innerHTML.includes('Status checked 2026-12-10'));
  assert.ok(container.innerHTML.includes('Same-county context'));
});


test('simple statuses partition moratoria without treating expired deadlines as confirmed endings', () => {
  const moratoria = events.filter(e => e.action === 'Moratorium');
  const counts = Object.fromEntries(model.statusCategories.map(c => [c.id, model.filterEvents(moratoria, {status:'@'+c.id}).length]));
  assert.deepEqual(counts, {active:9, scheduled:1, proposed:41, ended:3, not_adopted:28, unclear:513});
  assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),595);
  assert.equal(model.statusCategory(events.find(e=>e.id==='EVT_0154')), 'unclear');
  assert.equal(model.statusCategory(events.find(e=>e.id==='EVT_0145')), 'active');
  assert.equal(model.countyStatus({statuses:{active:1,unclear:2,ended:1}}), 'active');
  assert.equal(model.countyStatus({statuses:{unclear:1,ended:1}}), 'unclear');
});

test('topic filters retain workbook counts and do not promote them to verified concerns', () => {
  const expected = {energy:185, land:156, cost:117, environment:50, process:168, general:433};
  for (const [topic, count] of Object.entries(expected)) {
    assert.equal(model.filterEvents(events, {topic}).length, count);
    assert.equal(meta.topicCounts[topic], count);
  }
  const cullman = events.find(e=>e.id==='EVT_0003');
  assert.deepEqual(cullman.workbookTopics.ids, ['process']);
  assert.ok(!cullman.concerns.includes('Government process'));
  assert.ok(cullman.workbookTopics.basis.includes('not independently verified'));
  assert.equal(model.filterEvents(events, {topic:'environment', state:'MI', county:'MI:washtenaw'}).filter(e=>e.id==='EVT_0417').length, 1);
  const csv = model.toCsv([cullman], meta.importedAt);
  assert.ok(csv.includes('workbook_topic_tags'));
  assert.ok(csv.includes('Governance_Transparency'));
  assert.ok(csv.includes('not independently verified'));
});

test('topic map handles all actions, multiple tags, tied leaders and multi-county counts', () => {
  const {eventAssociations} = JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../dist/opposition/counties.json')));
  const summary = model.topicSummary(events,eventAssociations);
  assert.equal(summary.mapped,794);
  assert.equal(summary.unmapped,82);
  assert.equal(summary.statewide,3);
  const rows = [
    {id:'a',action:'Ban',workbookTopics:{ids:['energy','land','land']}},
    {id:'b',action:'Moratorium',workbookTopics:{ids:['general']}}
  ];
  const joins = {a:[{countyId:'one'},{countyId:'two'},{countyId:'one'}],b:[{countyId:'one'}]};
  const two = model.topicSummary([...rows,rows[0]],joins);
  assert.equal(two.mapped,2);
  assert.deepEqual(two.counties.get('one').topics,{energy:1,land:1,general:1});
  assert.equal(model.leadingTopic(two.counties.get('one')),'mixed');
  assert.equal(model.leadingTopic({topics:{energy:1,general:100}}),'energy');
  assert.equal(model.leadingTopic({topics:{general:3}}),'general');
  assert.equal(model.leadingTopic({topics:{}}),'uncoded');
});


test('reviewed topics never fall back to unsupported or inaccessible workbook tags', () => {
  const rows = model.filterEvents(events, {topicBasis:'reviewed'});
  assert.equal(rows.length, 411);
  assert.equal(model.filterEvents(events, {topicBasis:'reviewed', topic:'cost'}).length, 109);
  const pwc = events.find(e=>e.id==='EVT_0819');
  assert.ok(model.topicIds(pwc, 'workbook').includes('cost'));
  assert.deepEqual(model.topicIds(pwc, 'reviewed'), ['land']);
  const milton = events.find(e=>e.id==='EVT_0147');
  assert.deepEqual(model.topicIds(milton, 'reviewed'), ['energy','land','environment']);
  assert.ok(rows.includes(milton));
  const maricopa = events.find(e=>e.id==='EVT_0027');
  assert.equal(maricopa.topicReview.sources[0].outcome, 'reviewed');
  assert.deepEqual(model.topicIds(maricopa, 'reviewed'), ['land']);
  assert.ok(rows.includes(maricopa));
  const canton = events.find(e=>e.id==='EVT_0584');
  assert.deepEqual(model.topicIds(canton, 'reviewed'), ['energy','land','cost','environment','process']);
  assert.ok(rows.includes(canton));
  const plain = events.find(e=>e.id==='EVT_0623');
  assert.deepEqual(model.topicIds(plain, 'reviewed'), []);
  assert.ok(!rows.includes(plain));
  assert.equal(model.filterEvents(events, {topicBasis:'reviewed', state:'GA', topic:'cost'}).length, 7);
  const csv = model.toCsv([pwc], meta.importedAt);
  assert.ok(csv.includes('source_supported_topics'));
  assert.ok(csv.includes('cost: not supported in reviewed material'));
  assert.ok(csv.includes(pwc.topicReview.sources[0].url));
});

test('reviewed county topics and proposed-only priority remain independent from old tags and development', () => {
  const {eventAssociations} = JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../dist/opposition/counties.json')));
  const summary = model.topicSummary(events, eventAssociations, 'reviewed');
  assert.equal(summary.mapped + summary.unmapped + summary.statewide, 411);
  assert.equal(summary.counties.size, 238);
  const pwc = summary.counties.get('51153');
  assert.deepEqual(pwc.topics, {land:1});
  const fulton = summary.counties.get('13121');
  assert.equal(fulton.ids.length, 6);
  assert.equal(fulton.topics.cost, 1);
  assert.equal(model.filterEvents(events, {pipeline:'proposed'}).length, 283);
  const developmentOnly = { ...events[0], proposedFacilityCount:0, pipelineFacilityCount:2 };
  assert.equal(model.filterEvents([developmentOnly], {pipeline:'proposed'}).length, 0);
  assert.equal(model.filterEvents([developmentOnly], {pipeline:'yes'}).length, 1);
  const sorted = model.sortEvents(events, 'proposed');
  assert.equal(sorted[0].id, 'EVT_0818');
});

test('two-proposal cohort filters use supported findings and keep unresolved records out', () => {
  const cohort = events.filter(e => e.proposedFacilityCount === 2);
  assert.equal(model.filterEvents(cohort, {topicBasis:'workbook'}).length, 68);
  const reviewed = model.filterEvents(cohort, {topicBasis:'reviewed'});
  assert.equal(reviewed.length, 68);
  for (const e of cohort.filter(e => e.topicReview.outcome === 'unresolved')) {
    assert.deepEqual(model.topicIds(e, 'reviewed'), []);
    assert.ok(!reviewed.includes(e));
  }
  const ycua = cohort.find(e => e.id === 'EVT_0417');
  assert.ok(model.topicIds(ycua, 'workbook').includes('energy'));
  assert.ok(!model.topicIds(ycua, 'reviewed').includes('energy'));
  assert.ok(model.topicIds(ycua, 'reviewed').includes('process'));
  const csv = model.toCsv([ycua], meta.importedAt);
  assert.ok(csv.includes('energy: not supported in reviewed material'));
  assert.ok(csv.includes(ycua.topicReview.sources[0].url));
});

test('one-proposal cohort maps supported topics and exports evidence without workbook fallback', () => {
  const cohort = events.filter(e => e.proposedFacilityCount === 1);
  assert.equal(model.filterEvents(cohort, {topicBasis:'workbook'}).length, 141);
  const reviewed = model.filterEvents(cohort, {topicBasis:'reviewed'});
  assert.equal(reviewed.length, 140);
  for (const e of cohort.filter(e => e.topicReview.outcome === 'unresolved')) {
    assert.deepEqual(model.topicIds(e, 'reviewed'), []);
    assert.ok(!reviewed.includes(e));
  }
  const {eventAssociations} = JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../dist/opposition/counties.json')));
  assert.equal(model.topicSummary(cohort, eventAssociations, 'reviewed').counties.size, 90);
  const smith = cohort.find(e => e.id === 'EVT_0717');
  const csv = model.toCsv([smith], meta.importedAt);
  assert.ok(csv.includes('2026-12-15'));
  assert.ok(csv.includes(smith.topicReview.sources[0].url));
  assert.ok(csv.includes(smith.topicReview.scopeNote));
});

test('supplemental topic sources retain their action match in exported evidence', () => {
  const event = events.find(e => e.id === 'EVT_0147');
  const source = event.topicReview.sources.at(-1);
  assert.ok(!event.sources.includes(source.url));
  const csv = model.toCsv([event], meta.importedAt);
  assert.ok(csv.includes('topic_review_source_provenance'));
  assert.ok(csv.includes(source.url));
  assert.ok(csv.includes(source.actionMatch));
  assert.ok(csv.includes('Supplemental source'));
});
