"use strict";
const names={FCFS:'先到先服務',SJF:'非搶先最短工作優先',SRTF:'搶先式最短剩餘時間優先',RR:'時間片輪轉'};
const intro={
  FCFS:['First Come, First Served','先做最早抵達的訂單，每杯做到完成。P1、P2 同時抵達，依編號從 P1 開始。','P4 在 t = 2 抵達，只要 1 單位，卻要等到 t = 19 才能開始。長工作排在前面，短工作也會跟著等。'],
  SJF:['Shortest Job First','從已抵達的訂單中選製作時間最短的一杯。採非搶先式，開始後就做完這杯。製作時間相同時比抵達時間，再比編號。','t = 4 時，P4 和 P5 都只需要 1 單位。P4 在 t = 2 就到了，比 t = 3 抵達的 P5 早，所以先做 P4。'],
  SRTF:['Shortest Remaining Time First','新訂單抵達時，比較剩餘時間。新訂單更短時，先放下手上的飲料，改做新訂單。','P2 做到 t = 2 時還剩 2 單位。剛抵達的 P4 只要 1 單位，所以先做 P4。換成非搶先 SJF，P2 會做到 t = 4。'],
  RR:['Round Robin','每張訂單一次最多用一個時間片。時間到了還沒完成，就先把半成品放在櫃檯，訂單排回隊尾。輪到它再取回繼續。','時間片為 2 時，P1 做完前 2 單位就換 P2。這組訂單中，RR 的平均回應時間最短，但平均等待時間比 SJF 長。']
};


function setupGuide(){
  const fcfs=schedule(lunchRush,'FCFS',2);
  function film(r,times){
    return times.map(k=>{
      const f=r.frames[k];
      const note=k===r.total?`完成！平均等待 ${fmt(r.wait)} 單位。`:
        `t = ${k}　${nameOf(f.active)} ${f.dispatch?'開始這一段':'繼續製作'}，還需要 ${r.jobs[f.active].burst-f.used[f.active]} 單位。`;
      return [`<div class="lessonChart" style="--duration:${r.total}" data-progress="${k/r.total}">${mini(r,k)}</div>`,note];
    });
  }
  const methods=[...modes,'SRTF'];
  const tabs=[
    ['基本概念','一位店員，六張訂單','店員代表單核心 CPU，每張訂單代表一個程序。已抵達、能開始做的訂單排在就緒佇列，由排程演算法決定下一杯。','抵達時間（AT）是下單時刻，製作時間（BT）是這杯飲料總共需要占用 CPU 多久。',()=>
      ['t = 0　P1、P2 一起抵達。','t = 1　P3 抵達，製作需要 6 單位。','t = 2　P4 抵達，製作時間只有 1 單位。','t = 3　P5 抵達，和 P4 一樣只需要 1 單位。','t = 5　最後一位顧客 P6 抵達。'].map((caption,i)=>[
        `<div class="rushCards">${lunchRush.map(([at,bt],j)=>`<div class="cell ${at===[0,1,2,3,5][i]?'lit':''}">${sprite(j+4)}<b>P${j+1} ${drinks[j]}</b><small>t = ${at} 抵達</small><span>製作 ${bt} 單位</span></div>`).join('')}</div>`,caption])],
    ['甘特圖','色塊愈長，占用 CPU 愈久','從左往右讀。FCFS 先做 P1（0 到 9），接著做 P2（9 到 13）。P4 在 t = 2 抵達，t = 19 才開始，等了 17 單位。','等待時間 ＝ 完成時間 − 抵達時間 − 製作時間。六人平均等待為 (0 + 9 + 12 + 17 + 17 + 16) ÷ 6 ≈ 11.83。',()=>film(fcfs,[0,9,13,19,20,23])],
    ...methods.map(m=>[m,`${m} · ${names[m]}`,intro[m][1],intro[m][2],()=>{
      const r=schedule(lunchRush,m,2);
      return film(r,[...new Set([0,1,...r.segments.map(s=>s.end)])]);
    },true])
  ];
  return teach({auto:false,title:'01　CPU 排程',ready:teaStage.ready,
    intro:['飲料店開門了！','六位顧客陸續進店，前兩位同時下單。先做哪一杯，大家平均等得最短？'],
    summary:'認識店員與 CPU，從甘特圖看懂等待時間',
    quick:'用同一組六人訂單比較 FCFS、SJF 和 RR',
    free:'自訂抵達時間與製作時間，或隨機產生訂單',
    book:{title:'演算法說明',tabs},chapters:modes,
    begin:i=>{orders=lunchRush;mode=modes[i];quantum=2;init();toggle()},
    apply:m=>{mode=m;init()},selected:()=>2+methods.indexOf(mode)
  });
}
function edit(){
  let draft=orders.map(x=>x.slice());
  modal('設定飲料訂單',`<div class="actions tools"><label>顧客人數 <select id="count">${Array.from({length:8},(_,i)=>'<option>'+(i+1)+'</option>').join('')}</select></label>
    <button id="shuffle">隨機產生</button>
    <select id="preset" aria-label="載入教學範例"><option value="">載入教學範例</option>${presets.map(([x],i)=>`<option value="${i}">${x}</option>`).join('')}</select></div>
    <form id="form">
    <table><thead><tr><th>顧客</th><th>飲料</th><th>抵達時間<small>Arrival Time</small></th><th>製作時間<small>Burst Time</small></th></tr></thead><tbody></tbody></table>
    <p class="hint">抵達時間 0–99，製作時間 1–99。請輸入整數，同時抵達時按編號入隊。SJF 先比製作時間，再比抵達時間，最後比編號。</p>
    <div class="actions"><button type="button" id="cancel">取消</button><button class="primary">確認訂單，開始營業</button></div></form>`);
  function rows(){
    $('#count').value=draft.length;
    $('#form tbody').innerHTML=draft.map((pair,i)=>`<tr><td>${badge(i)}</td><td>${drinks[i]}</td>${pair.map((v,k)=>`<td><input type="number" aria-label="P${i+1} ${k?'製作':'抵達'}時間" min="${k}" max="99" required value="${v}" data-i="${i}" data-k="${k}"></td>`).join('')}</tr>`).join('');
  }
  rows();
  $('#form tbody').oninput=e=>{
    const {i,k}=e.target.dataset;
    draft[i][k]=e.target.value;
  };
  $('#count').onchange=e=>{
    const count=+e.target.value;
    while(draft.length<count)draft.push([draft.length,3]);
    draft.length=count;rows();
  };
  $('#shuffle').onclick=()=>{draft=draft.map((_,i)=>[i?Math.floor(Math.random()*draft.length*1.6):0,1+Math.floor(Math.random()*8)]);rows()};
  $('#preset').onchange=e=>{
    if(e.target.value==='')return;
    draft=presets[+e.target.value][1].map(x=>x.slice());e.target.value='';rows();
  };
  $('#form').onsubmit=e=>{e.preventDefault();orders=draft.map(p=>p.map(Number));init();dlg.close()};
  $('#cancel').onclick=()=>dlg.close();
}
function miniWidth(r){
  return r.total>=100?r.total*36+'px':`calc(${r.total} * var(--unit-width,29px))`;
}
function mini(r,k=r.total){
  return `<div class="mini" style="min-width:${miniWidth(r)}">${gantt(r,k)}</div>`;
}

function formula(r){
  const sum=key=>r.jobs.map(j=>j[key]).join(' + ');
  const fields=[['抵達','AT'],['製作','BT'],['首次執行','ST'],['完成','CT'],['等待','WT'],['周轉','TAT'],['回應','RT']];
  modal(r.mode+'　排程計算明細',`<div class="resultHead"><b>${names[r.mode]}${r.mode==='RR'?' · 時間片 '+r.quantum:''}</b><span>${r.jobs.length} 張訂單 · 完整模擬結果</span></div>
    <div class="scrollcharts">${mini(r)}</div>
    <table class="results"><thead><tr><th>程序</th>${fields.map(([label,key])=>`<th>${label}<small>${key}</small></th>`).join('')}</tr></thead>
    <tbody>${r.jobs.map(j=>`<tr><th>${badge(j.id)}</th><td>${j.arrival}</td><td>${j.burst}</td><td>${j.start}</td><td>${j.end}</td><td>${j.wait}</td><td>${j.turn}</td><td>${j.response}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th colspan="5">平均（時間單位）</th><td>${fmt(r.wait)}</td><td>${fmt(r.turn)}</td><td>${fmt(r.response)}</td></tr></tfoot></table>
    <div class="worked"><label>代入數值 <select id="whichJob" aria-label="選擇程序查看計算">${r.jobs.map(j=>`<option value="${j.id}">${nameOf(j.id)} ${drinks[j.id]}</option>`).join('')}</select></label><div id="math"></div></div>
    <div class="note">平均等待時間 ＝（${sum('wait')}）÷ ${r.jobs.length} ＝ <b>${fmt(r.wait)}</b></div>
    <button id="all" class="primary">比較排程結果</button>`,true);
  function showExample(){
    const j=r.jobs[Number($('#whichJob').value)];
    $('#math').innerHTML=`<div>周轉 ＝ 完成 − 抵達 <b>${j.end} − ${j.arrival} ＝ ${j.turn}</b></div>
      <div>等待 ＝ 周轉 − 製作 <b>${j.turn} − ${j.burst} ＝ ${j.wait}</b></div>
      <div>回應 ＝ 首次執行 − 抵達 <b>${j.start} − ${j.arrival} ＝ ${j.response}</b></div>`;
    dlg.querySelectorAll('tbody tr').forEach((el,i)=>el.classList.toggle('example',i===j.id));
  }
  $('#whichJob').value=r.jobs.reduce((a,b)=>a.wait>b.wait?a:b).id;
  $('#whichJob').onchange=showExample;showExample();
  $('#all').onclick=compare;
}
function compare(){
  const runs=(mode==='SRTF'?[...modes,'SRTF']:modes).map(m=>schedule(orders,m,quantum));
  function fastest(key,label){
    const best=Math.min(...runs.map(r=>r[key])),wins=runs.filter(r=>r[key]===best);
    const who=wins.length===runs.length?'全部相同':wins.map(r=>r.mode).join('、')+' 最短';
    return `平均${label}時間　<b>${who}（${fmt(best)}）</b>`;
  }
  modal('同一組訂單，排程比較',`<p>共 ${orders.length} 張訂單，RR 時間片為 ${quantum}。各張甘特圖共用同一個時間比例。</p>
    <div class="scrollcharts">${runs.map(r=>`<div style="min-width:${miniWidth(r)}"><strong>${r.mode}　${names[r.mode]}</strong>${mini(r)}</div>`).join('')}</div>
    <div class="note fastest">${fastest('wait','等待')}<br>${fastest('response','回應')}</div>
    <table><thead><tr><th>演算法</th><th>平均等待</th><th>平均周轉</th><th>平均回應</th><th>明細</th></tr></thead><tbody>${runs.map((r,i)=>`<tr><td>${r.mode}</td><td><b>${fmt(r.wait)}</b></td><td>${fmt(r.turn)}</td><td>${fmt(r.response)}</td><td><button data-run="${i}">計算</button></td></tr>`).join('')}</tbody></table>
    <small>周轉時間從抵達算到完成，回應時間從抵達算到第一次執行。此模型不計切換成本。</small><button id="return" class="primary">返回模擬</button>`,true);
  dlg.querySelectorAll('[data-run]').forEach(b=>b.onclick=()=>formula(runs[b.dataset.run]));
  $('#return').onclick=()=>dlg.close();
}
$('#compare').onclick=compare;
$('#formula').onclick=()=>formula(result);
$('#edit').onclick=edit;
const {welcome}=setupGuide();
$('#chartHelp').onclick=()=>tour.explain(1);
const demoId=new URLSearchParams(location.search).get('demo');
if(demoId!=null){
  if(demoId==='1'){orders=presets[0][1];init()}
  if(demoId==='line'){orders=presets[6][1];mode='FCFS';init()}
  if(demoId==='rr'){orders=presets[4][1];mode='RR';quantum=2;init()}
  if(demoId==='srtf'){orders=presets[0][1];mode='SRTF';init()}
  teaStage.ready.then(()=>{if(!timer&&!dlg.open&&!reduce.matches)toggle()});
}else if(location.hash==='#enter')setTimeout(()=>{if(!dlg.open&&!timer&&t===0)welcome()},520);
else welcome();

