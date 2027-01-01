'use strict';
(function(){
  const {parse,run,presets,ingredients}=FridgeLab;
  let seq=presets[0][2],count=3,policy='FIFO',log=run(seq,count,policy),at=0;
  const ended=()=>at===seq.length;
  const name=n=>ingredients[n]||'原料 '+n;
  const page=n=>n<ingredients.length?`${n} ${name(n)}`:`原料 ${n}`;
  const numbers=Array.from({length:8},(_,i)=>`<option>${i+1}</option>`).join('');
  const product=n=>n<ingredients.length?`<i class="item" style="background-position:${n%4*100/3}% ${Math.floor(n/4)*50}%"></i>`:'';
  const reset=()=>{at=0};
  function advance(){at++}
  function configure(refs,frames,method){
    labPlayer.manual(()=>{
      seq=refs;count=frames;policy=method;log=run(seq,count,policy);
      reset();createBoard();
    },false);
  }
  setupButtons();
  $('#capacity').innerHTML=numbers;
  $('#capacity').onchange=e=>configure(seq,Number(e.target.value),policy);
  document.querySelectorAll('#modes button').forEach(el=>el.onclick=()=>{
    if(policy!==el.textContent)configure(seq,count,el.textContent);
  });
  const shelfX=i=>420+(i-(count-1)/2)*Math.min(110,462/count);
  const board=$('#history');
  function createBoard(){
    $('#requests').innerHTML=seq.map((n,i)=>`<button data-at="${i+1}" title="第 ${i+1} 步"><small></small>${product(n)}<b>${n}</b> ${ingredients[n]||'原料'}</button>`).join('');
    $('#requests').onclick=e=>{
      const btn=e.target.closest('button');
      if(btn)labPlayer.manual(()=>at=+btn.dataset.at,false);
    };
    const compact=count>5;
    $('#slotLabels').classList.toggle('tight',compact);
    board.style.setProperty('--rows',count+2);
    board.classList.toggle('dense',compact);
    board.style.setProperty('--digits',Math.max(...seq).toString().length);
    board.innerHTML='<div class="col labels"><b>頁碼</b>'+Array.from({length:count},(_,i)=>`<span>F${i+1}</span>`).join('')+'<b>結果</b></div>'+
      log.slice(1).map(s=>`<button class="col" data-n="${s.n}" aria-label="第 ${s.n} 步，存取頁 ${s.page}">
        <b>${s.page}</b>${s.slots.map((v,i)=>`<span class="${i===s.frame?s.hit?'found':'changed':''}">${v??'·'}</span>`).join('')}
        <b class="${s.hit?'good':'bad'}">${s.hit?'✓':'×'}</b></button>`).join('');
    board.scrollLeft=0;
    $('#slotLabels').innerHTML=log[0].slots.map((_,i)=>`<div class="slot" style="left:${shelfX(i)/8.4}%"><b>F${i+1}</b><span></span><small></small></div>`).join('');
    $('#capacity').value=count;
    document.querySelectorAll('#modes button').forEach(el=>el.setAttribute('aria-pressed',policy===el.textContent));
  }
  board.onclick=e=>{
    const col=e.target.closest('button');
    if(col)labPlayer.manual(()=>at=Number(col.dataset.n),false);
  };
  const rule=()=>policy==='FIFO'?'最早放入':'最久沒用';
  function reason(s){
    if(!at)return `依需求單取原料。冰箱有就命中，沒有就缺頁，得從冷凍倉庫取貨。`;
    const request=`${page(s.page)} · `;
    if(s.hit)return request+`命中 F${s.frame+1}。`+(policy==='FIFO'?'FIFO 保留原本的放入順序。':'LRU 把它記為最近使用。');
    if(s.victim===null)return request+`缺頁。從硬碟載入空格 F${s.frame+1}，不必換掉原料。`;
    return request+`缺頁。換掉 F${s.frame+1} 裡${rule()}的${name(s.victim)}（頁 ${s.victim}）。`;
  }

  // Use the preceding snapshot so that loading this request cannot affect
  // the timestamps used to choose its victim.
  function stamp(n,frame){
    for(let k=n;k>=1;k--){
      if(log[k].frame===frame&&(policy==='LRU'||!log[k].hit))return k;
    }
    return 0;
  }
  const criterion=()=>policy==='FIFO'?'放入時間':'上次使用';
  function candidates(s){
    return log[s.n-1].slots.map((v,i)=>({v,i,time:stamp(s.n-1,i)}));
  }
  // Use the existing explanation space on phones to keep playback controls still.
  const narrow=matchMedia('(max-width:850px)');
  function placeComparison(){
    const row=$('#decision');
    if(narrow.matches)$('#reason').before(row);
    else $('#position').after(row);
  }
  narrow.addEventListener('change',placeComparison);
  placeComparison();
  function compareTimes(s){
    const row=$('#decision');
    row.classList.toggle('many',count>4);
    row.innerHTML=`<b>${policy}<span>${criterion()}</span><small>（步）</small></b><div class="ranking">${candidates(s).map(({v,i,time})=>
      `<span class="${i===s.frame?'chosen':''}" title="F${i+1} ${page(v)}，第 ${time} 步"><em>${count>4?'F'+(i+1):name(v)}</em><b>${time}</b></span>`).join('')}</div>`;
  }
  $('#why').onclick=()=>{
    const s=log[at],entries=candidates(s);
    modal(`第 ${at} 步 · ${policy} 置換原因`,`<p>前台需要${name(s.page)}（頁 ${s.page}）。冰箱已滿，${policy} 會換掉${rule()}的原料。</p>
      <table class="evidence"><thead><tr><th>頁框</th><th>原有原料</th><th>${criterion()}</th><th>決定</th></tr></thead><tbody>
      ${entries.map(({v,i,time})=>`<tr class="${i===s.frame?'chosen':''}"><td>F${i+1}</td><td>${product(v)}${page(v)}</td><td>第 ${time} 步</td><td>${i===s.frame?'換出':'保留'}</td></tr>`).join('')}</tbody></table>
      <div class="note">${name(s.victim)}${policy==='FIFO'?'在第':'上一次在第'} ${entries[s.frame].time} 步${policy==='FIFO'?'放入':'使用'}，${count===1?'冰箱只有一格':'時間最早'}，所以把 F${s.frame+1} 換成${name(s.page)}。</div>
      <p>${policy==='FIFO'?'FIFO 看放入的時間，命中時不會重設。':'LRU 看最後一次取用的時間。即使以前經常取用，只要最久沒用，仍會先換掉。'}</p>
      <button class="primary" id="returnStep">回到第 ${at} 步</button>`);
    $('#returnStep').onclick=()=>dlg.close();
  };
  function alignReceipt(){
    const requestList=$('#requests');
    const currentRequest=requestList.querySelector('[aria-current=step]')||requestList.firstElementChild;
    if(!currentRequest)return;
    requestList.scrollTop=currentRequest.offsetTop-(requestList.clientHeight-currentRequest.offsetHeight)/2;
    requestList.scrollLeft=currentRequest.offsetLeft-(requestList.clientWidth-currentRequest.offsetWidth)/2;
  }
  new ResizeObserver(()=>{
    alignReceipt();
    centerItem(board,board.querySelector('[aria-current=step]'));
  }).observe($('#requests'));

  let phaseKey,recorded,visualsReady=false;
  function render(){
    const n=seq[Math.max(0,at-1)];
    phaseKey='';recorded=-1;$('#decision').hidden=true;
    $('#prev').disabled=!at;
    for(const [i,b] of Array.from($('#requests').children).entries()){
      b.setAttribute('aria-current',i+1===at?'step':'false');
      b.firstElementChild.textContent=i+1===at?'▶':i<at?'✓':'·';
    }
    alignReceipt();
    const supply=[...new Set([...seq,...ingredients.map((_,i)=>i)])].slice(0,12);
    if(!supply.includes(n))supply[11]=n;
    $('#supply').innerHTML=supply.map(v=>`<span data-stock="${v}">${product(v)||v}</span>`).join('');
    $('#need').innerHTML=product(n)+(at?'前台需要 ':'下一份 ')+page(n);
    if(!visualsReady)present(log[at],log[at],at?'done':'idle',false);
  }
  function present(s,shown,stage,selecting){
    const key=stage+'-'+shown.n;
    if(key===phaseKey)return;
    phaseKey=key;
    const found=stage!=='idle'&&stage!=='check',slot='F'+(s.frame+1);
    const decision=$('#decision');
    if(selecting&&decision.hidden)compareTimes(s);
    decision.hidden=!selecting;
    $('#why').hidden=!(at&&!s.hit&&s.victim!==null&&shown===s);
    const outcome=$('#outcome');
    outcome.dataset.state=!found?'idle':s.hit?'hit':'miss';
    outcome.textContent=!at?'準備中':!found?'查找中':s.hit?'✓ 命中 Hit':'× 缺頁 Fault';
    const job=({check:'待命',missing:'準備補貨',choose:'換出 '+slot+' 的'+name(s.victim),fetch:'倉庫取貨',walk:'配送中',swap:'補入 '+slot,back:'返回倉庫'})[stage]||(s.hit?'無需補貨':'待命');
    const front=({idle:'依需求單取用',check:'檢查冰箱',hit:'前往 '+slot,back:'前往 '+slot,take:'取用一份',mix:'製作飲料',done:'✓ 已使用'})[stage]||'等待補貨';
    $('#order').textContent=job;$('#order').dataset.job=job;
    $('#phase').textContent=front;
    $('#supply').querySelector('[data-stock="'+seq[Math.max(0,at-1)]+'"]').classList.toggle('fetch',found&&!s.hit&&shown!==s);
    let note=reason(s);
    if(stage==='check')note=`前台需要${name(s.page)}。先檢查冰箱（記憶體）裡有沒有頁 ${s.page}。`;
    else if(stage==='missing')note='缺頁！'+(s.victim===null?'還有空格，直接從硬碟補貨。':'冰箱已滿，要先選出一格來置換。');
    else if(selecting)note=`${policy} 選擇${rule()}的${name(s.victim)}（頁 ${s.victim}），把${name(s.page)}放進 ${slot}。`;
    else if(s.hit&&shown!==s)note=`${slot} 已有${name(s.page)}，直接取用。後廚不用跑一趟。`;
    else if(stage==='done'&&ended())note=`${policy} 共命中 ${s.hits} 次，缺頁 ${s.faults} 次。`+(tour?.active&&policy==='FIFO'?'接著用同一張需求單試 LRU。':'點「比較結果」查看兩種策略第一次選擇不同的地方。');
    $('#reason').textContent=note;
    if(recorded!==shown.n){
      recorded=shown.n;
      $('#position').textContent=`${shown.n} / ${seq.length}`;
      $('#hits').textContent=shown.hits;
      $('#faults').textContent=shown.faults;
      paintTable(shown);
    }
    paintTags(shown,found&&(s.hit||stage!=='missing'),selecting);
    tour?.cue(stage==='done'?'.counts':stage==='fetch'?'.warehouse':stage==='take'?'.col[aria-current=step]':'#sign');
  }
  function paintTable(s){
    board.querySelectorAll('button').forEach((el,i)=>{
      el.classList.toggle('future',i>=s.n);
      el.setAttribute('aria-current',i+1===at?'step':'false');
    });
    const current=board.querySelector('[aria-current=step]');
    if(!at)board.scrollLeft=0;
    else if(current.offsetLeft-board.scrollLeft<board.firstElementChild.offsetWidth+3)
      board.scrollLeft=current.offsetLeft-board.firstElementChild.offsetWidth-3;
    else centerItem(board,current);
  }
  function paintTags(s,found,selecting){
    $('#slotLabels').querySelectorAll('.slot').forEach((el,i)=>{
      el.className='slot'+(found&&log[at].frame===i?log[at].hit?' found':' changed':'');
      const prior=stamp(s.n,i);
      el.querySelector('span').textContent=s.slots[i]??'—';
      el.querySelector('small').textContent=prior?'第'+prior+(policy==='LRU'?'步用':'步放'):'空格';
      el.classList.toggle('first',selecting&&log[at].frame===i);
    });
  }
  $('#edit').onclick=()=>{
    modal('設定存取序列',`<form id="setup">
      <div class="samples">${presets.map(([title],i)=>`<button type="button" data-preset="${i}">${title}</button>`).join('')}<button type="button" id="random">隨機一組</button></div>
      <label>冰箱格數（Frames）<select id="size">${numbers}</select></label>
      <div><label for="refs">頁碼序列（Reference String）</label>
      <textarea id="refs" rows="3" required spellcheck="false">${seq.join(' ')}</textarea>
      <p class="hint">輸入 0–999 的整數，以空格或逗號分隔，最多 80 筆。也能點下方原料追加頁碼。12 以上以編號箱表示。</p></div>
      <div class="catalog">${ingredients.map((v,i)=>`<button type="button" data-page="${i}">${product(i)}${i} ${v}</button>`).join('')}</div>
      <div class="error" role="alert"></div>
      <div class="actions"><button type="button" id="clear">清空序列</button><button class="primary">套用並重新開始</button></div></form>`,true);
    const size=$('#size'),text=$('#refs');
    size.value=count;
    $('#setup').onclick=e=>{
      const el=e.target.closest('button[type=button]');
      if(!el)return;
      const {preset,page}=el.dataset;
      if(preset!==undefined){size.value=presets[preset][1];text.value=presets[preset][2].join(' ')}
      if(page!==undefined)text.value=(text.value.trim()+' '+page).trim();
      if(el.id==='clear'){text.value='';text.focus()}
      if(el.id==='random')text.value=Array.from({length:12},()=>Math.floor(Math.random()*Math.min(+size.value+3,12))).join(' ');
      $('.error').textContent='';
    };
    $('#setup').onsubmit=e=>{
      e.preventDefault();
      let refs;
      try{refs=parse(text.value)}catch(err){$('.error').textContent=err.message;text.focus();return}
      dlg.close();configure(refs,+size.value,policy);
    };
  };
  $('#compare').onclick=()=>{
    const both=['FIFO','LRU'].map(method=>run(seq,count,method));
    const diff=both[0].findIndex((s,i)=>s.frame!==both[1][i].frame||s.hit!==both[1][i].hit);
    const delta=both[0].at(-1).faults-both[1].at(-1).faults;
    const first=diff===-1?'這一組的每一格內容都相同。試著改變格數或存取順序。':
      `第一次不同在第 ${diff} 步，存取頁 ${seq[diff-1]}。FIFO 換掉頁 ${both[0][diff].victim}，LRU 換掉頁 ${both[1][diff].victim}。`;
    modal('同一份訂單 · 完整比較',`<p>${count} 格冰箱，存取 ${seq.length} 次。${delta===0?'兩者缺頁次數相同。':(delta>0?'LRU':'FIFO')+' 少了 '+Math.abs(delta)+' 次缺頁。'}</p>
      <div class="scroll comparison"><table><thead><tr><th>策略</th><th>命中</th><th>缺頁</th><th>缺頁率</th></tr></thead><tbody>`+
      both.map((list,j)=>{
        const last=list.at(-1);
        return `<tr><th>${j?'LRU':'FIFO'}</th><td>${last.hits}</td><td>${last.faults}</td><td>${(100*last.faults/seq.length).toFixed(1)}%</td></tr>`;
      }).join('')+`</tbody></table></div><div class="note">${first}</div>
      <div class="scroll traces"><table><tbody>`+
      ['頁碼','FIFO','LRU'].map((title,i)=>`<tr><th>${title}</th>${seq.map((n,j)=>`<td class="${j+1===diff?'different':''}">${i===0?n:both[i-1][j+1].hit?'✓':'×'}</td>`).join('')}</tr>`).join('')+
      `</tbody></table></div><div class="actions">${['FIFO','LRU'].map(method=>`<button class="primary" data-jump="${method}">${method} ${diff>0?'第 '+diff+' 步':'最終結果'}</button>`).join('')}</div>`,true);
    dlg.querySelectorAll('[data-jump]').forEach(el=>el.onclick=()=>{
      dlg.close();configure(seq,count,el.dataset.jump);
      labPlayer.manual(()=>at=diff>0?diff:seq.length,false);
    });
    if(diff>0)centerItem($('.traces'),$('.different'));
  };

  const g=$('#room').getContext('2d'),fg=$('#foreground').getContext('2d');
  g.imageSmoothingEnabled=fg.imageSmoothingEnabled=false;
  const {art,ready}=loadArt({room:'pantry.webp',fridge:'cold.webp',stock:'stock.webp',staff:'porter.webp',barista:'barista.webp'});
  function drawStock(n,x,y,size,g=fg){
    if(n===null||n===undefined)return;
    if(n<12)spriteAt(g,art.stock,n,4,3,x,y,size,size);
    else{
      g.fillStyle='#48271a';g.fillRect(x-size*.41,y-size*.72,size*.82,size*.72);
      g.fillStyle='#ffdfa2';g.fillRect(x-size*.41+2,y-size*.72+2,size*.82-4,size*.72-4);
      g.fillStyle='#492d21';g.font=`bold ${Math.floor(size*.32)}px Consolas, monospace`;g.textAlign='center';
      g.fillText(n,x,y-size*.24);
    }
  }

  const feet=211;
  function person(img,pose,x,flip,side){
    fg.fillStyle='#30170359';fg.beginPath();fg.ellipse(x,206,28,5,0,0,7);fg.fill();
    spriteAt(fg,img,pose,4,side,x,feet,110,110,flip);
  }
  function counter(){
    function box(x,y,w,h,c){fg.fillStyle=c;fg.fillRect(x,y,w,h)}
    box(677,174,156,42,'#44200f');
    box(680,181,150,31,'#904318');
    for(let i=681;i<829;i+=10){
      box(i,182,8,27,'#d77d32');box(i+1,184,2,24,'#f3b059');box(i,183,9,4,'#b45521');
    }
    box(675,174,159,10,'#512712');box(677,175,155,6,'#ffcd88');
    box(678,175,153,2,'#fff1b5');
    for(const x of [691,805]){
      box(x,150,3,13,'#572914');box(x-6,157,14,18,'#412519');
      box(x-5,159,12,14,x===691?'#e9a25c':'#ee9892');box(x-7,156,16,4,'#fff2cd');
      box(x-3,161,2,7,'#ffeac4');box(x+3,169,2,2,'#57301a');box(x,171,2,2,'#57301a');
    }
  }
  // The green stock clerk only moves on misses. In the second half of the
  // trip the replaced item goes back on the tray, away from the counter.
  function restock(q,s,target,mid,size){
    const home=124,dest=target-43*celRatio,dist=dest-home;
    if(q<=0||q>=1){person(art.staff,8,home,false,3);return}
    const go=clamp((q-.09)/.34),back=clamp((q-.65)/.35);
    const x=home+dist*(go-back),flip=q>=.65;
    const stride=Math.floor((flip?back:go)*dist/17)%4;
    const pose=q<.09?9:q<.43?4+stride:q<.65?10:(s.victim===null?0:4)+stride;
    person(art.staff,pose,x,flip,3);
    const tray=x+(flip?-32:32)*celRatio;
    if(q<.09)drawStock(s.page,home+33*celRatio,115+q*480,32);
    else if(q<.43)drawStock(s.page,tray,158,32);
    else if(q<.65){
      const f=(q-.43)/.22;
      const end=mid+size*.15;
      drawStock(s.page,target-6*(1-f),134+(end-134)*f-9*Math.sin(f*Math.PI),32+(size-32)*f);
      if(s.victim!==null)drawStock(s.victim,target-7*f+37*Math.sin(f*Math.PI),end+(137-end)*f-14*Math.sin(f*Math.PI),size+(32-size)*f);
    }else if(s.victim!==null)drawStock(s.victim,tray,158,32);
  }
  // Red apron takes a portion and returns to shake the cup. The original
  // page remains resident after it has been used.
  function prepare(q,s,target){
    const home=752,dest=target+39*celRatio,dist=home-dest;
    const go=clamp((q-.05)/.28),back=clamp((q-.47)/.29);
    const x=home-dist*(go-back);
    const flip=q>=.47&&q<.76;
    const stride=Math.floor((flip?back:go)*dist/17)%4;
    const pose=q<=.05?8:q<.33?stride:q<.39?9:q<.47?10:q<.76?4+stride:
      q<.98?pick([12,13,14,13,14,12,13,14,15],(q-.76)/.22):11;
    person(art.barista,pose,x,flip,4);
    if(q>=.39&&q<.47)drawStock(s.page,x-39*celRatio,137,30);
    if(flip)drawStock(s.page,x+26*celRatio,162,29);
    counter();
  }

  // One timeline controls sprite poses and when an access becomes visible.
  function pose(ms,points){
    if(ms<=0)return 0;
    for(let i=1;i<points.length;i++){
      const [end,v]=points[i],[start,u]=points[i-1];
      if(ms<=end)return u+(v-u)*(ms-start)/(end-start);
    }
    return 1;
  }
  const delivery=[[0,0],[450,.09],[1500,.43],[3000,.65],[4100,1]];
  const service=[[0,0],[800,.05],[1450,.33],[1780,.39],[2140,.47],[2960,.76],[4100,.98],[4700,1]];
  const departure=s=>s.victim===null?1600:3900;
  const duration=s=>!s.n?1200:s.hit?4700:departure(s)+6600;
  const span=()=>duration(log[at])+(tour?.active&&ended()?2900:0);
  function draw(p,intro,length){
    const s=log[at],before=log[at-1]||s;
    const width=Math.min(84,Math.floor(436/count)),height=96;
    const top=77,mid=top+.60*height,target=at?shelfX(s.frame):420;
    const size=Math.round(Math.min(55,.7*width));
    const ms=Math.min(duration(s),p*length),travel=ms-departure(s);
    const q=!at||s.hit?0:pose(travel,delivery);
    const use=!at?0:pose(s.hit?ms:(travel-3000)*4700/3600,service);
    const shown=!at||(s.hit?use>=.39:q>=.65)?s:before;
    const selecting=at&&!s.hit&&s.victim!==null&&ms>=1600&&shown!==s;
    const stage=!at?'idle':ms<800?'check':use>=.98?'done':use>=.76?'mix':use>=.39?'take':
      s.hit?'hit':ms<1600?'missing':travel<0?'choose':q<.09?'fetch':q<.43?'walk':q<.65?'swap':'back';
    present(s,shown,stage,selecting);
    fg.clearRect(0,0,840,224);g.drawImage(art.room,0,0,840,224);
    for(let i=0;i<count;i++){
      const x=shelfX(i),active=s.frame===i&&ms>=(s.hit?800:1600);
      g.fillStyle='#49210a66';g.beginPath();g.ellipse(x,167,width*.53,5,0,0,7);g.fill();
      if(active){
        g.shadowColor=s.hit?'#99ffac':'#ffe061';
        g.shadowBlur=reduce.matches?10:12+7*Math.sin(p*25);
      }
      g.drawImage(art.fridge,Math.round(x-width/2),top,width,height);
      g.shadowBlur=0;
      if(!active||s.hit||q<.43||q>=.65)drawStock(shown.slots[i],x,mid+size*.15,size,g);
      $('#slotLabels').children[i].style.top=(top+3)/2.24+'%';
    }
    restock(q,s,target,mid,size);prepare(use,s,target);
  }
  ready.then(()=>{visualsReady=true},()=>{});
  createBoard();
  labPlayer=makePlayer({render,draw,advance,back:()=>at=Math.max(0,at-1),reset,ended,
    span,ready});

  const example=[1,2,3,1,4,1];
  const policies=['FIFO','LRU'];
  function strip(method,steps){
    const trace=run(example,3,method);
    return steps.map(n=>{
      const s=trace[n],f='F'+(s.frame+1);
      return [s.slots.map((v,i)=>`<div class="cell ${s.frame===i?'lit':''}">F${i+1}${v===null?'<strong>—</strong>':product(v)+page(v)}</div>`).join(''),
        !n?'冰箱裡有三個空格。前台依序需要 1、2、3、1、4、1。':
        `第 ${n} 步，需要${name(s.page)}。`+(s.hit?`命中 ${f}，直接取用。`:s.victim===null?`缺頁，補進空格 ${f}。`:`缺頁，${method} 換出 ${f} 的${name(s.victim)}。`)];
    });
  }
  teach({
    intro:['前台要做飲料，冰箱放得下嗎？','前台依需求單取原料，冰箱只有三格。找不到時，後廚得跑一趟冷凍倉庫。冰箱滿了該換掉哪一份？'],
    summary:'認識命中、缺頁、FIFO 和 LRU',
    quick:'同一份需求單，第五步換哪一格？',
    free:'設定冰箱格數與頁碼序列',
    ready,chapters:policies,begin:i=>{configure(example,3,policies[i]);labPlayer.toggle()},
    apply:m=>configure(seq,count,m),selected:()=>2+policies.indexOf(policy),
    book:{title:'演算法說明',tabs:[
      ['基本概念','小冰箱與大倉庫','前台像執行中的程式，依序要求不同原料（頁面）。冰箱代表取用快、空間有限的記憶體，每一格 F1、F2、F3 都是一個頁框。','冷凍倉庫代表硬碟，容量大但取貨比較慢。原料的編號是頁碼，同一種原料可以反覆取用。',()=>strip('FIFO',[0,1,2,3])],
      ['Hit 與 Fault','需要的頁面在冰箱裡嗎？','命中（Hit）表示頁面已在記憶體，前台直接取用。缺頁（Page Fault）表示找不到，前台需要等待後廚從硬碟載入。','有空格也可能缺頁。只有缺頁而且冰箱已滿，才需要換掉一頁。',()=>strip('FIFO',[2,3,4,5])],
      ['FIFO','先進先出，先看放入時間','FIFO 會換掉最早放進來的原料。依序放入鮮奶、草莓、珍珠後，第 4 步再用一次鮮奶，仍不會改變鮮奶的放入時間。','第 5 步要抹茶。鮮奶最早放進來，所以先換掉它。第 6 步又要鮮奶，後廚得再跑一次。',()=>strip('FIFO',[3,4,5,6]),true],
      ['LRU','誰最久沒用到了？','LRU 看每一頁最後一次使用的時間。第 4 步又用了鮮奶，草莓在第 2 步用過，珍珠在第 3 步用過，因此先換出草莓。','每次命中都會更新使用時間。即使某頁過去很常用，只要它最久沒被用到，LRU 仍會選它。',()=>strip('LRU',[3,4,5,6]),true],
      ['比較策略','同一張需求單，不同選擇','依序需要 1、2、3、1、4、1。第 4 步再用一次 1，兩種策略都命中。第 5 步要放入 4，兩種策略開始選擇不同的頁面。','這一組 LRU 少一次缺頁。換了序列或格數，結果也可能改變。',()=>[3,4,5,6].map(n=>[policies.map(m=>{
        const s=run(example,3,m)[n];return `<div class="cell">${m}<strong>${s.slots.join(' ')}</strong>缺頁 ${s.faults} 次</div>`;
      }).join(''),['三格都滿了。','兩邊都用到 1，只有 LRU 更新使用時間。','FIFO 換掉 1，LRU 換掉 2。','再用 1，FIFO 缺頁，LRU 命中。'][n-3]])]
    ]}
  });

})();
