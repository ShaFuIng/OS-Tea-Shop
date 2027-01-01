"use strict";
const modes=['FCFS','SJF','RR'];
const drinks=['珍珠奶茶','綠茶拿鐵','紅茶','草莓牛奶','黑糖珍奶','青茶','柳橙紅茶','草莓冰沙'];
const lunchRush=[[0,9],[0,4],[1,6],[2,1],[3,1],[5,2]];
const presets=[
  ['午後尖峰',[[0,5],[1,3],[2,2],[3,4]]],
  ['大杯珍奶先到',[[0,6],[0,3],[0,1]]],
  ['冷清的早晨',[[2,2],[7,1]]],
  ['輪流製作',[[0,5],[0,4],[1,6],[3,3],[4,1]]],
  ['八人輪班',[[0,4],[0,3],[1,3],[1,4],[2,3],[2,3],[3,3],[3,4]]],
  ['講義第 22–23 頁',[[0,7],[2,4],[4,1],[5,4]]],
  ['八人排隊',[[0,5],[0,2],[1,2],[1,1],[2,3],[2,2],[3,1],[3,2]]],
  ['SJF 平手範例',[[0,1],[4,8],[1,8],[0,2],[2,1]]],
  ['午餐尖峰 · 六人比較（預設）',lunchRush]
];
let orders=lunchRush,mode='FCFS',quantum=2,result,t=0,timer=0;
const nameOf=id=>id==null?'Idle':'P'+(id+1);
const fmt=n=>n.toFixed(2);
const color=id=>palette[id]||'#cbc5ad';
const badge=id=>`<b class="badge" style="background:${color(id)}">${nameOf(id)}</b>`;
const chart=$('#timeline');
$('.scene').insertAdjacentHTML('beforeend',`<div class="clock"></div><div class="now"><div class="running"></div><span id="action"></span></div>
<div class="rail"><strong>就緒佇列 <small>Ready Queue</small></strong><div id="tickets"></div></div>`);
for(const [id,img] of Object.entries({reset:'reset',prev:'prev',next:'next',explain:'book',compare:'chart'}))
  $('#'+id).insertAdjacentHTML('afterbegin',icon(img));
$('#chartHelp').insertAdjacentHTML('beforeend',icon('info'));

function block(s,total,until){
  const width=(Math.min(s.end,until)-s.start)*100/total;
  const label=nameOf(s.id);
  return `<span class="block ${s.id==null?'idle':''}" title="${label} · ${s.start}–${Math.min(s.end,until)}" style="width:${width}%;background-color:${color(s.id)}">${label}</span>`;
}
// Label only visible dispatch boundaries. Future decisions remain hidden during play.
function gantt(r,until=r.total){
  const stops=new Set([0,until,r.total]);
  const parts=r.segments.filter(s=>s.start<until).map(s=>{
    stops.add(s.start);
    return block(s,r.total,until);
  });
  const ticks=[...stops].sort((a,b)=>a-b).map(n=>`<b class="tick" style="left:${n/r.total*100}%">${n}</b>`).join('');
  return `<div class="track" style="--cell:${100/r.total}%">${parts.join('')}${ticks}
    ${until<r.total?`<i class="cursor" style="left:${until*100/r.total}%"></i>`:''}</div>`;
}
function drawChart(){
  chart.setAttribute('aria-valuemax',result.total);
  chart.setAttribute('aria-valuenow',t);
  const spacing=result.total>=100?41:matchMedia('(max-width:650px)').matches?23:34;
  chart.style.minWidth=result.total*spacing+'px';
  chart.innerHTML=gantt(result,t);
  const v=$('#viewport'), x=chart.offsetWidth*t/result.total+20;
  if(x<v.scrollLeft+15||x>v.scrollLeft+v.clientWidth-18||!t)
    v.scrollLeft=Math.max(0,x-v.clientWidth*.45);
  v.classList.toggle('more',v.scrollWidth-v.clientWidth-v.scrollLeft>4);
}

function sjfDecision(f){
  const id=f.active,job=result.jobs[id];
  // The first queued job is the runner-up in the scheduler's own order.
  const next=result.jobs[f.queue[0]];
  if(!next||job.burst!==next.burst)return '';
  const tied=f.queue.filter(i=>orders[i][1]===job.burst);
  const pair=tied.length===1?`${nameOf(id)} 和 ${nameOf(next.id)}`:`${tied.length+1} 筆訂單`;
  const prefix=`${pair} 都需要 ${job.burst} 單位。`;
  if(job.arrival===next.arrival){
    return prefix+`${nameOf(id)} 和 ${nameOf(next.id)} 同時抵達，先做編號較小的 ${nameOf(id)}。`;
  }
  return prefix+`${nameOf(id)}（t = ${job.arrival}）比 ${nameOf(next.id)}（t = ${next.arrival}）早到，先做 ${nameOf(id)}。`;
}
function reason(f) {
  const id=nameOf(f.active);
  if(t===result.total)return '全部完成！切換排程，看看同一組訂單能省下多少等待時間。';
  if(f.active==null)return '還沒有訂單可做，CPU 閒置到 t = '+result.segments.find(s=>s.start>t).start+'。';
  const event=f.done!=null?nameOf(f.done)+' 完成。':f.expired!=null&&f.expired!==f.active?nameOf(f.expired)+' 時間片用完，回隊尾。':'';
  if(mode==='SRTF'){
    const a=f.preempted;
    if(a!=null)return id+' 只需 '+f.left+'，比 '+nameOf(a)+' 剩下的 '+(orders[a][1]-f.used[a])+' 短，先做 '+id+'。';
    if(!f.dispatch&&f.arrivals.some(i=>orders[i][1]===f.left))return '剩餘時間相同，繼續做 '+id+'。';
    return event+'SRTF 選剩餘時間最短的 '+id+'，還要 '+f.left+' 單位。';
  }
  if(mode==='SJF'&&!f.dispatch&&f.arrivals.length){
    const incoming=f.arrivals.reduce((a,b)=>orders[a][1]<=orders[b][1]?a:b);
    return nameOf(incoming)+' 需要 '+orders[incoming][1]+'，'+id+' 剩 '+f.left+'。非搶先式會先做完 '+id+'。';
  }
  if(mode==='SJF'){
    // Keep a tie explanation readable for up to three units. Only compare
    // orders that were actually present at dispatch, even after a seek.
    const start=result.jobs[f.active].start;
    if(t-start<3){
      const tie=sjfDecision(result.frames[start]);
      if(tie)return tie;
    }
  }
  if(f.dispatch){
    if(mode==='SJF')return event+id+' 是已抵達的訂單中製作時間最短的，先做 '+id+'。';
    if(mode==='RR')return event+'輪到 '+id+'，這次最多做 '+Math.min(quantum,orders[f.active][1]-f.used[f.active])+' 單位。';
    return event+id+' 最早排隊，先完成這杯。';
  }
  const arrival=f.arrivals.length?f.arrivals.map(nameOf).join('、')+' 抵達。':'';
  if(mode==='RR')return arrival+id+' 的時間片還剩 '+f.left+' 單位。';
  return arrival+(mode==='SJF'?'非搶先式 SJF，先做完 ':'依抵達順序，先完成 ')+id+'，還差 '+(orders[f.active][1]-f.used[f.active])+' 單位。';
}
// Reuse tickets so their movement shows how ready-queue order changes.
function drawQueue(f){
  const rail=$('#tickets');
  const old=new Map([...rail.querySelectorAll('[data-ticket]')].map(node=>
    [Number(node.dataset.ticket),{node,box:node.getBoundingClientRect()}]));
  rail.classList.toggle('busy',f.queue.length>3);
  if(!f.queue.length){rail.innerHTML='<small>目前無人等待</small>';return}
  const nodes=f.queue.map(i=>{
    const el=old.get(i)?.node||document.createElement('span');
    el.dataset.ticket=i;
    el.style.background=color(i);
    const remaining=orders[i][1]-f.used[i];
    el.title=nameOf(i)+' '+drinks[i]+'，剩餘 '+remaining+' 單位，共需 '+orders[i][1]+' 單位';
    el.setAttribute('aria-label',el.title);
    el.innerHTML=`<b>${nameOf(i)}</b><em>${drinks[i]}</em><small data-short="${remaining}/${orders[i][1]}">剩 ${remaining}<i> / </i>共 ${orders[i][1]}</small>`;
    return el;
  });
  rail.replaceChildren(...nodes);
  if(reduce.matches)return;
  nodes.forEach((el,index)=>{
    const last=old.get(f.queue[index])?.box;
    const pos=el.getBoundingClientRect();
    const start=last?{transform:'translate('+(last.left-pos.left)+'px,'+(last.top-pos.top)+'px)'}:
      {transform:'translateY(-10px) rotate(-6deg)',opacity:0};
    if(!last||last.left!==pos.left||last.top!==pos.top)
      el.animate([start,{transform:'none',opacity:1}],{duration:Math.min(340,800/Number($('#speed').value)),easing:'ease-out'});
  });
}
function drawScene(f){
  const id=f.active;
  $('.clock').textContent='t = '+t;
  const running=$('.running');
  if(id==null)running.innerHTML=t===result.total?'今日訂單完成！':'等待顧客 · Idle';
  else{
    const n=orders[id][1];
    running.innerHTML=`<b style="color:${color(id)}">${nameOf(id)}</b>　${drinks[id]}　${f.used[id]} / ${n} 單位<div><i style="width:${f.used[id]*100/n}%;background:${color(id)}"></i></div>`;
  }
  drawQueue(f);
  updateOrderSheet(f);
}

// The sheet keeps arrival order while the ready queue follows the selected policy.
const sheet=$('#orderSheet tbody');
sheet.onclick=e=>{
  const row=e.target.closest('[data-time]');
  if(row)jump(Number(row.dataset.time));
};
function buildOrderSheet(){
  const sorted=result.jobs.slice().sort((a,b)=>a.arrival-b.arrival||a.id-b.id);
  $('#orderSheet').style.setProperty('--jobs',sorted.length);
  sheet.innerHTML=sorted.map(j=>`<tr data-job="${j.id}" data-time="${j.arrival}">
    <th scope="row"><button class="badge" style="background:${color(j.id)}" title="${drinks[j.id]} · 跳至 t = ${j.arrival}" aria-label="${nameOf(j.id)} ${drinks[j.id]}，跳至抵達時間 ${j.arrival}">${nameOf(j.id)}</button></th>
    <td>${j.arrival}</td><td>${j.burst}</td><td></td><td><span></span></td></tr>`).join('');
  $('.orderScroll').scrollTop=0;
}
function updateOrderSheet(f){
  const states={future:'未抵達',done:'已完成',active:'製作中',ready:'就緒'};
  const view=$('.orderScroll');
  let focus;
  for(const row of sheet.rows){
    const id=Number(row.dataset.job),j=result.jobs[id];
    const state=t<j.arrival?'future':t>=j.end?'done':id===f.active?'active':'ready';
    row.dataset.state=state;
    row.classList.toggle('arriving',t===j.arrival);
    row.cells[3].textContent=state==='future'?'—':j.burst-f.used[id];
    row.cells[4].firstElementChild.textContent=states[state];
    if(!focus&&t===j.arrival)focus=row;
    if(state==='active'&&f.dispatch&&(!focus||t===j.arrival))focus=row;
  }
  if(t===0)view.scrollTop=0;
  else if(focus&&view.scrollHeight>view.clientHeight){
    const box=focus.getBoundingClientRect(),top=$('#orderSheet thead').getBoundingClientRect().bottom;
    const bottom=view.getBoundingClientRect().bottom;
    if(box.top<top)view.scrollTop+=box.top-top;
    else if(box.bottom>bottom)view.scrollTop+=box.bottom-bottom;
  }
}
function update(){
  const f=result.frames[t];
  drawScene(f); drawChart();
  $('#reason').textContent=reason(f);
  if(tour?.active){
    if(!t)$('#reason').textContent=['P1、P2 同時抵達。先做 9 單位的 P1，觀察後面的短訂單要等多久。','P1 要 9 單位，P2 只要 4。先做 P2，之後再比較已抵達的訂單。','時間片是 2。P1 做滿 2 單位就先放下，換 P2。'][tour.chapter];
    if(t===result.total)$('#reason').textContent=mode+' 平均等待 '+fmt(result.wait)+' 單位。'+(mode==='RR'?'點「比較結果」看看哪種排程的平均回應時間最短。':mode==='FCFS'?'接著讓短工作先做。':'接著看輪流製作。');
    tour.cue(t===result.total?'.metrics':!t?'.orderBook':f.dispatch?'.rail':'#viewport');
  }
  $('#finished').textContent='已完成 '+f.finished+' / '+orders.length;
  $('#avg').textContent=t===result.total?fmt(result.wait):'—';
  $('#unit').textContent=t===result.total?'時間單位':'模擬完成後顯示';
  $('#reason').title=$('#reason').textContent;
  $('#prev').disabled=t===0;
  $('#next').disabled=t===result.total;
  playLabel();paintProgress();
}
function init(){
  pause();t=0;
  result=schedule(orders,mode,quantum);
  $('#quantum').hidden=mode!=='RR';
  $('#q').value=quantum;
  $('#sjfType').hidden=mode!=='SJF'&&mode!=='SRTF';
  $('#sjfType').value=mode==='SRTF'?'SRTF':'SJF';
  document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===(mode==='SRTF'?'SJF':mode)));
  teaStage.setup(result);elapsed=0;buildOrderSheet();
  update();
}
let elapsed=0,lastTick=0,assetsReady=false;
function playLabel(){
  $('#play').innerHTML=timer?icon('pause')+'暫停':icon('play')+
    (t===result?.total&&elapsed>=teaStage.duration(t)?'重播':'播放');
}
function pause(){
  cancelAnimationFrame(timer);timer=0;playLabel();
}
function jump(n){
  pause();t=Math.max(0,Math.min(result.total,n));
  elapsed=t===result.total?teaStage.duration(t):0;
  update();
}
function paintProgress(){
  const span=teaStage.duration(t);
  const k=reduce.matches?0:teaStage.fraction(t,elapsed);
  teaStage.paint(t,reduce.matches?(t===result.total?span:Math.max(0,span-760)):elapsed);
  if(t===result.total)return;
  const track=chart.querySelector('.track'),cursor=track.querySelector('.cursor');
  const f=result.frames[t];
  const x=(t+k)*100/result.total;
  cursor.style.left=x+'%';
  let part=track.querySelector('.live');
  if(!part){
    part=document.createElement('span');
    part.dataset.cell=chart.clientWidth/result.total;
    part.className='live'+(f.active==null?' idle':'');
    part.style.left=t*100/result.total+'%';
    part.style.backgroundColor=color(f.active);
    if(f.dispatch||!t||result.frames[t-1].active!==f.active)part.textContent=nameOf(f.active);
    else track.querySelector('.block:last-of-type')?.classList.add('continue');
    track.insertBefore(part,cursor);
  }
  part.style.width=k*100/result.total+'%';
  part.style.color=(k*part.dataset.cell<21)?'transparent':'';
  if(f.active!=null){
    const id=f.active;
    $('.running i').style.width=(f.used[id]+k)*100/orders[id][1]+'%';
  }
}
function tick(now){
  const rate=Number($('#speed').value)*.78;
  elapsed+=Math.max(0,Math.min(now-lastTick,150))*rate;
  lastTick=now;
  while(elapsed>=teaStage.duration(t)){
    if(t===result.total){
      elapsed=teaStage.duration(t);pause();paintProgress();tour?.complete();return;
    }
    elapsed-=teaStage.duration(t);t++;
    update();
  }
  paintProgress();
  timer=requestAnimationFrame(tick);
}
function toggle(){
  if(timer){pause();return}
  if(!assetsReady)return;
  if(t===result.total&&elapsed>=teaStage.duration(t))jump(0);
  lastTick=performance.now();
  timer=requestAnimationFrame(tick);
  playLabel();
}
$('#play').onclick=toggle;
$('#prev').onclick=()=>jump(t-1);
$('#next').onclick=()=>jump(t+1);
$('#reset').onclick=()=>jump(0);
$('#modes').onclick=e=>{if(e.target.tagName==='BUTTON'&&mode!==e.target.textContent){mode=e.target.textContent;init()}};
$('#sjfType').onchange=e=>{mode=e.target.value;init()};
$('#q').onfocus=pause;
$('#q').onchange=e=>{
  const q=e.target.valueAsNumber;
  if(!Number.isInteger(q)||q<1||q>99){e.target.value=quantum;$('#reason').textContent='時間片請輸入 1 到 99 的整數。';return}
  if(q!==quantum){quantum=q;init()}
};
chart.onclick=e=>{
  const box=chart.getBoundingClientRect();
  jump(Math.round((e.clientX-box.left)/box.width*result.total));
};
document.addEventListener('keydown',e=>{
  if(dlg.open||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,select'))return;
  if(e.code==='Space' && e.target.matches('button:not(#play):focus-visible,a:focus-visible'))return;
  const commands={ArrowLeft:()=>jump(t-1),ArrowRight:()=>jump(t+1),KeyR:()=>jump(0),Space:()=>$("#play").click(),Home:()=>jump(0),End:()=>jump(result.total)};
  if(commands[e.code]){e.preventDefault();commands[e.code]()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('resize',()=>{drawChart();paintProgress()});
$('#viewport').addEventListener('scroll',()=>{
  const v=$('#viewport');
  v.classList.toggle('more',v.scrollWidth-v.clientWidth-v.scrollLeft>4);
});
$('#play').disabled=true;
teaStage.ready.then(()=>{
  assetsReady=true;
  $('#play').disabled=false;
}).catch(()=>{
  $('#reason').textContent='無法載入動畫圖集，請確認已完整解壓縮 task1/art 資料夾。';
});
init();
