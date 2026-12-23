const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zoom = require('../dist/opposition/county-map.js');
const model = require('../dist/opposition/model.js');
const {events} = JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/opposition/data.json')));
const geography = JSON.parse(fs.readFileSync(path.join(__dirname,'../dist/opposition/counties.json')));

function assertFramed(boxes, view) {
  const [x,y,width,height] = view;
  assert.ok(view.every(Number.isFinite));
  assert.ok(width>=25);
  assert.ok(Math.abs(width/height-5/3)<1e-9);
  for (const box of boxes) {
    assert.ok(box[0]>=x+width*.08-1e-8 && box[2]<=x+width*.92+1e-8);
    assert.ok(box[1]>=y+height*.07-1e-8 && box[3]<=y+height*.77+1e-8);
  }
}

test('opposition results fit whole polygons with padding, including a single tiny county and distant counties', () => {
  for (const boxes of [
    [[750,220,770,235]], [[500,300,500.1,300.1]],
    [[10,10,300,400],[800,500,990,590]],
    [[100,300,900,310]], [[500,10,510,590]]
  ]) {
    const before=structuredClone(boxes);
    assertFramed(boxes,zoom.fitBounds(boxes));
    assert.deepEqual(boxes,before);
  }
});

test('missing and invalid geometry never produces a misleading zoom target', () => {
  assert.equal(zoom.fitBounds([]),null);
  assert.equal(zoom.fitBounds([null,[1,2,3],[0,0,NaN,5],[10,10,5,5]]),null);
  const valid=[2,3,5,7];
  assert.deepEqual(zoom.fitBounds([valid,[0,0,Infinity,10]]),zoom.fitBounds([valid]));
  const counties=[{id:'a',bbox:valid},{id:'b',bbox:null},{id:'c',bbox:[50,50,60,60]}];
  assert.deepEqual(zoom.matchingCounties(counties,{counties:new Map([['a',{}],['b',{}],['unknown',{}]])}).map(c=>c.id),['a']);
});

test('county targets follow mapped matching records, retaining multi-county associations without statewide guesses', () => {
  const rows=[
    {id:'local',action:'Moratorium'},
    {id:'statewide',action:'Moratorium',geographyScope:'statewide'},
    {id:'unresolved',action:'Moratorium'},
    {id:'different-action',action:'Ban'}
  ];
  const joins={local:[{countyId:'a',scope:'local'},{countyId:'b',scope:'local'}],statewide:{countyId:'c',scope:'county'},'different-action':{countyId:'c',scope:'county'}};
  const counties=['a','b','c'].map((id,index)=>({id,bbox:[index*20,10,index*20+10,20]}));
  const summary=model.countySummary(rows,joins);
  assert.deepEqual(zoom.matchingCounties(counties,summary).map(c=>c.id),['a','b']);
  assert.equal(summary.statewide,1);assert.equal(summary.unmapped,1);
  assert.equal(zoom.matchingCounties(counties,model.countySummary(rows.slice(1,3),joins)).length,0);
});

test('published moratorium and reviewed-topic selections fit their exact mapped county outlines', () => {
  const moratoria=model.filterEvents(events,{state:'MI',action:'Moratorium'});
  const topics=model.filterEvents(events,{state:'MI',topicBasis:'reviewed'});
  for (const summary of [model.countySummary(moratoria,geography.eventAssociations),model.topicSummary(topics,geography.eventAssociations,'reviewed')]) {
    const matches=zoom.matchingCounties(geography.counties,summary);
    assert.ok(matches.length>0);
    assert.equal(matches.length,summary.counties.size);
    const bounds=matches.map(county=>county.bbox);
    assertFramed(bounds,zoom.fitBounds(bounds));
  }
});
