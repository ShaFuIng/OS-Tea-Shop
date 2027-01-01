const assert = require('node:assert/strict');
const schedule = require('../task1/schedule.js');
const modes=['FCFS','SJF','RR'];
const examples = [
  [[[0,5],[1,3],[2,2],[3,4]], [4.25,4,5.75]],
  [[[0,6],[0,3],[0,1]], [5,5/3,13/3]],
  [[[2,2],[7,1]], [0,0,0]],
  [[[3,2],[0,4],[1,1]], [5/3,5/3,4/3]]
];
for (const [orders,expected] of examples) {
  const actual = modes.map(mode=>schedule(orders,mode).wait);
  console.log(orders,actual);
  assert.deepEqual(actual,expected);
}
const rr=schedule(examples[0][0],'RR');
assert.deepEqual(rr.segments.map(s=>[s.id+1,s.end]),[[1,2],[2,4],[3,6],[1,8],[4,10],[2,11],[1,12],[4,14]]);
assert.deepEqual(rr.frames[2].queue,[2,0]);
assert.deepEqual(schedule([[0,5],[1,1]],'SJF').frames[1].active,0);
assert.throws(()=>schedule([[0,1]],'RR',0));
for (let k=1;k<=120;k++) for (const mode of modes) {
  const orders=Array.from({length:k%8+1},(_,i)=>[(i*k+3)%17,(i*11+k)%20+1]);
  const r=schedule(orders,mode,k%7+1);
  for (const j of r.jobs) {
    assert.equal(r.frames.filter(f=>f.queue.includes(j.id)).length,j.wait);
    assert.equal(r.frames.filter(f=>f.active===j.id).length,j.burst);
    assert.ok(j.wait>=j.response && j.response>=0);
  }
  for (const s of r.segments) {
    if (mode==='RR' && s.id!=null) assert.ok(s.end-s.start<=r.quantum);
    for(let t=s.start;t<s.end;t++) assert.equal(r.frames[t].active,s.id);
  }
}
console.log('All schedules verified.');

