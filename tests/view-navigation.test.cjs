const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const nav = require('../dist/view-navigation.js');
const operators = require('../dist/operator-filter.js');
const core = require('../dist/facility-explorer.js');
const move = (source, target, search, context) => nav.transfer({source, target, search, context});

test('national and hex maps carry exact operators, timeline and repeated or empty category filters', () => {
  const query = new URLSearchParams({state:'VA', operator:'Company A & B', basis:'online', year:'2025', activity:'Active pipeline', capacity:'', power:'Grid', q:'campus', billStatus:'Pass'});
  query.append('status', 'Operating'); query.append('status', 'Proposed');
  for (const [source, target] of [['facilities','hex'], ['hex','facilities']]) {
    const result = move(source, target, query);
    for (const key of ['state','operator','basis','year','status','activity','capacity','power']) assert.deepEqual(result.params.getAll(key), query.getAll(key));
    assert.equal(result.params.has('q'), false);
    assert.deepEqual(result.omitted, ['q','billStatus']);
    assert.equal(result.params.get('capacity'), '');
  }
});

test('Virginia carries operator and timeline, explains unsupported restrictions and exports its geographic scope', () => {
  const arrival = move('hex', 'virginia', 'state=CA&operator=Amazon&status=Operating&land=0.5&year=2025');
  assert.equal(arrival.params.has('state'), false);
  assert.equal(arrival.params.get('operator'), 'Amazon');
  assert.equal(arrival.params.get('year'), '2025');
  assert.deepEqual(arrival.omitted, ['state','status','land']);
  assert.deepEqual(arrival.notes, ['virginia']);
  for (const target of ['facilities','hex','opposition']) {
    const leaving = move('virginia', target, 'operator=Amazon&year=2025');
    assert.equal(leaving.params.get('state'), 'VA');
    assert.equal(leaving.params.has('operator'), target !== 'opposition');
    assert.equal(leaving.params.has('year'), target !== 'opposition');
  }
});

test('opposition status, topics, searches and reported dates never become facility filters', () => {
  const result = move('opposition', 'facilities', 'state=VA&map=topics&status=In+effect&topic=water&q=noise&from=2025-01-01&through=2025-12-31&topicBasis=reviewed&undated=0');
  assert.equal(result.params.get('state'), 'VA');
  for (const key of ['status','topic','q','from','through','year']) assert.equal(result.params.has(key), false);
  assert.deepEqual(result.omitted, ['q','recordStatus','topic','dates','undated']);
  assert.deepEqual(move('opposition','hex','map=counties&action=Moratorium&status=&topicBasis=workbook').omitted, []);
  assert.deepEqual(move('facilities','opposition','state=VA&status=&basis=online&year=2025').omitted, ['timeline','status']);
});

test('Virginia county selection translates both ways without treating county details as a map-wide filter', () => {
  const context = {countyFips:'51107', countyKey:'loudoun', countyName:'Loudoun County'};
  const toRecords = move('virginia','opposition','county=51107',context);
  assert.equal(toRecords.params.get('county'),'VA:loudoun');
  assert.equal(toRecords.params.get('state'),'VA');
  const toCounty = move('opposition','virginia','county=VA:loudoun',context);
  assert.equal(toCounty.params.get('county'),'51107');
  assert.deepEqual(toCounty.notes,['countyDetails']);
  const outside = move('opposition','virginia','state=CA&county=CA:santaclara',{countyFips:'06085',countyKey:'santaclara'});
  assert.equal(outside.params.has('county'),false);
  assert.deepEqual(outside.omitted,['state','county']);
});

test('Sources detours restore full original settings and map compatible settings to other views', () => {
  const original = 'v=1&state=VA&operator=Amazon&county=51107&outcome=pipelineMw&query=campus&sort=operator&page=2&year=2025';
  const context = {countyFips:'51107',countyKey:'loudoun',countyName:'Loudoun County',ignored:'value'};
  const carry = move('virginia','sources',original+'&navFrom=hex&navOmit=status',context).params.get('carry');
  const snapshot = nav.decodeCarry(carry);
  assert.equal(nav.transfer({...snapshot,target:'virginia'}).params.toString(),original);
  const result = nav.transfer({...snapshot,target:'hex'});
  assert.equal(result.params.get('state'),'VA');
  assert.equal(result.params.get('operator'),'Amazon');
  assert.equal(result.params.has('query'),false);
  assert.equal(result.params.has('county'),false);
  assert.equal(snapshot.context.ignored,undefined);
  assert.equal(nav.decodeCarry('not json'),null);
  assert.equal(nav.decodeCarry(JSON.stringify({source:'external',search:''})),null);
  assert.equal(nav.decodeCarry(JSON.stringify({source:'hex',search:'x'.repeat(12001)})),null);
});

test('each transfer uses current explicit URL state, with no stale filters after reset', () => {
  const prior = move('facilities','hex','state=VA&operator=Amazon&status=Operating');
  assert.equal(prior.params.get('operator'),'Amazon');
  const reset = move('facilities','hex','v=1');
  assert.deepEqual(reset.kept,[]);
  assert.deepEqual(reset.omitted,[]);
  assert.equal(reset.params.has('operator'),false);
  assert.equal(reset.params.has('status'),false);
  assert.equal(move('hex','hex','v=1&query=campus&hex=h1&navFrom=facilities').params.toString(),'v=1&query=campus&hex=h1');
});

test('a carried operator absent from the destination produces zero facilities instead of resetting to all', () => {
  const records = [{operator:'Amazon'}];
  const input = {value:'',addEventListener(){}}, select = {innerHTML:'',addEventListener(){}}, status = {textContent:''};
  const container = {innerHTML:'',querySelector: selector => selector === 'input' ? input : selector === 'select' ? select : status};
  const control = operators.createFilter(container, records, () => {}, 'Absent company');
  const restored = core.readState('?operator=Absent+company',{operator:''},{operator:control.values});
  control.setValue(restored.operator);
  assert.equal(control.getValue(),'Absent company');
  assert.equal(records.filter(row => operators.matchesOperator(row,control.getValue())).length,0);
  assert.match(status.textContent,/No facilities/);
  control.setValue('');
  assert.equal(records.filter(row => operators.matchesOperator(row,control.getValue())).length,1);
});

test('every Virginia county and independent city agrees with opposition geography normalization', () => {
  const raw = fs.readFileSync(path.join(__dirname,'../dist/virginia/county-data.js'),'utf8');
  const va = JSON.parse(raw.slice(raw.indexOf('=')+1).trim().replace(/;$/,''));
  const geography = JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/opposition/counties.json'),'utf8'));
  const lookup = new Map(geography.counties.map(row => [row.id,row]));
  assert.equal(va.cells.length,133);
  for (const county of va.cells) assert.equal(nav.countyKey(county.countyName),lookup.get(county.id).key,county.countyName);
});
