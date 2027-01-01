'use strict';
// The scheduler owns all decisions. Only the presentation clock is in milliseconds.
const teaStage=(()=>{
  const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d');
  canvas.className='theatre';
  canvas.setAttribute('aria-hidden','true');
  $('.shop').replaceWith(canvas);
  const files=['room','street','shake','offer','stations','bow','reach','glasses','cap','beret','matcha','berry','runner','duck','phones','kitten','park','parkPink','parkGreen'];
  const art={};
  let loaded=false, plan, marks, width=800, sample, labels=[], rows, viewHeight;
  const ready=Promise.all(files.map(name=>{
    const img=art[name]=new Image();
    img.src='art/'+name+'.webp';
    return img.decode();
  })).then(()=>{loaded=true;resize()});
  const round=Math.round, limit=x=>Math.max(0,Math.min(x,1));
  const workTime=1450, delivery=1530, release=510, exit=2630;
  // Each recipe is indexed by the amount of CPU work already completed.
  const recipes=[[0,2,4],[1,4],[0],[3],[2,4],[1],[0,4],[3]];
  const tasks=['取紅茶','取綠茶','舀珍珠','打果汁','搖杯'];

  // A counter slot belongs to one unfinished job until its next dispatch.
  // Keep immutable snapshots so scrubbing never depends on playback history.
  let shelves, shelfLabels=[];
  const exchange=880;
  function planCounter(r){
    let slots=Array(8).fill(null);
    shelves=r.frames.map((f,t)=>{
      const last=r.frames[t-1]?.active;
      const put=last!=null&&last!==f.active&&f.done!==last ? last:null;
      const take=f.active!=null&&last!==f.active&&f.used[f.active]>0?f.active:null;
      const putAt=put==null?-1:slots.indexOf(null);
      if(putAt>=0)slots[putAt]=put;
      const before=slots.slice(),takeAt=take==null?-1:slots.indexOf(take);
      if(takeAt>=0)slots[takeAt]=null;
      return {put,take,putAt,takeAt,before,rest:slots.slice()};
    });
    shelfLabels.forEach(el=>el.remove());
    shelfLabels=r.jobs.map(j=>{
      const el=document.createElement('span');
      el.className='cupID';el.dataset.cup=j.id;el.hidden=true;
      el.style.background=color(j.id);
      $('.scene').append(el);
      return el;
    });
  }
  const lead=t=>(plan.frames[t].done!=null?release:0)+(shelves[t].take!=null?exchange:0);
  const shelfX=slot=>stationX(4)-14+round(slot*Math.min(22,(width*.20+7)/7));
  const drinkArt=id=>['park','parkGreen','park','parkPink'][id%4];
  function setAside(change,ms,pickup){
    const slot=pickup?change.takeAt:change.putAt;
    const pos=shelfX(slot),center=stationX(4);
    const u=limit((pickup?exchange-ms:ms)/exchange);
    // Carry to the slot, lower the cup, release, then step back. Reverse to resume.
    const k=u<.30?0:u<.38?1:u<.45?2:u<.52?3:u<.59?4:u<.66?5:u<.74?6:7;
    const x=round(center+(pos-center)*Math.min(1,u/.30,(1-u)/.26));
    appliances();
    ctx.save();
    ctx.beginPath();
    ctx.rect(x-42,35,84,101);
    if(k>=2&&k<=6)ctx.rect(x-22,134,44,14);
    ctx.clip();
    draw(drinkArt(pickup?change.take:change.put),k,x,134+[0,1,3,6,8,8,5,0][k]);
    ctx.restore();
    return k>=6;
  }
  function renderShop(f,dt){
    const current=shelves[f.t],next=shelves[f.t+1];
    const tail=duration(f.t)-dt;
    let action,visible=current.rest;
    if(current.take!=null&&dt>=lead(f.t)-exchange&&dt<lead(f.t)){
      if(setAside(current,dt-lead(f.t)+exchange,true))visible=current.before;
      action='取回 '+nameOf(current.take);
    }else if(next?.put!=null&&tail<=exchange){
      if(setAside(next,exchange-tail,false))visible=next.before;
      action='暫放 '+nameOf(next.put);
    }else{
      if(dt<lead(f.t))visible=current.before;
      action=prep(f,dt);
    }
    if(visible.some(id=>id!=null)||action.startsWith('暫放')||action.startsWith('取回')){
      const x=shelfX(0)-12, w=shelfX(Math.min(7,plan.jobs.length-1))-x+12;
      ctx.fillStyle='#47211a';ctx.fillRect(x,144,w,5);
      ctx.fillStyle='#fbc678';ctx.fillRect(x+1,144,w-2,2);
      ctx.fillStyle='#af5325';ctx.fillRect(x+2,146,w-4,2);
    }
    shelfLabels.forEach((el,id)=>{
      const slot=visible.indexOf(id);
      el.hidden=slot<0;
      if(slot<0)return;
      const x=shelfX(slot);
      // Same open cup as the release pose, cropped from between the hands.
      ctx.drawImage(art[drinkArt(id)],224+96,224+188,32,34,x-8,128,16,17);
      const used=id===f.active?f.used[id]+1:f.used[id];
      el.style.left=x*100/width+'%';
      el.style.bottom=round(viewHeight*67/216)+'px';
      el.title=drinks[id]+'，已做 '+used+' / '+plan.jobs[id].burst;
      el.dataset.used=used;
      if(!el.textContent)el.textContent=nameOf(id);
    });
    return action;
  }
  function setup(r){
    plan=r;planCounter(r);
    const ordered=r.jobs.slice().sort((a,b)=>a.arrival-b.arrival||a.id-b.id);
    rows=r.frames.map(f=>ordered.filter(j=>j.arrival<=f.t&&j.end>f.t));

    marks=[0];
    for(let n=0;n<r.total;n++){
      const f=r.frames[n],end=r.frames[n+1].done!=null;
      marks.push(marks[n]+lead(n)+(shelves[n+1].put!=null?exchange:0)+(end?delivery:0)+
        (f.active==null?950:workTime)+(n===0&&f.arrivals.length?780:0));
    }
    labels.forEach(el=>el.remove());
    labels=r.jobs.map(j=>{
      const el=document.createElement('span');
      el.className='actorID';el.style.background=color(j.id);
      el.textContent=nameOf(j.id);el.hidden=true;
      $('.scene').append(el);
      return el;
    });
    sample=null;
  }
  const duration=t=>t===plan.total?exit:marks[t+1]-marks[t];
  function resize(){
    const rect=canvas.getBoundingClientRect();
    if(!rect.height)return;
    width=Math.max(864,Math.min(1020,round(rect.width*216/rect.height)));
    viewHeight=rect.height;

    canvas.width=width;canvas.height=216;
    if(sample)paint(...sample);
  }
  new ResizeObserver(resize).observe(canvas);
  // Every atlas cell is a complete pose with a fixed waist or shoe anchor.
  function draw(file,i,x,y){
    const side=112;
    ctx.drawImage(art[file],i%4*224,(i>>2)*224,224,224,
      round(x-side/2),round(y-108),side,side);
  }
  function stationX(k){
    return round(width*.709)+[-125,-78,59,111,0][k];
  }
  const stationStaff=k=>stationX(k)+[38,38,-29,-31,0][k];
  function appliances(skip){
    for(let j=0;j<4;j++)if(j!==skip)draw('stations',4*j,stationX(j),135);
  }
  function counter(center,phase,id){
    const extra=[0,5,7,7,6,6,7,7][id];
    const lean=[0,0,0,0,0,0,1,4,6+extra/2,8+extra,7+extra,0][phase];
    ctx.save();
    ctx.beginPath();
    ctx.rect(center-58,30,116,104);
    if(phase>=7&&phase<=10)ctx.rect(center-54,133,40,19);
    ctx.clip();
    draw(id%4===1?'matcha':id%4===3?'berry':'offer',phase,center,135+lean);
    ctx.restore();
  }
  function prep(f,dt){
    const center=round(stationX(4)),id=f.active,ending=plan.frames[f.t+1]?.done===id&&id!=null;
    const tail=duration(f.t)-dt;
    if(f.done!=null&&dt<release){
      appliances();
      counter(center,dt<125&&f.done===0?9:dt<335?10:11,f.done);
      return nameOf(f.done)+' 取餐';
    }
    if(id==null){appliances();draw('shake',0,center,135);return ''}
    const job=plan.jobs[id],begin=lead(f.t);
    const progress=limit((dt-begin)/(duration(f.t)-begin-(ending?delivery:0)-(shelves[f.t+1].put!=null?exchange:0)));
    if(ending&&tail<=delivery){
      appliances();
      const times=[1400,1140,1020,910,780,645,510,350,190,0];
      const k=times.findIndex(ms=>tail>=ms);
      counter(center,k,id);
      return k<4?'倒入杯中':k<6?'封杯':'遞杯';
    }
    const recipe=recipes[id],units=f.used[id]+progress;
    const slice=units*recipe.length/job.burst;
    const step=Math.min(recipe.length-1,Math.floor(slice)),k=recipe[step];
    const u=slice-step;
    const last=step===recipe.length-1;
    const work=stationStaff(k);
    const previous=step===0||f.dispatch&&progress<.3?center:stationStaff(recipe[step-1]);
    const travel=Math.min(.23,255*recipe.length/(job.burst*workTime));
    const resume=f.dispatch&&f.used[id]>0;
    const entering=resume&&progress<.17?progress/.17:u/travel;
    const leaving=shelves[f.t+1].put!=null?(1-progress)/.16:last?(1-u)/travel:2;
    if((entering<1&&work!==previous)||(leaving<1&&work!==center)){
      const x=entering<1?previous+(work-previous)*entering:center+(work-center)*leaving;
      draw('offer',11,round(x),135+round(2*Math.sin(x/9)));
      appliances();
    }else if(k===4){
      appliances();
      const poses=[5,6,7,8,9,10,11,6];
      const pose=u<.08?2:u<.15?4:u>.94?2:poses[Math.floor((units*workTime)/86)%poses.length];
      draw('shake',pose,center,135);
    }else{
      const cycle=Math.max(1,Math.round(job.burst/recipe.length/1.9));
      const local=limit((u-travel)/(1-travel-(last?travel:0)))*cycle;
      const part=local>=cycle?1:local%1;
      const pose=part<.27?1:part<.72?2:3;
      const pivot=stationX(k)+(k<2?17:-9);
      appliances(k);
      draw('stations',4*k+pose,pivot,135);
    }
    return tasks[k];
  }
  // The door lies midway between slots 4 and 5. All eight places have a
  // permanent pitch. A newly arriving customer cannot push the line backwards.
  const pitch=()=>round(width*.065);
  const threshold=()=>round(width*.288);
  const slot=rank=>round(threshold()+(3.5-rank)*pitch());
  function position(j,t,dt,age){
    const rank=rows[t].indexOf(j);
    const previous=t>j.arrival?rows[t-1].indexOf(j):rank;
    // Allow the recipient to turn away before advancing the line. Propagate
    // the change down the queue one customer at a time, also when seeking.
    const advance=limit((dt-670-50*rank)/440);
    const stop=slot(previous)+(slot(rank)-slot(previous))*advance;
    const entry=30-plan.frames[j.arrival].arrivals.indexOf(j.id)*pitch();
    const incoming=entry+age*.178;
    const moving=incoming<stop||(previous>rank&&advance>0&&advance<1);
    return {x:Math.min(incoming,stop),moving,rank};
  }
  function actor(j,t,dt,now){
    const id=j.id,age=now-marks[j.arrival],after=now-marks[j.end];
    if(age<0||after>=exit)return null;
    const desk=stationX(4)-[69,70,73,72,71,69,72,72][id];
    let x,pose=4,walking=false,carry=false,y=202,approaching=false;
    if(after>=0){
      x=desk;
      pose=after<210?8:after<335?9:after<455?10:11;
      if(after>=590){
        walking=true;carry=true;
        x=desk+(width+55-desk)*(after-590)/(exit-590);
      }
    }else{
      const wait=position(j,t,dt,age);
      x=wait.x;walking=wait.moving;
      // In SJF/RR a customer can leave the middle of the line. Use the
      // foreground aisle for their walk, never resizing any part of a cel.
      const approachTime= Math.min(2820,1950+wait.rank*125);
      if(after>-approachTime){
        approaching=true;
        const approach=limit((approachTime+after)/(approachTime-680));
        x+=(desk-x)*approach;
        walking=approach<1;
        pose=after< -515?4:after< -382?5:after< -205?6:7;
        y+=round(Math.sin(approach*Math.PI)*10);
      }
    }
    if(!walking&&id>0&&after>-210&&after<280)y-=Math.min(4,round((280-after)/35));
    if(walking){
      const stride=Math.floor(x/12);
      pose=(carry?12:0)+[0,1,2,3][(stride%4+4)%4];
      if(id===0)pose=(carry?12:0)+[0,1,2,3,4,5,6,2][(stride%8+8)%8];
    }
    return {id,x:round(x),y,pose,walking,after,foreground:approaching||after>=0};
  }
  function patron(a,f){
    const {id,x,y,pose,walking,after}=a;
    let file=['bow','glasses','cap','beret','runner','duck','phones','kitten'][id],frame=pose;
    if(id===0&&!walking){
      if(pose===4)frame=7;
      else{file='reach';frame=pose>=7?pose-4:pose-5}
    }
    const tag=labels[id];
    tag.hidden=x<30||x>width-18;
    tag.dataset.zone=x<threshold()?'outside':'inside';
    tag.style.bottom=round((216-y+104)*viewHeight/216+3)+'px';
    tag.style.left=(100*x/width)+'%';
    tag.classList.toggle('selected',f.active===id);
    const label=nameOf(id)+(after>=0?' ✓':'');
    if(tag.textContent!==label)tag.textContent=label;
    ctx.fillStyle='#47221465';ctx.fillRect(x-20,y-2,40,5);
    draw(file,frame,x,y);
  }
  function paint(t,dt){
    sample=[t,dt];
    if(!loaded)return;
    const f=plan.frames[t],now=marks[t]+dt;
    ctx.imageSmoothingEnabled=true;
    const door=threshold()-11;
    ctx.drawImage(art.street,0,0,door+1,216);
    ctx.drawImage(art.room,door,-2,width-door,264);
    ctx.imageSmoothingEnabled=false;
    const action=renderShop(f,dt);
    if($('#action').textContent!==action)$('#action').textContent=action;
    const crowd=[];
    for(const j of plan.jobs){
      const a=actor(j,t,dt,now);
      if(a)crowd.push(a);
      else labels[j.id].hidden=true;
    }
    crowd.sort((a,b)=>b.x-a.x||b.id-a.id);
    crowd.sort((a,b)=>a.foreground-b.foreground);
    for(const a of crowd)patron(a,f);

  }
  function fraction(t,ms){
    const hold=lead(t);
    return limit((ms-hold)/(duration(t)-hold));
  }
  return {ready,setup,duration,paint,fraction};
})();
