'use strict';
const FridgeLab=(()=>{
  const ingredients=['冰塊','鮮奶','草莓','珍珠','抹茶','柳橙','葡萄','蜂蜜','芒果','檸檬','紅茶','方糖'];
  const presets=[
    ['下午茶訂單',3,[1,2,3,1,4,1,2,5]],
    ['經典序列',3,[7,0,1,2,0,3,0,4,2,3,0,3,2]],
    ['增加格數的陷阱',3,[1,2,3,4,1,2,5,1,2,3,4,5]],
    ['冰箱只放一種',1,[2,2,3,3,2]]
  ];
  function parse(text){
    const words=text.trim().split(/[\s,，、]+/);
    if(!text.trim()||words.some(w=>!/^\d{1,3}$/.test(w)))throw new Error('請填入 0 到 999 的整數頁碼，以空格或逗號分隔。');
    if(words.length>80)throw new Error('一次最多可存取 80 次，請縮短序列。');
    return words.map(Number);
  }
  function run(seq,count,policy){
    if(!Array.isArray(seq)||!seq.length||seq.length>80||seq.some(p=>!Number.isInteger(p)||p<0||p>999)||
      !Number.isInteger(count)||count<1||count>8||!['FIFO','LRU'].includes(policy))throw new RangeError('Invalid reference string, frame count or policy');
    // Physical slot indices never move. Only replacement priority changes.
    const slots=Array(count).fill(null),order=[];
    let hits=0,faults=0;
    const snapshot=(n,extra)=>({n,slots:slots.slice(),order:order.slice(),hits,faults,...extra});
    const log=[snapshot(0,{})];
    seq.forEach((page,i)=>{
      let frame=slots.indexOf(page),victim=null;
      const hit=frame>=0;
      if(hit){
        hits++;
        if(policy==='LRU'){
          order.splice(order.indexOf(frame),1);
          order.push(frame);
        }
      }else{
        faults++;
        frame=slots.indexOf(null);
        if(frame<0){
          frame=order.shift();
          victim=slots[frame];
        }
        slots[frame]=page;
        order.push(frame);
      }
      log.push(snapshot(i+1,{page,frame,victim,hit}));
    });
    return log;
  }
  return {run,parse,presets,ingredients};
})();
if(typeof module!=='undefined')module.exports=FridgeLab;
