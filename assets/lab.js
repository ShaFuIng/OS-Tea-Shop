'use strict';
// The application owns the logical snapshots. This clock only chooses a cel
// within the current snapshot and optionally advances to the next one.
let labPlayer;
function pause(){labPlayer?.pause()}
function makePlayer({render,draw,advance,back,reset,ended,span,ready,arrival=0}){
  const play=$('#play'),speed=$('#speed');
  let running=false,frame=0,start=0,elapsed=0,length=0,intro=false,loaded=false;
  const progress=()=>length?Math.min(1,elapsed/length):1;
  function paint(){
    if(loaded)draw(reduce.matches?1:progress(),intro,length);
  }
  function controls(){
    play.innerHTML=icon(running?'pause':'play')+(running?'暫停':ended()&&progress()===1?'重播':'播放');
    $('#next').disabled=ended();
  }
  function stop(){
    cancelAnimationFrame(frame);frame=0;running=false;controls();
  }
  function stepClock(now){
    elapsed+=Math.max(0,Math.min(now-start,120))*Number(speed.value);
    start=now;paint();
    if(progress()===1){
      if(running&&ended()&&tour?.active){stop();tour.complete();return}
      if(!running||ended()){stop();return}
      advance();show(true);return;
    }
    frame=requestAnimationFrame(stepClock);
  }
  function resume(){
    cancelAnimationFrame(frame);
    start=performance.now();frame=requestAnimationFrame(stepClock);
  }
  function show(animate=false,entrance=false){
    cancelAnimationFrame(frame);frame=0;intro=entrance;
    length=entrance?arrival||1800:span();elapsed=animate?0:length;
    render();controls();paint();
    if(animate&&loaded)resume();
  }
  function manual(fn,animate=true){
    stop();fn();show(animate);
  }
  function toggle(){
    if(!loaded)return;
    if(running){stop();return}
    running=true;
    if(progress()<1){controls();resume();return}
    if(ended()){reset();if(arrival){show(true,true);return}}
    if(arrival&&$('#prev').disabled&&!intro){show(true,true);return}
    advance();show(true);
  }
  $('#next').onclick=()=>{if(!ended())manual(advance)};
  $('#prev').onclick=()=>manual(back,false);
  $('#reset').onclick=()=>manual(reset,false);
  play.onclick=toggle;
  document.addEventListener('keydown',e=>{
    if(dlg.open||e.altKey||e.ctrlKey||e.metaKey||e.target.matches('input,select,textarea'))return;
    if(e.code==='Space'&&e.target.matches('button:focus-visible:not(#play),a:focus-visible'))return;
    const button={ArrowLeft:'#prev',ArrowRight:'#next',KeyR:'#reset',Space:'#play'}[e.code];
    if(button){e.preventDefault();$(button).click()}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
  play.disabled=true;
  show(false);
  new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    // Keep all cels in the same proportions even when the stage is short.
    if(width&&height)celRatio=Math.max(.68,Math.min(1.2,840*height/(224*width)));
    paint();
  }).observe($('#room'));
  ready.then(()=>{
    loaded=true;play.disabled=false;
    if(!ended()&&$('#prev').disabled&&!dlg.open)show(!reduce.matches,true);
    else show(false);
  }).catch(error=>{
    console.error(error);
    $('#reason').textContent='無法載入動畫，請確認已解壓縮完整專案。仍可逐步操作。';
  });
  return {pause:stop,manual,toggle,show,paint};
}
function loadArt(files){
  const art={};
  const ready=Promise.all(Object.entries(files).map(([key,src])=>{
    const img=art[key]=new Image();img.src=src;return img.decode();
  }));
  return {art,ready};
}
let celRatio=1;
function spriteAt(g,img,n,cols,rows,x,y,w,h,flip=false){
  const sw=img.width/cols,sh=img.height/rows;
  w=Math.round(w*celRatio);
  g.save();g.translate(Math.round(x),Math.round(y));
  if(flip)g.scale(-1,1);
  g.drawImage(img,(n%cols)*sw,Math.floor(n/cols)*sh,sw,sh,-Math.round(w/2),-h,w,h);
  g.restore();
}
const clamp=x=>Math.min(1,Math.max(0,x));
const pick=(poses,x)=>poses[Math.min(poses.length-1,Math.floor(clamp(x)*poses.length))];
function setupButtons(){
  for(const [name,img] of Object.entries({reset:'reset',prev:'prev',next:'next',compare:'chart',explain:'book'}))
    $('#'+name).insertAdjacentHTML('afterbegin',icon(img));
}
function centerItem(view,node){
  if(!node)return;
  const a=view.getBoundingClientRect(),b=node.getBoundingClientRect();
  if(b.left<a.left+10||b.right>a.right-10)view.scrollLeft+=b.left-a.left-(a.width-b.width)/2;
}
