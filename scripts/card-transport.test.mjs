import test from 'node:test';
import assert from 'node:assert/strict';
import {cardHandoff} from '../src/components/sections/card-handoff.ts';
import {cardTransportRect,cardReadingStack} from '../src/components/sections/card-transport.ts';
import {cardBridgeFrame} from '../src/components/sections/card-bridge.ts';
const pose=p=>cardHandoff(900-p*2340,1440,900);
const source={x:250,y:220,width:280,height:390};
const sourceCenter={...source,x:610};
const center={x:610,y:270,width:600,height:337.5};
const destination={x:280,y:235,width:500,height:281.25};
test('desktop cards meet while already widening toward their final frame',()=>{
 const held=cardTransportRect(source,sourceCenter,destination,center,pose(.695));
 const hero=cardTransportRect(sourceCenter,sourceCenter,center,center,pose(.695));
 assert.deepEqual(held,hero);
 assert.ok(held.width>sourceCenter.width&&held.width<center.width);
 assert.ok(held.y>sourceCenter.y&&held.y<center.y);
 assert.deepEqual(cardTransportRect(source,sourceCenter,destination,center,pose(.78)),center);
});
test('the foreground has no second vertical or horizontal movement while opening',()=>{
 const front={...sourceCenter,x:900,y:540};
 for(let step=770;step<=1000;step++) {
  const r=cardTransportRect(front,front,center,center,pose(step/1000));
  assert.equal(r.x,center.x);assert.equal(r.y,center.y);
 }
});
test('the stack reaches its complete service aspect before any lateral expansion',()=>{
 const held=cardTransportRect(source,sourceCenter,destination,center,pose(.84));
 assert.equal(held.x,center.x);assert.equal(held.y,center.y);
 assert.ok(Math.abs(held.width/held.height-16/9)<1e-10);
});
test('transport reaches live service positions under unequal original film projection',()=>{
 for(const parentX of [.6,.85,1.2])for(const parentY of [.5,.9,1.1])for(const motionX of [-30,0,30]) {
  const base={...source,parentX,parentY,motionX,motionY:18};
  const desired=cardTransportRect(source,sourceCenter,destination,center,pose(1));
  const frame=cardBridgeFrame(base,desired,1,1,false);
  assert.deepEqual(desired,destination);
  assert.ok(Math.abs(base.x+parentX*(frame.x+frame.sx*motionX-motionX)-destination.x)<1e-8);
  assert.ok(Math.abs(base.y+parentY*(frame.y+frame.sy*18-18)-destination.y)<1e-8);
  assert.ok(Math.abs(base.width*frame.sx-destination.width)<1e-8);
  assert.ok(Math.abs(base.height*frame.sy-destination.height)<1e-8);
  assert.ok(Math.abs(parentX*frame.sx*(1/(parentX*frame.sx))-1)<1e-10,'media counter-projection preserves aspect');
 }
});
test('rapid forward and reverse input produce the same finite frames without travel overshoot',()=>{
 const points=Array.from({length:2001},(_,i)=>i/2000);
 const read=p=>cardTransportRect(source,sourceCenter,destination,center,pose(p));
 assert.deepEqual(points.map(read).toReversed(),points.toReversed().map(read));
 let previous=read(0);
 for(const p of points) {
  const next=read(p);
  for(const key of Object.keys(next))assert.ok(Number.isFinite(next[key])&&Math.abs(next[key]-previous[key])<4);
  assert.ok(next.width>0&&next.height>0);previous=next;
 }
});


test('portrait cards fit centrally before the white chapter',()=>{
 for(const [w,h] of [[320,568],[390,844],[600,900]]) {
  const source=[0,1,2].map(i=>({x:w/2,y:200+i*260,width:w*.72,height:250}));
  const fitted=cardReadingStack(source,h,w);
  const top=fitted[0].y-fitted[0].height/2,bottom=fitted[2].y+fitted[2].height/2;
  assert.ok(top>=72-1e-8 && bottom<=h-24+1e-8);
  assert.ok(Math.abs((top+bottom)/2-(72+h-24)/2)<1e-8);
 }
});
