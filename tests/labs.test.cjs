'use strict';
(function(){
  const assert=require('node:assert/strict');
  const T=require('../task2/model'),F=require('../task3/model');
  let checked=0;
  function interleave(path='',a=3,b=3){
    if(a)interleave(path+'A',a-1,b);
    if(b)interleave(path+'B',a,b-1);
    if(a||b)return;
    for(const mutex of [false,true]){
      const list=T.run(mutex,0,path);
      const final=list.at(-1),overlap=path!=='AAABBB'&&path!=='BBBAAA';
      const value=mutex||!overlap?2:1;
      assert.ok(T.done(final));
      assert.equal(final.counter,value);
      assert.equal(final.A.written===final.B.written,value===1);
      assert.equal(final.owner,null);
      assert.equal(final.waiting,null);
      assert.deepEqual(list[0],T.start(mutex));
      for(const [i,s] of list.entries()){
        if(!i)continue;
        const prev=list[i-1],{id,op,before}=s.event;
        assert.equal(before,prev.counter);
        assert.equal(s.counter,op==='STORE'?prev[id].reg:prev.counter);
        if(op==='WAIT'){
          assert.ok(mutex);
          assert.equal(prev.owner,T.other(id));
          assert.deepEqual(s[id],prev[id]);
          assert.equal(s.waiting,id);
          assert.equal(T.step(s,id),s);
        }else{
          assert.equal(s[id].pc,prev[id].pc+1);
          if(op==='LOAD')assert.equal(s[id].reg,prev.counter);
          if(op==='ADD')assert.equal(s[id].reg,prev[id].reg+1);
          if(mutex){
            assert.equal(s.owner,op==='UNLOCK'?null:id);
            if(op==='LOCK')assert.equal(prev.owner,null);
            else assert.equal(prev.owner,id);
          }
        }
      }
      checked++;
    }
  }
  interleave();
  assert.equal(checked,40);
  assert.throws(()=>T.start(false,998));
  assert.throws(()=>T.step(T.start(),'X'));
  for(const path of ['ABABAB','AAABBB','BBBAAA','BABAAB']){
    for(const mutex of [false,true]){
      const list=T.run(mutex,0,path),s=list.at(-1);
      console.log(path,mutex?'Mutex':'open',s.counter,s.A.written,s.B.written);
    }
  }
  for(const mutex of [false,true])for(const pattern of ['serial','alternate','random']){
    let s=T.start(mutex,997);
    for(let i=0;!T.done(s);i++){
      assert.ok(i<11);s=T.step(s,T.next(s,pattern));
    }
    assert.ok(s.counter===999||(!mutex&&s.counter===998));
  }
  assert.deepEqual(F.parse('0 2, 3，004、5\n5'),[0,2,3,4,5,5]);
  for(const s of ['',' , ','-1','1.5','4 x 2','1000','1 '.repeat(81)])assert.throws(()=>F.parse(s));
  for(const args of [[[],2,'FIFO'],[[999],0,'LRU'],[[1],9,'FIFO'],[[1],1,'OPT']])assert.throws(()=>F.run(...args));
  const cases=[[7,6],[10,9],[9,10],[3,3]];
  F.presets.forEach(([label,count,seq],k)=>{
    const totals=['FIFO','LRU'].map(m=>F.run(seq,count,m).at(-1).faults);
    console.log(label,totals);
    assert.deepEqual(totals,cases[k]);
  });
  assert.equal(F.run(F.presets[2][2],4,'FIFO').at(-1).faults,10);
  assert.deepEqual(F.run(F.presets[0][2],3,'FIFO')[5].slots,[4,2,3]);
  assert.deepEqual(F.run(F.presets[0][2],3,'LRU')[5].slots,[1,4,3]);
  // Independently select victims by timestamps instead of maintaining a queue.
  let seed=803;
  const random=n=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)>>>8)%n;
  let trials=0;
  for(let count=1;count<=8;count++)for(let sample=0;sample<40;sample++){
    const seq=Array.from({length:1+random(80)},()=>random(13));
    for(const method of ['FIFO','LRU']){
      const slots=Array(count).fill(null),time=slots.slice(),log=F.run(seq,count,method);
      let hits=0;
      for(const [i,n] of seq.entries()){
        const s=log[i+1],hit=slots.includes(n);
        let f=hit?slots.indexOf(n):slots.indexOf(null);
        if(f===-1)f=time.indexOf(Math.min(...time));
        assert.equal(s.victim,hit?null:slots[f]);
        if(hit)hits++;
        slots[f]=n;
        if(!hit||method==='LRU')time[f]=i;
        assert.equal(s.hit,hit);
        assert.equal(s.frame,f);
        assert.equal(s.hits,hits);
        assert.equal(s.faults,i+1-hits);
        assert.deepEqual(s.slots,slots);
        assert.deepEqual(s.order,time.map((_,k)=>k).filter(k=>time[k]!==null).sort((a,b)=>time[a]-time[b]));
      }
      trials++;
    }
  }
  console.log('Passed',checked,'thread cases,',trials,'page traces and all fixed examples.');
})();
