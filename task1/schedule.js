"use strict";
// One snapshot at each integer boundary, after dispatch and before the next unit runs.
function schedule(input, mode, quantum = 2) {
  if (!['FCFS','SJF','RR','SRTF'].includes(mode) || !Number.isInteger(quantum) || quantum < 1 ||
      !input.length || input.some(([a,b]) => !Number.isInteger(a) || a < 0 || !Number.isInteger(b) || b < 1))
    throw new RangeError('Invalid schedule');
  const jobs = input.map(([arrival,burst],id) => ({id,arrival,burst,used:0}));
  const frames = [], segments = [], ready = [];
  const remaining = job => job.burst-job.used;
  const shortest = (a,b) => remaining(a)-remaining(b) || a.arrival-b.arrival || a.id-b.id;
  let active, left = 0, finished = 0;
  for (let t = 0; ; t++) {
    const arriving = jobs.filter(j => j.arrival === t);
    ready.push(...arriving);
    let done, expired, preempted;
    if (active && active.used === active.burst) {
      done = active.id;
      active.end = t;
      finished++;
      active = null;
    } else if (active && left === 0) {
      expired = active.id;
      ready.push(active);
      active = null;
    }
    if (mode === 'SRTF' && active && arriving.some(j=>remaining(j)<remaining(active))) {
      preempted = active.id;
      ready.push(active);
      active = null;
    }
    if (mode === 'SJF' || mode === 'SRTF') ready.sort(shortest);
    const dispatch = !active && ready.length > 0;
    if (dispatch) {
      active = ready.shift();
      active.start ??= t;
      left = mode === 'RR' ? quantum : remaining(active);
    }
    frames.push({t, finished, done, expired, preempted, dispatch, left, active:active?.id,
      arrivals: arriving.map(j=>j.id), queue:ready.map(j=>j.id), used:jobs.map(j=>j.used)});
    if (finished === jobs.length) break;
    if (dispatch || !segments.length || segments.at(-1).id !== active?.id)
      segments.push({id:active?.id, start:t, end:t});
    segments.at(-1).end++;
    if (active) { active.used++; left--; }
  }
  for (const j of jobs) {
    j.turn = j.end - j.arrival;
    j.wait = j.turn - j.burst;
    j.response = j.start - j.arrival;
  }
  const mean = key => jobs.reduce((sum,j) => sum+j[key],0)/jobs.length;
  return {jobs,mode,quantum,frames,segments,total:frames.length-1,
    wait:mean('wait'),turn:mean('turn'),response:mean('response')};
}
if (typeof module !== 'undefined') module.exports = schedule;

