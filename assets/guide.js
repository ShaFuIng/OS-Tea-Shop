'use strict';

// A chapter uses the normal experiment, clock and data. Only its narration
// and the transition to the next example are controlled here.
let tour=null;
function teach({title=document.body.dataset.title,intro,summary,quick,free,book,chapters,begin,ready,auto=true,apply,selected}){
  const theory=book.title;
  let timer=0,chapter=-1,generation=0,ended=false;
  const main=$('main'),line=$('.choice')||$('.choices');
  line.insertAdjacentHTML('afterbegin',`<div class="showControls"><span>示範</span><select id="part" aria-label="示範章節">${chapters.map((name,i)=>`<option value="${i}">${i+1} · ${name}</option>`).join('')}</select><button id="takeOver">自由操作</button></div>`);
  function clearCue(){main.querySelectorAll('.cue').forEach(node=>node.classList.remove('cue'))}
  function cue(selector){
    if(chapter<0)return;
    clearCue();
    if(selector)main.querySelectorAll(selector).forEach(node=>node.classList.add('cue'));
  }
  function leave(){
    if(chapter<0)return;
    generation++;chapter=-1;ended=false;clearCue();main.classList.remove('showcase');
    pause();
  }
  function start(n=0){
    clearInterval(timer);if(dlg.open)dlg.close();
    pause();ended=false;chapter=n;clearCue();
    main.classList.add('showcase');$('#part').value=n;
    const id=++generation;
    ready.then(()=>{if(generation===id&&!dlg.open)begin(n)});
  }
  function complete(){
    if(chapter<0)return;
    if(chapter<chapters.length-1)start(chapter+1);
    else{ended=true;cue('#avg,#verdict,.counts')}
  }
  $('#part').onchange=e=>start(+e.target.value);
  $('#takeOver').onclick=leave;
  document.addEventListener('click',e=>{
    if(chapter<0)return;
    if(e.target.closest('#play')&&ended){e.stopPropagation();start();return}
    if(e.target.closest('#edit,#free,#stepA,#stepB,#log button,#log tr,#timeline,#orderSheet [data-time],#requests button,#history button,[data-jump],#demoOpen,#demoLock,#apply'))leave();
    if(e.target.closest('#reset,#prev,#next'))ended=false;
  },true);
  function welcome(){
    clearInterval(timer);
    modal(title,`<div class="welcome"><div>${sprite(0)}</div><div><h3>${intro[0]}</h3><p>${intro[1]}</p></div></div>
      <button class="path" id="learn">${icon('book')}<span>${theory}<small>${summary}</small></span>${icon('arrow')}</button>
      <button class="path" id="quick">${icon('play')}<span>動畫示範<small>${quick}</small></span>${icon('arrow')}</button>
      <button class="path" id="free">${icon('orders')}<span>自由實驗<small>${free}</small></span>${icon('arrow')}</button>`);
    $('#learn').onclick=()=>explain(0);
    $('#free').onclick=()=>$('#edit').click();
    $('#quick').onclick=()=>start();
  }
  function explain(index=0){
    clearInterval(timer);
    const topic=book.tabs[index];
    modal(`${title} · ${theory}`,`<div class="reader">
      <div class="topics">${book.tabs.map(([tab],i)=>`<button data-topic="${i}" data-demo="${tab}" aria-pressed="${i===index}">${tab}</button>`).join('')}</div>
      <h3>${topic[1]}</h3><p>${topic[2]}</p>
      <div class="film"><div id="lessonScene"></div><div class="filmFooter"><span id="caption"></span><div class="filmKeys"><button id="filmPrev" aria-label="上一格">${icon('prev')}</button><small id="filmCount"></small><button id="filmNext" aria-label="下一格">${icon('next')}</button><button id="again">${icon('reset')}重播</button></div></div></div>
      <p class="takeaway">${topic[3]}</p>
      <div class="readingActions"><button id="menuReturn">回選單</button>${apply&&topic[5]?'<button id="apply">套用 '+topic[0]+'</button>':''}<button class="primary" id="watch">動畫示範 ${icon('arrow')}</button></div></div>`,true);
    dlg.querySelectorAll('[data-topic]').forEach(b=>b.onclick=()=>explain(+b.dataset.topic));
    $('#menuReturn').onclick=welcome;
    $('#watch').onclick=()=>start();
    if($('#apply'))$('#apply').onclick=()=>{dlg.close();apply(topic[0])};
    const frames=topic[4]();
    let i=0;
    function paint(){
      const [picture,text]=frames[i];
      $('#filmPrev').disabled=i===0;$('#filmNext').disabled=i===frames.length-1;
      $('#filmCount').textContent=(i+1)+' / '+frames.length;
      $('#lessonScene').innerHTML=picture;$('#caption').textContent=text;
      const chart=$('#lessonScene .lessonChart');
      if(chart)chart.scrollLeft=chart.scrollWidth*Number(chart.dataset.progress)-chart.clientWidth*.7;
    }
    function replay(){
      clearInterval(timer);
      i=0;paint();
      if(reduce.matches)return;
      timer=setInterval(()=>{
        if(!dlg.open||!$('#lessonScene')){clearInterval(timer);return}
        if(document.hidden)return;
        i++;paint();if(i===frames.length-1)clearInterval(timer);
      },2350);
    }
    $('#filmPrev').onclick=()=>{clearInterval(timer);i--;paint()};
    $('#filmNext').onclick=()=>{clearInterval(timer);i++;paint()};
    $('#again').onclick=replay;replay();
  }
  dlg.addEventListener('close',()=>{if(!dlg.open)clearInterval(timer)});
  $('#help').onclick=welcome;
  $('#explain').onclick=()=>explain(selected?.()??0);
  if(auto)welcome();
  tour={welcome,explain,start,cue,leave,complete,get active(){return chapter>=0},get chapter(){return chapter},get finished(){return ended}};
  return tour;
}
