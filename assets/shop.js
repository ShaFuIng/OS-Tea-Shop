"use strict";
const $ = s=>document.querySelector(s);
const home = document.body.classList.contains('home');
const icons = {
  cup:'M4 7h16M6 7l2 14h9l2-14M5 7l1-3h12l1 3M13 4l2-3h3M7 12q3-2 6 0t5 0M11 16h.2M14 18h.2M15 15h.2',
  ticket:'M2 6h20v4a2 2 0 0 0 0 4v4H2v-4a2 2 0 0 0 0-4zM8 7v2m0 2v2m0 2v2m4-6h6m-6 3h4',
  fridge:'M7 2h10q2 0 2 2v16H5V4q0-2 2-2M5 10h14M8 6v1m0 6v3m-1 4v2m10-2v2',
  book:'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5Q17 3 12 6v15',
  home:'M2 11 12 2l10 9M5 9v12h5v-7h4v7h5V9',
  orders:'M8 4H4v17h16V4h-4M8 2h8v5H8zM8 11h8m-8 5h6',
  prev:'M5 5v14M19 5 9 12l10 7z',next:'M19 5v14M5 5l10 7-10 7z',
  reset:'M3 11a9 9 0 1 1 2 7M3 4v7h7',play:'M6 3v18l14-9z',
  pause:'M7 5v14M17 5v14',chart:'M4 20v-7h3v7zM11 20V4h3v16zM18 20V9h3v11z',
  arrow:'M3 12h17m-7-7 7 7-7 7', info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 11v6m0-10v.5',
  close:'M6 6l12 12M18 6 6 18',sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',check:'M4 12l5 5L20 6'
};
const icon = name=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name==='pause'?4:2}" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
const cup = `<svg aria-hidden="true" viewBox="0 0 40 44" stroke="#301e16" stroke-width="2.8" stroke-linejoin="round"><path d="M24 15 31 2h5l-7 14" fill="#ffa640"/><path fill="#fff8e8" d="M5 14h30l-4 27H9z"/><path fill="#f7b458" stroke="none" d="M8 21q5-3 12 0t12 0l-2 18H10z"/><path fill="#ffefcc" d="M3 10h34v6H3z"/><path stroke="white" d="M11 19l1 7"/><path stroke-width="5" stroke-linecap="round" d="M15 34h.1m5-6h.1m3 7h.1m4-6h.1"/></svg>`;
const palette=['#8ed5ff','#ffb47d','#d2b6ff','#97e7b7','#ffaec3','#f9de81','#81e3da','#dac8ad'];
const sprite = i=>`<i class="sprite" style="--x:${i%4*100/3}%;--y:${Math.floor(i/4)*50}%"></i>`;
const dlg=$('dialog');
function modal(title,content,wide=false) {
  if (!home) pause();
  dlg.className=wide?'wide':'';
  dlg.innerHTML=`<div class="modalTop"><h2 id="title">${title}</h2><button aria-label="關閉" class="plain" id="close">${icon('close')}</button></div><div class="paper">${content}</div>`;
  $('#close').onclick=()=>dlg.close();
  if(!dlg.open)dlg.showModal();
  dlg.scrollTop=0;
}
dlg.addEventListener('click',e=>{ if(e.target===dlg) {
  const r=dlg.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
}});
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
function mosaic(reverse,done) {
  if(reduce.matches){done?.();return}
  const canvas=document.createElement('canvas');
  document.body.append(canvas);
  const w=canvas.width=innerWidth,h=canvas.height=innerHeight,size=Math.max(18,Math.round(w/36));
  const ctx=canvas.getContext('2d'),start=performance.now();
  function step(now){
    const f=Math.min(1,(now-start)/450);
    ctx.clearRect(0,0,w,h);
    for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
      const n=Math.abs(Math.sin(x*33+y*27));
      const wave=(x/w*.55+y/h*.25+n*.20);
      const p=Math.max(0,Math.min(1,(f-(reverse?1-wave:wave)*.67)/.33));
      const d=(reverse?1-p:p)*size;
      if (!d) continue;
      ctx.fillStyle=d===size?'#17362b':n>.8?'#efbe64':n>.5?'#658357':'#294e3a';
      ctx.fillRect(x+(size-d)/2,y+(size-d)/2,Math.ceil(d)+1,Math.ceil(d)+1);
    }
    if(f<1) requestAnimationFrame(step);
    else if(reverse)canvas.remove();
    else done();
  }
  requestAnimationFrame(step);
}
function leave(e){
  if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const href=e.currentTarget.href;
  if(!home)pause();
  mosaic(false,()=>location.href=href);
}
addEventListener('pageshow',e=>{
  if(e.persisted)document.querySelectorAll('canvas').forEach(c=>c.remove());
  if(location.hash==='#enter'||e.persisted)mosaic(true);
});
let sound=false,audioCtx;
function ding(hz=560) {
  if(!sound||!audioCtx)return;
  const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.frequency.value=hz; g.gain.setValueAtTime(.045,t);g.gain.exponentialRampToValueAtTime(.0001,t+.18);
  o.connect(g).connect(audioCtx.destination);o.start();o.stop(t+.2);
}
$('header').innerHTML=`<div class="brand">${cup} OS Tea Shop</div><h1>${home?'作業系統互動實驗室':'01　CPU 排程'}</h1>
<nav><button id="sound" aria-label="開啟音效" title="開啟音效">${icon('mute')}</button>
${home?'':`<button id="edit">${icon('orders')}訂單設定</button>`}
<button id="help">${icon('book')}${home?'玩法說明':'教學說明'}</button>
${home?'':`<a id="back" href="../index.html#enter">${icon('home')}回首頁</a>`}</nav>`;
$('#sound').onclick=()=>{
  sound=!sound;
  if(sound){audioCtx??=new AudioContext();audioCtx.resume();ding()}
  $('#sound').innerHTML=icon(sound?'sound':'mute');
  $('#sound').title=sound?'關閉音效':'開啟音效';
  $('#sound').setAttribute('aria-label',$('#sound').title);
};
$('.scene').innerHTML=`<div class="shop"><div class="clerk">${sprite(0)}</div>
<div class="drinks">${[0,1,2].map(i=>`<span>${cup}</span>`).join('')}</div>
<div class="guests"></div><div class="zzz">z</div></div>`;
function clerk(frame){
  $('.clerk i').style.setProperty('--x',frame*100/3+'%');
}
function guest(id){
  return `<div class="person" style="--color:${palette[id]};--delay:-${id*.43}s" data-id="${id}"><span>P${id+1}</span>${sprite(id+4)}</div>`;
}
if(home){
  $('.guests').innerHTML=[1,0,3,2].map((id,i)=>guest(id)).join('');
  const lessons=[
    ['CPU 排程','哪一杯飲料該先做？','FCFS　·　SJF　·　RR','cup'],
    ['程序同步','為什麼兩位客人拿到相同號碼？','Lost Update　·　Mutex','ticket'],
    ['頁面置換','冰箱滿了，該換掉哪種原料？','FIFO　·　LRU','fridge']
  ];
  $('.classes').innerHTML=lessons.map(([name,question,tags,img],i)=>`<article class="frame"><div class="slate">
  <h2><b>0${i+1}</b>${name}${icon(img)}</h2><p>${question}</p><strong>${tags}</strong>
  ${i?'<span class="soon">準備中</span>':`<a id="enter" href="task1/index.html#enter">開始實驗 ${icon('arrow')}</a>`}</div></article>`).join('');
  $('#enter').onclick=leave;
  $('#help').onclick=()=>modal('歡迎來到 OS Tea Shop',`<h3>一間飲料店，三個作業系統問題</h3>
    <p>先到 CPU 排程櫃檯。跟著店員認識排程，或自己安排訂單，比較顧客等待的時間。</p>
    <p>上方的喇叭可開啟提示音。程序同步與頁面置換還在準備中。</p>
    <button class="primary" id="ok">知道了</button>`);
  dlg.addEventListener('click',e=>{if(e.target.id==='ok')dlg.close()});
  if(!reduce.matches)setInterval(()=>clerk([1,2,3,2,1,2,3,2,1,0,0,0,0,0,0][Math.floor(performance.now()/185)%15]),155);
  $('.classes article').addEventListener('pointerenter',()=>ding(430));
}else $('#back').onclick=leave;

