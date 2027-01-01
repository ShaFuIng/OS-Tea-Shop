const assert = require('node:assert/strict');
const schedule = require('../task1/schedule.js');
const modes=['FCFS','SJF','RR'];
const rush=[[0,9],[0,4],[1,6],[2,1],[3,1],[5,2]];
const examples = [
  [[[0,5],[1,3],[2,2],[3,4]], [4.25,4,5.75]],
  [rush,[71/6,26/6,52/6]],
  [[[0,6],[0,3],[0,1]], [5,5/3,13/3]],
  [[[2,2],[7,1]], [0,0,0]],
  [[[3,2],[0,4],[1,1]], [5/3,5/3,4/3]]
];
for (const [orders,expected] of examples) {
  const actual = modes.map(mode=>schedule(orders,mode).wait);
  console.log(orders,actual);
  assert.deepEqual(actual,expected);
}
assert.deepEqual(modes.map(m=>schedule(rush,m,2).response),[71/6,26/6,22/6]);
assert.deepEqual(schedule(rush,'SJF').segments.map(s=>s.id+1),[2,4,5,6,3,1]);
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


// Chapter 5, slides 22–23. A tie must not interrupt the running job.
const slides=[[0,7],[2,4],[4,1],[5,4]];
assert.equal(schedule(slides,'SJF').wait,4);
assert.equal(schedule(slides,'SRTF').wait,3);
const afternoon=schedule(examples[0][0],'SRTF');
assert.deepEqual(afternoon.segments.map(s=>[s.id+1,s.start,s.end]),
  [[1,0,1],[2,1,4],[3,4,6],[1,6,10],[4,10,14]]);
assert.equal(afternoon.wait,3.5);
assert.equal(afternoon.frames[1].preempted,0);
assert.equal(afternoon.frames[2].preempted,undefined);
assert.equal(afternoon.frames[2].active,1);
for(let k=0;k<120;k++){
  const batch=Array.from({length:1+k%8},(_,i)=>[(k*i+5)%21,(3*k+i*11)%13+1]);
  const r=schedule(batch,'SRTF');
  for(const f of r.frames){
    const left=i=>r.jobs[i].burst-f.used[i];
    if(f.active!=null)for(const i of f.queue)assert.ok(left(f.active)<=left(i));
    if(f.preempted!=null)assert.ok(left(f.active)<left(f.preempted));
  }
  for(const job of r.jobs)assert.equal(r.frames.filter(f=>f.queue.includes(job.id)).length,job.wait);
}
console.log('SJF and SRTF checked.');
