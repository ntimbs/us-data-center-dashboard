const test = require('node:test');
const assert = require('node:assert/strict');
const zoom = require('../dist/map-zoom.js');
const close = (a,b) => assert.ok(Math.abs(a-b) < 1e-9, `${a} != ${b}`);

test('fit results centers every valid location with room for controls and marker edges', () => {
  for (const records of [
    [{x:730,y:210},{x:780,y:250}],
    [{x:100,y:300},{x:900,y:300}],
    [{x:500,y:120},{x:500,y:500}]
  ]) {
    const snapshot=structuredClone(records),view=zoom.fitPoints(records);
    for (const point of records) {
      const x=point.x*view.scale+view.x,y=point.y*view.scale+view.y;
      assert.ok(x>=60-1e-9 && x<=940+1e-9);
      assert.ok(y>=120-1e-9 && y<=540+1e-9);
    }
    assert.deepEqual(records,snapshot);
  }
});

test('single sites and coincident sites use a bounded zoom; empty and invalid coordinates do not move the map', () => {
  const single=zoom.fitPoints([{x:760,y:240}]);
  assert.equal(single.scale,24);
  close(single.x+760*single.scale,500);close(single.y+240*single.scale,330);
  assert.deepEqual(zoom.fitPoints([{x:760,y:240},{x:760,y:240}]),single);
  assert.equal(zoom.fitPoints([{x:760,y:240},{x:760.2,y:240.3}]).scale,64);
  assert.deepEqual(zoom.fitPoints([{x:760,y:240},{x:null,y:200},{x:NaN,y:20}]),single);
  assert.equal(zoom.fitPoints([]),null);
  assert.equal(zoom.fitPoints([{x:null,y:200},{x:10,y:Infinity}]),null);
  assert.deepEqual(zoom.fitPoints([{x:30,y:25},{x:970,y:575}]),{x:0,y:0,scale:1});
});

test('the results button reads the latest filters, handles zero results, and restores availability', () => {
  let click,applied=null,records=[{x:700,y:250},{x:780,y:290}];
  const button={addEventListener(type,fn){assert.equal(type,'click');click=fn;}};
  const status={textContent:''};
  const control=zoom.bindResults({button,status,read:()=>records,apply:next=>{applied=next;}});
  control.update();assert.equal(button.disabled,false);
  click();assert.deepEqual(applied,zoom.fitPoints(records));assert.match(status.textContent,/2 matching facilities/);
  const previous={...applied};records=[];
  control.update();assert.equal(button.disabled,true);assert.match(button.title,/No matching facilities/);
  click();assert.deepEqual(applied,previous);
  records=[{x:500,y:200}];control.update();assert.equal(button.disabled,false);
  click();assert.deepEqual(applied,zoom.fitPoints(records));assert.match(status.textContent,/1 matching facility\./);
});

test('zoom reaches 64× and keeps the location under the pointer fixed, including at the limits', () => {
  const anchor = {x:782,y:244};
  let view = {x:0,y:0,scale:1};
  for (let i=0;i<20;i++) {
    view = zoom.zoomAt(view,1.35,anchor.x,anchor.y);
    close(view.x + anchor.x * view.scale,anchor.x);
    close(view.y + anchor.y * view.scale,anchor.y);
  }
  assert.equal(view.scale,64);
  assert.deepEqual(zoom.zoomAt(view,1.35,anchor.x,anchor.y),view);
  view = zoom.zoomAt(view,1/64,anchor.x,anchor.y);
  close(view.x,0); close(view.y,0); assert.equal(view.scale,1);
  assert.deepEqual(zoom.zoomAt(view,.5),view);
});

test('zooming a panned map preserves its anchor and marker size while locations separate', () => {
  const view = {x:-1250,y:-750,scale:4};
  const anchor = {x:650,y:270};
  const location = {x:(anchor.x-view.x)/view.scale,y:(anchor.y-view.y)/view.scale};
  const next = zoom.zoomAt(view,2,anchor.x,anchor.y);
  close(next.x + location.x*next.scale,anchor.x);
  close(next.y + location.y*next.scale,anchor.y);
  for (const radius of [1.6,2.2,2.7,6,8.5]) {
    for (const scale of [1,6,8,30,64]) close(zoom.markerRadius(radius,scale)*scale,radius);
  }
  assert.ok(2*next.scale > 2*view.scale);
});

test('marker updates preserve the same SVG nodes and skip redundant changes during panning', () => {
  let writes=0;
  const marker = {dataset:{mapRadius:'8.5'},setAttribute(key,value){assert.equal(key,'r');this.radius=value;writes++;}};
  const svg = {querySelectorAll(){return [marker];}};
  const viewport = {setAttribute(key,value){this[key]=value;}};
  zoom.render(svg,viewport,{x:-100,y:-100,scale:64});
  assert.equal(marker.radius,8.5/64);
  zoom.render(svg,viewport,{x:-200,y:-100,scale:64});
  assert.equal(writes,1);
  assert.equal(viewport.transform,'translate(-200 -100) scale(64)');
  zoom.render(svg,viewport,{x:0,y:0,scale:1});
  assert.equal(marker.radius,8.5);
});

function panHarness() {
  const handlers={},classes=new Set(),capture=new Set();
  let view={x:-100,y:-50,scale:16},hidden=0;
  const svg={
    addEventListener(type,fn,options){handlers[type]=fn;if(type==='click')assert.equal(options,true);},
    createSVGPoint(){return {x:0,y:0,matrixTransform(){return {x:this.x*2,y:this.y*2};}};},
    getScreenCTM(){return {inverse(){return {};}};},
    setPointerCapture(id){capture.add(id);},hasPointerCapture(id){return capture.has(id);},releasePointerCapture(id){capture.delete(id);},
    classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)}
  };
  const controller=zoom.bindPan(svg,{read:()=>view,apply:next=>{view=next;},hideTooltip:()=>hidden++});
  const event=(extra={})=>({pointerId:1,isPrimary:true,button:0,clientX:100,clientY:100,...extra});
  return {handlers,controller,view:()=>view,hidden:()=>hidden,event,capture,classes};
}

test('dragging over interactive shapes pans without selecting; the following tap still selects', () => {
  const h=panHarness();
  h.handlers.pointerdown(h.event({target:{className:'county-cell'}}));
  h.handlers.pointermove(h.event({clientX:102}));
  assert.equal(h.capture.size,0);
  h.handlers.pointermove(h.event({clientX:120,clientY:110}));
  assert.deepEqual(h.view(),{x:-60,y:-30,scale:16});
  assert.equal(h.hidden(),1);
  h.handlers.pointerup(h.event());
  assert.equal(h.controller.isDragging(),false);
  assert.equal(h.capture.size,0);
  let prevented=0,stopped=0;
  const click={detail:1,preventDefault:()=>prevented++,stopImmediatePropagation:()=>stopped++};
  h.handlers.click(click);
  assert.equal(prevented,1);assert.equal(stopped,1);
  h.handlers.pointerdown(h.event());h.handlers.pointerup(h.event());h.handlers.click(click);
  assert.equal(stopped,1);
});

test('right clicks and secondary touches do not start panning; cancellation releases capture', () => {
  const h=panHarness();
  h.handlers.pointerdown(h.event({button:2}));assert.equal(h.controller.isDragging(),false);
  h.handlers.pointerdown(h.event({isPrimary:false}));assert.equal(h.controller.isDragging(),false);
  h.handlers.pointerdown(h.event());h.handlers.pointermove(h.event({clientX:120}));
  h.handlers.pointercancel(h.event());
  assert.equal(h.controller.isDragging(),false);assert.equal(h.capture.size,0);assert.equal(h.classes.size,0);
  h.handlers.click({detail:0,preventDefault(){assert.fail('Keyboard selection must work');},stopImmediatePropagation(){assert.fail();}});
});
