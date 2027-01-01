'use strict';
const { chromium }=require('playwright');
const { pathToFileURL }=require('node:url');
const { resolve }=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage({viewport:{width:1366,height:768}});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    page.setDefaultTimeout(10000);
    const url=pathToFileURL(resolve('task1/index.html')).href;
    await page.goto(url);
    await page.click('#quick');
    await page.waitForFunction(()=>timer&&elapsed>200);
    await page.click('#play');
    const read=()=>page.evaluate(()=>[t,elapsed]);
    const frozen=await read();
    await page.selectOption('#speed','4');
    await page.waitForTimeout(140);
    assert.deepEqual(await read(),frozen);
    await page.click('#play');
    await page.waitForFunction(()=>t>=1);
    await page.click('#takeOver');
    assert.ok((await read())[0]>=1);
    await page.click('#edit');
    await page.selectOption('#preset','0');
    await page.click('#form .primary');
    await page.click('#orderSheet [data-time="3"] button');
    assert.deepEqual(await read(),[3,0]);
    assert.equal(await page.locator('.theatre').count(),1);
    const results=await page.evaluate(()=>{
      const check=(v,m)=>{if(!v)throw new Error(mode+' t='+t+' '+m)};
      const records=[];
      for(const batch of [presets[0][1],lunchRush,presets[2][1],Array.from({length:8},()=>[0,2]),[[0,1]]]){
        for(const algorithm of modes){
          mode=algorithm;quantum=batch.length===8?1:2;orders=batch;init();
          const events=[],actions=new Set();
          for(let n=0;n<result.total;n++){
            jump(n);
            const f=result.frames[n], next=result.frames[n+1];
            check($('#timeline').getAttribute('aria-valuenow')===String(n),'cursor');
            check(JSON.stringify(Array.from(document.querySelectorAll('[data-ticket]'),el=>Number(el.dataset.ticket)))===JSON.stringify(f.queue),'queue');
            for(const k of [.04,.28,.48,.69,.90,.99]){
              elapsed=teaStage.duration(t)*k;paintProgress();
              const action=$('#action').textContent;
              actions.add(action);
              if(action==='遞杯')check(next.done===f.active,'early handoff');
              if(k===.99&&next.done!=null){
                check(action==='遞杯','missed handoff');
                events.push(f.active);
              }
              const labels=Array.from(document.querySelectorAll('.actorID'));
              labels.forEach((el,id)=>{
                const job=result.jobs[id];
                if(n<job.arrival)check(el.hidden,'early arrival');
                if(!el.hidden&&el.textContent.includes('✓'))check(n>=job.end,'early collection');
              });
              if(batch.length===8&&n===1&&k===.90){
                check(labels.filter(el=>!el.hidden).length===8,'missing guests');
              }
            }
          }
          jump(result.total);
          check(!document.querySelector('.actorID:not([hidden])'),'exit');
          check($('#avg').textContent===result.wait.toFixed(2),'mean');
          check(document.querySelectorAll('#timeline .block').length===result.segments.length,'chart');
          check(events.length===orders.length&&new Set(events).size===orders.length,'duplicate handoff');
          records.push({mode,events,actions:[...actions],mean:result.wait});
        }
      }
      return records;
    });
    assert.deepEqual(results.slice(0,3).map(r=>r.events),[[0,1,2,3],[0,2,1,3],[2,1,0,3]]);
    for(const k of ['取紅茶','取綠茶','舀珍珠','打果汁','搖杯'])assert.ok(results[0].actions.includes(k));
    console.log('Checked',results.length,'runs, handoffs',results.slice(0,3).map(r=>r.events));
    await page.goto(url+'?demo=1');
    await page.waitForFunction(()=>timer&&elapsed>50);
    await page.selectOption('#speed','4');
    await page.waitForFunction(()=>t===result.total&&!timer,null,{timeout:18000});
    assert.equal(await page.textContent('#avg'),'4.25');
    assert.equal(await page.locator('.actorID:visible').count(),0);
    await page.goto(url+'?demo=rr');
    await page.waitForFunction(()=>assetsReady);
    const trial=await page.evaluate(()=>{
      function sample(n,k){
        jump(n);elapsed=teaStage.duration(n)*k;paintProgress();
        return [$('#action').textContent,Array.from(document.querySelectorAll('.cupID:not([hidden])'),el=>[+el.dataset.cup,+el.dataset.used])];
      }
      const samples=[sample(1,.82),sample(2,.5),sample(12,.04),sample(12,.7)];
      for(const algorithm of ['RR','SRTF','SJF']){
        mode=algorithm;
        for(const data of [presets[4][1],presets[0][1],presets[5][1],[[0,6]],Array.from({length:8},()=>[0,4])]){
          orders=data;quantum=1;init();
          for(let i=result.total-1;i>=0;i--){
            const f=result.frames[i];
            const [action,cups]=sample(i,.54);
            const expected=result.jobs.filter(j=>j.id!==f.active&&f.used[j.id]&&j.end>i).map(j=>[j.id,f.used[j.id]]);
            if(JSON.stringify(cups)!==JSON.stringify(expected))throw new Error(algorithm+' shelf mismatch '+i+' '+JSON.stringify(cups));
            if(data.length===1&&sample(i,.96)[1].length)throw new Error('single job on counter');
          }
        }
      }
      return samples;
    });
    assert.equal(trial[0][0],'暫放 P1');
    assert.deepEqual(trial[1][1],[[0,2]]);
    assert.equal(trial[2][0],'取回 P1');
    assert.equal(trial[2][1].length,6);
    assert.equal(trial[3][1].length,5);
    await page.goto(url+'?demo=1');
    await page.waitForFunction(()=>assetsReady);
    await page.click('#modes button:text-is("SJF")');
    await page.click('#next');
    assert.match(await page.textContent('.running'),/P1/);
    await page.selectOption('#sjfType','SRTF');
    await page.click('#next');
    assert.match(await page.textContent('.running'),/P2/);
    assert.match(await page.textContent('#reason'),/P2.*3.*P1.*4/);
    await page.click('#compare');
    assert.equal(await page.locator('.scrollcharts .track').count(),4);
    console.log('RR and SRTF cup placement, resume, backward seeking and mode switch verified.');
    await page.goto(pathToFileURL(resolve('task1/line.html')).href);
    await page.waitForFunction(()=>assetsReady);
    for(const width of [1366,390]){
      await page.setViewportSize({width,height:width===390?844:768});
      await page.waitForTimeout(100);
      const queue=await page.evaluate(()=>{
        pause();
        const ctx=document.querySelector('.theatre').getContext('2d');
        const original=ctx.drawImage,sizes=new Set(),names=new Set();
        ctx.drawImage=function(...args){
          const file=args[0].src.split('/').pop().split('.')[0];
          if(['bow','reach','glasses','cap','beret','runner','duck','phones','kitten'].includes(file)){
            sizes.add(args[7]+'x'+args[8]);names.add(file);
          }
          return original.apply(this,args);
        };
        function positions(n,ms){
          teaStage.paint(n,ms);
          return Array.from(document.querySelectorAll('.actorID'),el=>({
            x:parseFloat(el.style.left),zone:el.dataset.zone,hidden:el.hidden
          }));
        }
        try{
          for(const algorithm of ['RR','SJF','SRTF','FCFS']){
            orders=presets[6][1];mode=algorithm;init();
            for(let n=0;n<=result.total;n++){
              const span=teaStage.duration(n);
              for(const k of [0,.36,.68,.99])teaStage.paint(n,k*span);
            }
          }
          const full=positions(3,1300),hold=positions(5,590),wave=positions(5,860),step=positions(5,1450);
          const rewind=positions(3,1300);
          mode='RR';orders=presets[4][1];init();
          const before=positions(3,1300),after=positions(4,1400);
          return {sizes:[...sizes],names:[...names],full,hold,wave,step,rewind,before,after};
        }finally{ctx.drawImage=original}
      });
      assert.deepEqual(queue.sizes,['112x112']);
      assert.equal(queue.names.length,9);
      assert.ok(queue.full.every((a,i)=>!a.hidden&&a.zone===(i<4?'inside':'outside')));
      assert.deepEqual(queue.full.slice(1),queue.hold.slice(1));
      assert.ok(queue.wave[1].x>queue.full[1].x && queue.wave[7].x===queue.full[7].x);
      assert.deepEqual(queue.step.slice(1),queue.full.slice(0,-1));
      assert.deepEqual(queue.full,queue.rewind);
      assert.deepEqual(queue.before,queue.after);
      console.log('Queue verified at',width,queue.sizes,'4 in, 4 outside, one step after pickup');
    }
    assert.deepEqual(errors,[]);
    console.log('Playback, seeks, speed changes and final exit verified.');
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
