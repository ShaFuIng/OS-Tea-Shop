"use strict";
const modes=['FCFS','SJF','RR'];
const drinks=['珍珠奶茶','抹茶拿鐵','紅茶','草莓牛奶','芋頭鮮奶','青茶','柳橙綠茶','黑糖鮮奶'];
const presets=[
  ['午後尖峰',[[0,5],[1,3],[2,2],[3,4]]],
  ['大杯珍奶先到',[[0,6],[0,3],[0,1]]],
  ['冷清的早晨',[[2,2],[7,1]]],
  ['輪流製作',[[0,5],[0,4],[1,6],[3,3],[4,1]]]
];
let orders=presets[0][1],mode='FCFS',quantum=2,result,t=0,timer=0;
const nameOf=id=>id==null?'Idle':'P'+(id+1);
const fmt=n=>n.toFixed(2);
const color=id=>palette[id]||'#cbc5ad';
const badge=id=>`<b class="badge" style="background:${color(id)}">${nameOf(id)}</b>`;
const chart=$('#timeline');
$('.scene').insertAdjacentHTML('beforeend',`<div class="clock"></div><div class="running"></div>
<div class="rail"><strong>等待佇列 <small>Ready Queue</small></strong><div id="tickets"></div></div>`);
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
function reason(f) {
  const id=nameOf(f.active);
  if(t===result.total)return '全部完成！切換排程，看看同一組訂單能省下多少等待時間。';
  if(f.active==null)return '還沒有訂單可做，CPU 閒置到 t = '+result.segments.find(s=>s.start>t).start+'。';
  const event=f.done!=null?nameOf(f.done)+' 完成。':f.expired!=null?nameOf(f.expired)+' 時間片用完，回隊尾。':'';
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
  if(!f.queue.length){rail.innerHTML='<small>目前無人等待</small>';return}
  const nodes=f.queue.map(i=>{
    const el=old.get(i)?.node||document.createElement('span');
    el.dataset.ticket=i;
    el.style.background=color(i);
    const remaining=orders[i][1]-f.used[i];
    el.title=drinks[i]+'，剩餘 '+remaining+' 單位';
    el.innerHTML=nameOf(i)+'<small>剩 '+remaining+'</small>';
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
    running.innerHTML=`<b style="color:${color(id)}">${nameOf(id)}</b>　${drinks[id]}　${f.used[id]} / ${n}<div><i style="width:${f.used[id]*100/n}%;background:${color(id)}"></i></div>`;
  }
  drawQueue(f);
  // Patrons stay in arrival order. Only their tickets rotate.
  const here=result.jobs.filter(j=>j.arrival<=t&&t<j.end).sort((a,b)=>a.arrival-b.arrival||a.id-b.id);
  const count=here.length;
  for (const j of result.jobs){
    const el=$('.person[data-id="'+j.id+'"]');
    const i=here.indexOf(j),taking=f.done===j.id;
    if(!reduce.matches && (taking || (f.arrivals.includes(j.id)&&t>0))){
      el.querySelector('i').animate([{translate:'0 0'},{translate:'0 -6px'},{translate:'0 0'}],{
        duration:Math.min(265,420/Number($('#speed').value)),iterations:2,easing:'ease-in-out'
      });
    }
    el.classList.toggle('collect',taking);
    el.classList.toggle('active',id===j.id);
    el.classList.toggle('away',i<0&&!taking);
    el.style.left=(taking?75:i<0?(t>=j.end?106:-7):count<=4?28-i*7.2:39-i*4.65)+'%';
    el.style.height=count>4&&!taking?'min(33cqh,8cqw)':'';
    el.querySelector('span').textContent=nameOf(j.id)+(taking?' ✓':'');
    el.title=drinks[j.id];
  }
  $('.drinks').innerHTML=result.jobs.filter(j=>f.used[j.id]>0&&t<j.end&&j.id!==id).map(j=>
    `<span title="${nameOf(j.id)} 已做 ${f.used[j.id]}/${j.burst}" style="color:${color(j.id)}">${cup}<b>${nameOf(j.id)}</b></span>`).join('');
  clerk(id==null?0:2);
}
function update(){
  const f=result.frames[t];
  drawScene(f); drawChart();
  $('#reason').textContent=reason(f);
  $('#finished').textContent='已完成 '+f.finished+' / '+orders.length;
  $('#avg').textContent=t===result.total?fmt(result.wait):'—';
  $('#unit').textContent=t===result.total?'時間單位':'模擬完成後顯示';
  $('#reason').title=$('#reason').textContent;
  $('#prev').disabled=t===0;
  $('#next').disabled=t===result.total;
  playLabel();
}
function init(){
  pause();t=0;
  result=schedule(orders,mode,quantum);
  $('#quantum').hidden=mode!=='RR';
  $('#q').value=quantum;
  document.querySelectorAll('#modes button').forEach(b=>b.setAttribute('aria-pressed',b.textContent===mode));
  $('.guests').innerHTML=orders.map((_,i)=>guest(i)).join('');
  document.querySelectorAll('.person').forEach(el=>el.insertAdjacentHTML('beforeend','<em>'+cup+'</em>'));
  update();
}
function playLabel(){
  $('#play').innerHTML=timer?icon('pause')+'暫停':icon('play')+(t===result?.total?'重播':'播放');
}
function pause(){
  clearInterval(timer);timer=0;playLabel();
  document.body.classList.remove('playing');
}
function jump(n){
  pause();t=Math.max(0,Math.min(result.total,n));update();
}
function toggle(){
  if(timer){pause();return}
  if(t===result.total)jump(0);
  const period=1000/Number($('#speed').value);
  document.body.style.setProperty('--walk',Math.min(530,period*.68)+'ms');
  let phase=0;
  document.body.classList.add('playing');
  timer=setInterval(()=>{
    phase++;
    if(result.frames[t].active!=null&&!reduce.matches)clerk([1,2,3,2][phase%4]);
    if(phase%8===0){
      t++;
      if(result.frames[t].done!=null)ding(780);
      else if(result.frames[t].dispatch)ding(450);
      if(t===result.total)pause();
      update();
    }
  },period/8);
  playLabel();
}
$('#speed').onchange=()=>{if(timer){pause();toggle()}};
$('#play').onclick=toggle;
$('#prev').onclick=()=>jump(t-1);
$('#next').onclick=()=>jump(t+1);
$('#reset').onclick=()=>jump(0);
$('#modes').onclick=e=>{if(e.target.tagName==='BUTTON'&&mode!==e.target.textContent){mode=e.target.textContent;init()}};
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
  const commands={ArrowLeft:()=>jump(t-1),ArrowRight:()=>jump(t+1),KeyR:()=>jump(0),Space:toggle,Home:()=>jump(0),End:()=>jump(result.total)};
  if(commands[e.code]){e.preventDefault();commands[e.code]()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
window.addEventListener('resize',drawChart);
$('#viewport').addEventListener('scroll',()=>{
  const v=$('#viewport');
  v.classList.toggle('more',v.scrollWidth-v.clientWidth-v.scrollLeft>4);
});
init();

