'use strict';
const OrderLab=(()=>{
  const open=['LOAD','ADD','STORE'],locked=['LOCK',...open,'UNLOCK'];
  const ops=s=>s.mutex?locked:open,other=id=>id==='A'?'B':'A';
  const lane=()=>({pc:0,reg:null,written:null});
  function start(mutex=false,initial=0){
    if(!Number.isInteger(initial)||initial<0||initial>997)throw new RangeError('Initial counter');
    return {mutex,initial,counter:initial,owner:null,waiting:null,A:lane(),B:lane(),event:null};
  }
  const done=s=>s.A.pc===ops(s).length&&s.B.pc===ops(s).length;
  function step(prev,id){
    if(id!=='A'&&id!=='B')throw new TypeError('Thread');
    const op=ops(prev)[prev[id].pc];
    if(!op||prev.waiting===id)return prev;
    const s={...prev,[id]:{...prev[id]},event:{id,op,before:prev.counter}};
    const lane=s[id];
    if(op==='LOCK'&&s.owner){
      s.waiting=id;s.event.op='WAIT';return s;
    }
    if(op==='LOCK')s.owner=id;
    if(op==='LOAD')lane.reg=s.counter;
    if(op==='ADD')lane.reg++;
    if(op==='STORE')s.counter=lane.written=lane.reg;
    if(op==='UNLOCK')s.owner=s.waiting=null;
    lane.pc++;
    return s;
  }
  function next(s,pattern){
    const available=id=>s[id].pc<ops(s).length&&s.waiting!==id;
    if(done(s))return null;
    if(s.waiting)return s.owner;
    if(pattern==='serial')return available('A')?'A':'B';
    if(pattern==='random'&&available('A')&&available('B'))return Math.random()<.5?'A':'B';
    const wanted=s.event?other(s.event.id):'A';
    return available(wanted)?wanted:other(wanted);
  }
  function run(mutex,initial,requests=[]){
    const log=[start(mutex,initial)];
    function apply(id){
      const s=step(log.at(-1),id);
      if(s!==log.at(-1))log.push(s);
    }
    for(const id of requests)apply(id);
    while(!done(log.at(-1)))apply(next(log.at(-1),'alternate'));
    return log;
  }
  return {ops,start,done,step,next,run,other};
})();
if(typeof module!=='undefined')module.exports=OrderLab;
