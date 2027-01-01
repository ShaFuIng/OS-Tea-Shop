'use strict';
(function(){
  const {start,step,done,next,run,ops,other}=OrderLab;
  const ids=['A','B'],verb={LOCK:'取鎖',WAIT:'等待',LOAD:'讀取',ADD:'加一',STORE:'寫回',UNLOCK:'解鎖'};
  let mutex=false,initial=0,pattern='alternate',log=[start()],at=0;
  const state=()=>log[at],ended=()=>done(state());
  function reset(){filling=false;at=0;log=[start(mutex,initial)]}
  function act(id){
    const s=step(state(),id);
    if(s===state())return;
    log.splice(++at,Infinity,s);
  }
  function advance(){
    if(at+1<log.length)at++;
    else act(next(state(),pattern));
  }
  function choose(lock){
    filling=false;
    labPlayer.manual(()=>{mutex=lock;reset()},false);
  }
  setupButtons();
  $('#lanes').innerHTML=ids.map(id=>`<div id="lane${id}" class="lane ${id.toLowerCase()}"><span>暫存器 ${id}　<b></b></span><button class="fire" id="step${id}"></button></div>`).join('');
  ids.forEach(id=>$('#step'+id).onclick=()=>labPlayer.manual(()=>act(id)));
  document.querySelectorAll('#modes button').forEach(el=>el.onclick=()=>{
    if(mutex!==(el.dataset.mode==='mutex'))choose(!mutex);
  });
  $('#log').onclick=e=>{
    const row=e.target.closest('[data-n]');
    if(row)labPlayer.manual(()=>at=+row.dataset.n,false);
  };
  function reason(s){
    if(!s.event)return mutex?'先按 A 取鎖，再按 B。B 能讀到訂單數嗎？':'兩位顧客同時送出訂單。按 A、B 各一次，看看兩人抄到了什麼。';
    const {id,op,before}=s.event,r=s[id].reg;
    if(op==='LOCK')return `${id} 取得唯一的鎖。接下來讀取、加一、寫回都由 ${id} 獨占。`;
    if(op==='WAIT')return `${s.owner} 持有鎖，${id} 必須等候，還不能讀取共用值。`;
    if(op==='UNLOCK')return `${id} 寫回後釋放鎖。`+(done(s)?'兩筆訂單都計入總數。':`${other(id)} 現在可以取鎖。`);
    if(op==='LOAD')return s[other(id)].reg!==null&&s[other(id)].written===null?
      `兩個執行緒都讀到 ${r}。後來共用值改變，已抄下的值也不會跟著變。`:`${id} 把共用值 ${r} 抄進自己的暫存器。`;
    if(op==='ADD')return `${id} 在暫存器算出 ${r-1} + 1 = ${r}，共用值仍為 ${before}。`;
    if(before===r)return `兩筆訂單都成功，${id} 卻把 ${before} 再寫成 ${r}。計數器少加了一次。`;
    return `${id} 寫回 ${r}。`+(mutex?'還要解鎖，才算離開臨界區。':done(s)?'兩筆更新都保留了。':'留意另一個執行緒的暫存器。');
  }
  function row(s,n){
    const {id,op,before}=s.event||{},v=id?s[id].reg:null;
    const lost=op==='STORE'&&before===s.counter;
    const value=op==='ADD'?`${v-1} → ${v}`:op==='LOAD'||op==='STORE'?v:'';
    const desc=`<b>${op}</b> <small>${verb[op]}</small> ${value}`;
    return `<tr data-n="${n}" class="${n>at?'future':''} ${lost?'lost':''}" aria-current="${n===at?'step':'false'}">
      <td><button aria-label="回到步驟 ${n}">${n}</button></td>${ids.map(i=>`<td class="${i.toLowerCase()}">${i===id?desc:'—'}</td>`).join('')}
      <td>${lost?'⚠ ':''}${s.counter}</td><td>${s.owner|| (mutex?'空閒':'無')}</td></tr>`;
  }

  function server(s){
    $('.gate').classList.toggle('held',!!s.owner);
    $('.gate').classList.toggle('open',!mutex);
    $('.screen').classList.toggle('error',done(s)&&s.counter===initial+1);
    $('#locker').textContent=!mutex?'無鎖 · 可交錯更新':s.owner?
      `臨界區 · ${s.owner} 持有鎖`+(s.waiting?` ｜ ${s.waiting} 等待`:''):'互斥鎖可用 · 先取鎖再讀取';
    for(const id of ids){
      const lane=s[id],worker=$('#worker'+id),wait=s.waiting===id;
      const active=s.event?.id===id;
      const writing=lane.written!==null;
      worker.querySelector('strong').textContent=lane.reg??'—';
      worker.classList.toggle('blocked',wait);
      $('#wire'+id).classList.toggle('shut',!!s.owner&&s.owner!==id);
      worker.querySelector('em').textContent=wait?'WAIT 等待':active?verb[s.event.op]:
        writing?'已寫回':s.owner===id?'持有鎖':lane.pc?'已暫停':'待執行';
      $('#sent'+id).textContent=writing?'✓ 下單成功':wait?'已下單，等待系統':lane.pc?'已下單，處理中':'已下單，等待處理';
    }
  }

  // Both the lesson and the live log point to the operation that just ran.
  // WAIT is a blocked lock attempt, not an instruction in the critical section.
  function program(s){
    const {id,op}=s.event||{};
    const focus=op==='WAIT'?'LOCK':op;
    function line(key,source){
      const current=key===focus;
      return `<div class="instruction" data-op="${key}" ${current?'aria-current="step"':''}><b>${current&&op==='WAIT'?'WAIT':key}</b><code>${source}</code></div>`;
    }
    const inside=line('LOAD','temp = counter;')+line('ADD','temp = temp + 1;')+line('STORE','counter = temp;');
    const label=op==='WAIT'?id+' 等待 '+s.owner+' 解鎖':op?'Thread '+id+' · '+verb[op]:'等待執行';
    const body=s.mutex?line('LOCK','mutex.lock();')+`<div class="critical" aria-label="臨界區">${inside}</div>`+line('UNLOCK','mutex.unlock();'):inside;
    return `<div class="listing ${op==='WAIT'?'blocked':id||''}"><div class="codeHead"><b>${s.mutex?'框內為臨界區':'無鎖更新'}</b><span>${label}</span></div>${body}</div>`;
  }
  function withCode(s,picture){
    return `<div class="walkthrough"><div class="registers">${picture}</div>${program(s)}</div>`;
  }
  function render(){
    const s=state(),lost=ended()&&s.counter!==initial+2;
    $('#prev').disabled=!at;
    document.querySelectorAll('#modes button').forEach(el=>el.setAttribute('aria-pressed',mutex===(el.dataset.mode==='mutex')));
    $('#counter').textContent=s.counter;
    server(s);
    $('#program').innerHTML=program(s);
    $('#goal').textContent=`預期 ${initial} + 2 = ${initial+2}`;
    $('#verdict').textContent=ended()?lost?'少算 1 筆 · Lost Update':'兩筆都計入':`目前 ${s.counter} 筆`;
    $('#verdict').className=ended()?lost?'bad':'good':'gold';
    for(const id of ids){
      const lane=s[id],op=ops(s)[lane.pc],waiting=s.waiting===id,btn=$('#step'+id);
      $('#lane'+id+' b').textContent=lane.reg??'—';
      btn.disabled=waiting||!op;
      btn.textContent=waiting?`${id} 等待鎖`:!op?`${id} 完成`:`${id} ▸ ${op} ${verb[op]}`;
    }
    $('#reason').textContent=reason(s);
    if(tour?.active){
      const op=s.event?.op;
      if(!op)$('#reason').textContent=mutex?'重播同一組訂單，這次讀取前要先拿到鎖。':'兩人各下一單，兩個執行緒都要替同一個計數器加一。';
      if(ended()&&lost)$('#reason').textContent='兩筆訂單只算到 1 筆。接著用一把鎖保護整段更新。';
      tour.cue(!op||op==='STORE'?'.screen':['LOCK','WAIT','UNLOCK'].includes(op)?'.gate':'#worker'+s.event.id);
    }
    $('#log tbody').innerHTML=log.map(row).join('');
    const list=$('#log'),active=$('#log [aria-current=step]');
    list.scrollTop=active.offsetTop-list.clientHeight+active.offsetHeight;
  }
  $('#edit').onclick=()=>{
    modal('設定執行條件',`<form id="setup"><label>起始訂單數（0–997）<input id="initial" type="number" min="0" max="997" required value="${initial}"></label>
      <label>自動執行順序<select id="pattern"><option value="alternate">A、B 輪流執行</option><option value="serial">先做完 A，再做 B</option><option value="random">隨機選擇</option></select></label>
      <p>兩位顧客各送一筆訂單。按 A 或 B 可以自己決定下一步，點紀錄任一列可以回看並改變順序。</p>
      <button class="primary">套用並重新開始</button></form>`);
    $('#pattern').value=pattern;
    $('#setup').onsubmit=e=>{
      e.preventDefault();initial=$('#initial').valueAsNumber;pattern=$('#pattern').value;
      dlg.close();choose(mutex);
    };
  };
  $('#compare').onclick=()=>{
    // Match the data operations between modes. Synchronization adds its own steps.
    const idsUsed=log.slice(1,at+1).filter(s=>['LOAD','ADD','STORE'].includes(s.event.op)).map(s=>s.event.id);
    let s=run(false,initial,idsUsed)[idsUsed.length];
    while(!done(s)){const id=next(s,pattern);idsUsed.push(id);s=step(s,id)}
    // A lock may already have serialized the observed data operations. Use a
    // clearly labelled alternating example to show what the lock prevented.
    const open=run(false,initial,mutex?'ABABAB':idsUsed),lock=run(true,initial,idsUsed);
    const lost=open.at(-1).counter!==initial+2;
    modal('兩筆訂單的計數結果',`<p>起始 ${initial} 筆，收到 2 筆訂單，預期 <strong>${initial+2}</strong> 筆。</p>`+
      [open,lock].map(list=>`<div class="note"><b>${list[0].mutex?'Mutex 互斥鎖':'無鎖'}　最終 ${list.at(-1).counter} 筆</b><p>${list.slice(1).filter(v=>v.event.op==='STORE').map(v=>v.event.id+' 寫回 '+v.counter).join(' → ')}</p></div>`).join('')+
      `<p>${lost?'兩人先讀到相同的舊值。即使兩筆訂單都成立，無鎖計數也少了一筆。':'這次兩人剛好錯開。無鎖也可能正確，換成交錯執行再試。'}</p>
      <small>${mutex?'無鎖欄示範 A、B 輪流執行的風險。互斥鎖欄沿用這次的先後順序。':'沿用已執行的讀取、加一、寫回順序，依設定補完。'}加入鎖時，先取鎖的人會完成整段更新，另一人須等候。</small>
      <div class="actions"><button id="demoOpen">重現少算</button><button class="primary" id="demoLock">看鎖的作用</button></div>`);
    $('#demoOpen').onclick=()=>demo(false);$('#demoLock').onclick=()=>demo(true);
  };

  const {art,ready}=loadArt({bg:'online.webp',people:'customers.webp'});
  const g=$('#room').getContext('2d');
  g.imageSmoothingEnabled=false;

  const compact=matchMedia('(max-width:650px)');
  let filling=false;
  function draw(p,intro){
    const s=state(),mobile=compact.matches;
    const {id:active,op,before}=s.event||{};
    const panel=mobile?420:210,w=art.bg.width/3;
    const submitting=intro||(!at&&p<1);
    const packet=$('#packet');
    packet.hidden=true;
    for(const id of ids){
      const left=id==='A',x=left?panel/2:840-panel/2;
      g.drawImage(art.bg,left?0:2*w,0,w,art.bg.height,left?0:840-panel,0,panel,224);
      const q=submitting?p:1;
      const cel=filling?0:submitting?pick([0,1,0,1,2,1,2,2,0],q):active===id&&op==='STORE'?pick([0,0,1,2,3,3],p):
        s[id].written!==null?3:active===id?pick([0,1,0],p):0;
      g.fillStyle='#46210966';g.beginPath();g.ellipse(x,204,43,6,0,0,7);g.fill();
      spriteAt(g,art.people,(left?0:4)+cel,4,2,x,205,126,126);
      if(!at){
        $('#sent'+id).textContent=filling||q<.42?'正在填寫訂單':q<.79?'訂單已送出':'已下單，等待處理';
        $('#worker'+id+' em').textContent=filling||q<.79?'待接單':'待執行';
      }
      if(!filling&&submitting&&q>.42&&q<.82){
        const r=(q-.42)/.4,xx=x+(left?1:-1)*(29+r*(panel/2-29)),yy=119-32*Math.sin(Math.PI*r);
        g.fillStyle=left?'#baf3ff':'#ffdaac';g.strokeStyle='#492a1b';g.lineWidth=2;
        g.fillRect(xx-13,yy-9,26,18);g.strokeRect(xx-13,yy-9,26,18);
        g.beginPath();g.moveTo(xx-13,yy-8);g.lineTo(xx,yy+1);g.lineTo(xx+13,yy-8);g.stroke();
      }
    }
    if(!active||p>=.95)return;
    const a=active==='A',r=clamp((p-.08)/.71);
    const u=op==='LOAD'||op==='LOCK'?1-r:op==='WAIT'?Math.min(r,.24):op==='ADD'?0:r;
    packet.hidden=false;packet.textContent=({LOCK:'鎖',UNLOCK:'鎖',ADD:'+1',WAIT:'…'})[op]??s[active].reg;
    packet.style.background=op==='LOCK'||op==='UNLOCK'?'#ffdc82':a?'var(--a)':'var(--b)';
    packet.style.left=(a?24+15*u:76-15*u)+'%';
    packet.style.top=(op==='WAIT'?56:op==='ADD'?48:53-15*Math.sin(r*Math.PI))+'%';
  }
  function demo(lock){
    dlg.close();pattern='alternate';choose(lock);ready.then(()=>labPlayer.toggle());
  }

  const durations={LOCK:1850,WAIT:2100,LOAD:2250,ADD:1750,STORE:2450,UNLOCK:1850};
  labPlayer=makePlayer({render,draw,advance,reset,back:()=>at=Math.max(0,at-1),ended,
    span:()=>(durations[state().event?.op]||2650)+(tour?.active&&ended()?3000:0),arrival:2650,ready});

  function sequence(lock,steps){
    const list=run(lock,0,'ABABAB');
    return steps.map(n=>{
      const s=list[n],e=s.event;
      const lane=id=>`<div class="cell ${e?.id===id?'lit':''}">暫存器 ${id}<strong>${s[id].reg??'—'}</strong>${s.waiting===id?'等待鎖':s.owner===id?'持有鎖':s[id].written!==null?'已寫回':e?.id===id?verb[e.op]:'待命'}</div>`;
      return [withCode(s,lane('A')+`<div class="cell ${e?.op==='STORE'?'lit':''}">共用值<strong>${s.counter}</strong>${lock?s.owner?'鎖在 '+s.owner:'鎖可用':'無鎖'}</div>`+lane('B')),e?`${e.id} ${e.op}　${reason(s)}`:'兩位顧客各下一單，訂單總數應該從 0 變成 2。'];
    });
  }
  teach({
    intro:['明明收到兩單，怎麼只多一筆？','兩位顧客同時按下送出。伺服器派出 A、B 兩個執行緒處理，卻只有一個共用的訂單計數器。'],
    summary:'拆開「加一」的三個動作，看懂為何需要互斥鎖',
    quick:'先重現少算一筆，再看 Mutex 如何保護更新',
    free:'設定起始值，自己決定 A、B 的執行順序',
    ready,chapters:['無鎖','Mutex'],begin:i=>{initial=0;pattern='alternate';choose(i===1);labPlayer.toggle()},
    book:{title:'原理說明',tabs:[
      ['基本概念','兩筆訂單共用一個總數','一筆訂單交給一個執行緒（Thread）。A、B 各有自己的暫存器，卻都要更新同一個共用變數 counter。','程式中的 temp 是各自的暫存器，就像兩張便條紙。共用值變了，紙上抄好的數字仍然不會變。',()=>sequence(false,[0,1,2])],
      ['加一的三步','為什麼加一還需要三步？','這裡把 counter 加一拆成 LOAD 讀取、ADD 加一、STORE 寫回。temp 代表各自的暫存器，counter 是共用值。','只有寫回才會改變共用值。當中若穿插 B 的動作，兩人就可能用到相同的舊值。',()=>run(false,0,'AAABBB').slice(0,4).map((s,i)=>[
        withCode(s,`<div class="cell ${i===1||i===2?'lit':''}">暫存器 A<strong>${s.A.reg??'—'}</strong></div>→<div class="cell ${i===3?'lit':''}">共用值<strong>${s.counter}</strong></div>`),i?s.event.op+'　'+reason(s):'先從 0 筆開始。'])],
      ['競爭條件','同樣的加一，結果卻看順序','A 若先完成寫回，B 就讀得到 1，最後寫回 2。若兩人先後讀到 0，接下來會發生什麼？','這種正確性取決於執行順序的情況，叫做競爭條件（Race Condition）。',()=>sequence(false,[0,1,2,3,4,5,6])],
      ['遺失更新','第二次寫回蓋掉了第一次','A、B 都用 0 算出 1。A 把 1 寫回，B 接著也把 1 寫回。兩筆訂單都送達，總數卻只加了一次。','這叫遺失更新（Lost Update）。即使兩次寫回的時間不同，只保護寫回仍可能少算。',()=>sequence(false,[2,4,5,6])],
      ['Mutex','從讀取到寫回，全程用同一把鎖','為了防止兩個執行緒同時修改共用變數，用互斥鎖（Mutex）保護整段更新。這段一次只容許一人執行的程式叫臨界區。','B 取不到鎖就停在同一行等待（WAIT）。A 寫回並解鎖後，B 才能取鎖讀到新的 1，最後寫回 2。',()=>sequence(true,[1,2,3,4,5,6,7,8,9,10,11])]
    ]}
  });

})();
