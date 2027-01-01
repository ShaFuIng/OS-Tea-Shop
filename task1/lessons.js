"use strict";
const names={FCFS:'先到先服務',SJF:'最短工作優先',RR:'時間片輪轉'};
const intro={
  FCFS:['First Come, First Served','先做最早抵達的訂單，每杯做到完成。','P1 的珍奶要做 6 單位，後面的紅茶雖然只要 1 單位，卻得先等 9 單位。長工作可能拖慢整排短工作。'],
  SJF:['Shortest Job First','每次空出手，就從已抵達的訂單挑製作時間最短的一杯。','這裡採非搶先式。開始做就不會被中斷。三杯同時抵達，先做 P3 最快。若短工作不斷抵達，長工作可能等很久。'],
  RR:['Round Robin','每張訂單一次最多用一個時間片。時間到了還沒完成，就保留進度、排回隊尾。','時間片為 2 時，P1 做完前 2 單位就換 P2。每張訂單較快有機會開始，但平均等待時間未必最短。']
};
function welcome(){
  modal('01　CPU 排程',`<div class="welcome"><div>${sprite(0)}</div><div><h3>第一天來飲料店嗎？</h3><p>一位店員，幾張訂單。你會先做哪一杯？</p></div></div>
    <button class="path" id="learn">${icon('book')}<span>新手教學<small>從點餐認識 CPU、等待佇列與甘特圖</small></span>${icon('arrow')}</button>
    <button class="path" id="free">${icon('orders')}<span>自由實驗<small>自訂或隨機產生訂單，比較三種排程</small></span>${icon('arrow')}</button>`);
  $('#learn').onclick=()=>lesson(0);
  $('#free').onclick=edit;
}
const steps=[
  ['一次只能做一杯','在這個單核心模型裡，我是 CPU，訂單就是程序（Process）。CPU 排程要決定下一張交給我做的訂單。','P1 珍珠奶茶、P2 抹茶拿鐵和 P3 紅茶一起抵達。哪一杯先做，會改變客人等待的時間。'],
  ['看懂訂單','抵達時間（Arrival Time）是顧客進店的時刻。製作時間（Burst Time）是這張訂單總共需要占用 CPU 多久。','抵達但還沒輪到的訂單會掛在等待佇列（Ready Queue）。店員空下來時，就依演算法挑選下一張。'],
  ['讀懂甘特圖','橫軸是時間。每個色塊標示當時執行哪張訂單，寬度代表執行多久。Idle 代表店員還沒有訂單可做。','這是先到先服務（FCFS）。P3 在時間 0 抵達，9 才開始，等待 9 單位。點主畫面的甘特圖可以回看任一時刻。'],
  ['換個順序再試一次','同一組訂單也能先做最短的（SJF），或每張輪流做一小段（RR）。試試哪一種讓客人平均等得最短。','先按播放，接著選「比較結果」。鍵盤也能操作，空白鍵播放或暫停，左右鍵移動一格，R 重設。']
];
function lesson(n){
  const [heading,body,note]=steps[n];
  modal('新手教學　'+(n+1)+' / 4',`<h3>${heading}</h3><p>${body}</p>
    ${n<2?`<div class="sample">${[0,1,2].map(i=>`<div>${sprite(i+4)}${badge(i)}<br>${[6,3,1][i]} 單位</div>`).join('')}</div>`:mini(schedule(presets[1][1],'FCFS'))}
    <p>${note}</p>
    <div class="actions"><button id="last">${n?'上一步':'回選單'}</button><button class="primary" id="advance">${n===3?'載入教學訂單':'下一步'} ${icon('arrow')}</button></div>`);
  $('#last').onclick=()=>n?lesson(n-1):welcome();
  $('#advance').onclick=()=>{
    if(n<3)return lesson(n+1);
    orders=presets[1][1];mode='FCFS';quantum=2;init();dlg.close();
  };
}
let demoTimer;
dlg.addEventListener('close',()=>clearInterval(demoTimer));
function explain(m){
  clearInterval(demoTimer);
  const [en,rule,note]=intro[m],demo=schedule(presets[1][1],m,2);
  modal('演算法介紹',`<div class="group">${modes.map(x=>`<button data-demo="${x}" aria-pressed="${m===x}">${x}</button>`).join('')}</div>
    <h3>${names[m]} <small>${en}</small></h3><p>${rule}</p>
    <div class="demo"><p>範例｜同時抵達 · ${badge(0)} 6　${badge(1)} 3　${badge(2)} 1</p>
    <div id="demoBar"></div><div class="actions"><span id="demoText"></span><button id="again">重播示範</button></div></div>
    <p>${note}</p><small>${m==='RR'?'若剛好有新訂單抵達，先加入新訂單，再放回時間片用盡的訂單。':'條件相同時先看抵達時間，再依編號由小到大。'}</small>
    <button class="primary" id="apply">用 ${m} 跑目前訂單</button>`);
  dlg.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>explain(b.dataset.demo));
  function animate(){
    clearInterval(demoTimer);
    let k=reduce.matches?demo.total:0;
    function show(){
      $('#demoBar').innerHTML=mini(demo,k);
      $('#demoText').textContent='t = '+k+'　'+(k===demo.total?'全部完成':'製作 '+nameOf(demo.frames[k].active));
      if(k===demo.total)clearInterval(demoTimer);
      k++;
    }
    show(); if(k<=demo.total)demoTimer=setInterval(show,610);
  }
  $('#again').onclick=animate;animate();
  $('#apply').onclick=()=>{mode=m;init();dlg.close()};
}
function edit(){
  let draft=orders.map(x=>x.slice());
  modal('今日訂單',`<div class="actions tools"><label>顧客人數 <select id="count">${Array.from({length:8},(_,i)=>'<option>'+(i+1)+'</option>').join('')}</select></label>
    <button id="shuffle">隨機產生</button>
    <select id="preset" aria-label="載入教學範例"><option value="">載入教學範例</option>${presets.map(([x],i)=>`<option value="${i}">${x}</option>`).join('')}</select></div>
    <form id="form">
    <table><thead><tr><th>顧客</th><th>飲料</th><th>抵達時間<small>Arrival Time</small></th><th>製作時間<small>Burst Time</small></th></tr></thead><tbody></tbody></table>
    <p class="hint">抵達時間 0–99，製作時間 1–99。請輸入整數，抵達時間相同時按編號排隊。</p>
    <div class="actions"><button type="button" id="cancel">取消</button><button class="primary">確認訂單，開始營業</button></div></form>`);
  function rows(){
    $('#count').value=draft.length;
    $('tbody').innerHTML=draft.map((pair,i)=>`<tr><td>${badge(i)}</td><td>${drinks[i]}</td>${pair.map((v,k)=>`<td><input type="number" aria-label="P${i+1} ${k?'製作':'抵達'}時間" min="${k}" max="99" required value="${v}" data-i="${i}" data-k="${k}"></td>`).join('')}</tr>`).join('');
  }
  rows();
  $('tbody').oninput=e=>{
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
  return r.total*(r.total>=100?36:matchMedia('(max-width:650px)').matches?20:29);
}
function mini(r,k=r.total){
  return `<div class="mini" style="min-width:${miniWidth(r)}px">${gantt(r,k)}</div>`;
}
function formula(r){
  modal(r.mode+'　等待時間怎麼算？',`<p>只計算訂單已抵達、卻沒有使用 CPU 的時間。若一杯分成多段製作，每次回到隊尾的等待都要加進去。</p>
    <div class="note">等待時間 ＝ 完成時間 − 抵達時間 − 製作時間</div>
    <p>以下使用整輪模擬完成後的結果${r.mode==='RR'?'（時間片 '+r.quantum+'）':''}。</p>
    <table><thead><tr><th>訂單</th><th>首次執行</th><th>完成 − 抵達 − 製作</th><th>等待</th></tr></thead><tbody>
    ${r.jobs.map(j=>`<tr><td>${badge(j.id)}</td><td>${j.start}</td><td>${j.end} − ${j.arrival} − ${j.burst}</td><td>${j.wait}</td></tr>`).join('')}</tbody></table>
    <strong>平均等待時間 ＝（${r.jobs.map(j=>j.wait).join(' + ')}）÷ ${r.jobs.length} ＝ ${fmt(r.wait)}</strong>
    <button id="all" class="primary">比較三種排程</button>`,true);
  $('#all').onclick=compare;
}
function compare(){
  const runs=modes.map(m=>schedule(orders,m,quantum));
  const best=Math.min(...runs.map(r=>r.wait)),wins=runs.filter(r=>r.wait===best);
  modal('同一組訂單，三種排程',`<p>共 ${orders.length} 張訂單，RR 時間片為 ${quantum}。三張甘特圖共用同一個時間比例。</p>
    <div class="scrollcharts">${runs.map(r=>`<div style="min-width:${miniWidth(r)}px"><strong>${r.mode}　${names[r.mode]}</strong>${mini(r)}</div>`).join('')}</div>
    <div class="note">${wins.length===3?'這組訂單的平均等待時間相同。':wins.map(r=>r.mode).join('、')+' 的平均等待時間最短，為 '+fmt(best)+' 單位。'}</div>
    <table><thead><tr><th>演算法</th><th>平均等待</th><th>平均周轉</th><th>平均回應</th><th>明細</th></tr></thead><tbody>${runs.map((r,i)=>`<tr><td>${r.mode}</td><td><b>${fmt(r.wait)}</b></td><td>${fmt(r.turn)}</td><td>${fmt(r.response)}</td><td><button data-run="${i}">計算</button></td></tr>`).join('')}</tbody></table>
    <small>周轉時間從抵達算到完成，回應時間從抵達算到第一次執行。此模型不計切換成本。</small><button id="return" class="primary">返回模擬</button>`,true);
  dlg.querySelectorAll('[data-run]').forEach(b=>b.onclick=()=>formula(runs[b.dataset.run]));
  $('#return').onclick=()=>dlg.close();
}
$('#compare').onclick=compare;
$('#formula').onclick=()=>formula(result);
$('#edit').onclick=edit;
$('#explain').onclick=()=>explain(mode);
$('#help').onclick=welcome;
$('#chartHelp').onclick=()=>lesson(2);
if(location.hash==='#enter')setTimeout(()=>{if(!dlg.open&&!timer&&t===0)welcome()},520);
else welcome();

