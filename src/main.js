import { stage } from './stage.js';

const $=s=>document.querySelector(s);
const scents=[
  {name:'Iris',notes:'Iris pallida · Violet · Sandalwood',color:'#dac1ff',prices:[59,85,135]},
  {name:'Rose',notes:'Damask rose · Lychee · Musk',color:'#ffb1b8',prices:[65,95,149]},
  {name:'Ambre',notes:'Amber · Saffron · Vanilla',color:'#ffc67e',prices:[69,99,159]}
];
const sizes=[30,50,100],choices=[1,1,1];
const bag=$('#bag'),cap=$('#cap'),basket=$('#basket');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let current=1,muted=true,audio,paused=reduced.matches;
let items={};
try{
  const data=JSON.parse(localStorage.getItem('vesper.cart.v1')||'{}');
  for(const [k,q] of Object.entries(data))if(/^[012]-[012]$/.test(k)&&Number.isSafeInteger(q)&&q>0&&q<=99)items[k]=q;
}catch{}
function animate(node,frames,ms=380){
  if(!reduced.matches&&node.animate)node.animate(frames,{duration:ms,easing:'cubic-bezier(.22,.74,.19,1)'});
}
function chime(base=440){
  if(muted||!audio)return;
  const now=audio.currentTime;
  [1,1.5,2.01].forEach((ratio,i)=>{
    const tone=audio.createOscillator(),gain=audio.createGain();
    tone.frequency.value=base*ratio;
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(.052/(1+i),now+.016);
    gain.gain.exponentialRampToValueAtTime(.0001,now+1.25);
    tone.connect(gain);gain.connect(audio.destination);
    tone.start(now);tone.stop(now+1.27);
  });
}
$('#sound').onclick=()=>{
  if(!audio){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return;
    audio=new Context();
  }
  audio.resume();muted=!muted;
  $('#sound').setAttribute('aria-pressed',String(!muted));
  $('#sound span').textContent=muted?'Sound off':'Sound on';
  chime(466);
};

const shops=Array.from(document.querySelectorAll('.shop'));
const productOf=shop=>Number(shop.closest('.stage').dataset.product??current);
function size(n,id=current){
  choices[id]=n;
  for(const shop of shops){
    if(productOf(shop)!==id)continue;
    shop.querySelectorAll('[data-size]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
    shop.querySelector('.add span:last-child').textContent='€'+scents[id].prices[n];
  }
}
document.querySelectorAll('[data-size]').forEach(button=>{
  button.onclick=()=>{
    const shop=button.closest('.shop'),i=Number(button.dataset.size);
    size(i,productOf(shop));chime(330+i*55);
    animate(shop.querySelector('.add span:last-child'),[{opacity:.25,transform:'translateY(4px)'},{opacity:1,transform:'none'}]);
  };
});
function changed(id){
  current=id;const scent=scents[id];
  document.documentElement.style.setProperty('--accent',scent.color);
  $('#discover').href='#'+scent.name.toLowerCase();
  $('#discover span').textContent='Explore '+scent.name;
  $('#scent').textContent=scent.name;$('#notes').textContent=scent.notes;
  for(const node of [$('#scent'),$('#notes'),$('#price')]){
    animate(node,[{transform:'translateY(8px)',opacity:.15},{transform:'none',opacity:1}],540);
  }
  size(choices[id]);chime([392,466,349][id]);
}
function lid(open){chime(open?784:523);}

let showroom;
try{
  showroom=stage({paused:()=>paused,changed,lid});
}catch(error){
  console.warn('3D is unavailable. Showing the still collection.',error);
  $('#scene').hidden=cap.hidden=$('#turn').hidden=$('#motion').hidden=true;
  const still=$('#still');still.hidden=false;
  for(const n of document.querySelectorAll('.poster'))n.hidden=false;
  for(const n of document.querySelectorAll('.cap'))n.hidden=true;
  document.querySelector('#light-open').hidden=true;
  function go(id){
    changed(id);still.replaceChildren();
    for(const i of [(id+2)%3,id,(id+1)%3]){
      const button=document.createElement('button');
      button.setAttribute('aria-label',scents[i].name);
      button.style.backgroundImage='url(assets/'+scents[i].name.toLowerCase()+'.webp)';
      button.onclick=()=>go(i);
      still.append(button);
    }
  }
  showroom={go,pause(){},whirl(){},toggle(){}};go(1);
}
function move(step){showroom.go((current+step+3)%3);}
$('#prev').onclick=()=>move(-1);$('#next').onclick=()=>move(1);
$('#turn').onclick=()=>showroom.whirl();
function motion(){
  const label=paused?'Play':'Pause';
  $('#motion').setAttribute('aria-label',label+' motion');$('#motion span').textContent=label;
  $('#motionIcon').setAttribute('d',paused?'M10 7.7l6 4.3-6 4.3z':'M10 8v8m4-8v8');
  $('#turn').setAttribute('aria-label',paused?'Rotate selected bottle 45 degrees':'Rotate selected bottle 360 degrees');
  document.body.classList.toggle('paused',paused);showroom.pause(paused);
}
$('#motion').onclick=()=>{paused=!paused;motion();};
reduced.addEventListener?.('change',()=>{paused=reduced.matches;motion();});
motion();
window.addEventListener('keydown',e=>{
  if(bag.open||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('#lighting'))return;
  const room=showroom.focus?.();
  if(room&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();location.hash=scents[(room+(e.key==='ArrowRight'?0:1))%3].name.toLowerCase();return;
  }
  if(e.key==='ArrowLeft')move(-1);
  if(e.key==='ArrowRight')move(1);
  if(e.key.toLowerCase()==='c'&&!e.repeat)showroom.toggle();
  if(e.key.toLowerCase()==='r'&&!e.repeat)showroom.whirl();
});

function save(){
  $('#count').textContent=Object.values(items).reduce((a,b)=>a+b,0);
  basket.setAttribute('aria-label','Open basket, '+$('#count').textContent+' items');
  try{localStorage.setItem('vesper.cart.v1',JSON.stringify(items));}catch{}
}
function renderBag(){
  let total=0;
  const lines=$('#lines');
  lines.replaceChildren();
  for(const [key,qty] of Object.entries(items)){
    const [product,choice]=key.split('-').map(Number);
    const scent=scents[product],cost=scent.prices[choice]*qty;
    total+=cost;
    const line=document.createElement('div');
    line.className='line';line.style.setProperty('--tone',scent.color);
    const name=scent.name+' '+sizes[choice]+' ml';
    line.innerHTML='<div><strong>'+scent.name+'</strong><small>'+sizes[choice]+' ml</small></div>'+
      '<div class="qty"><button data-op="minus" aria-label="Decrease '+name+'">−</button><span>'+qty+
      '</span><button data-op="plus" aria-label="Increase '+name+'">+</button></div><span>€'+cost+'</span>';
    line.dataset.key=key;
    line.querySelector('[data-op=plus]').disabled=qty>=99;
    lines.append(line);
  }
  if(!total)lines.textContent='Your basket is empty.';
  $('#subtotal').textContent='€'+total;
  save();
}
$('#lines').onclick=e=>{
  const button=e.target.closest('button');
  if(!button)return;
  const op=button.dataset.op,key=button.closest('.line').dataset.key;
  items[key]=Math.min(99,items[key]+(op==='plus'?1:-1));
  if(!items[key])delete items[key];
  renderBag();
  const next=bag.querySelector('[data-key="'+key+'"] [data-op="'+op+'"]');
  (next&&!next.disabled?next:$('#close')).focus({preventScroll:true});
};
let timeout;
for(const shop of shops)shop.querySelector('.add').onclick=()=>{
  const id=productOf(shop);
  const choice=choices[id],key=id+'-'+choice;
  const full=items[key]===99;
  if(!full)items[key]=(items[key]||0)+1;
  save();chime(659);
  animate($('#count'),[{transform:'scale(1)'},{transform:'scale(1.44)'},{transform:'scale(1)'}],460);
  const added=$('#added');
  added.textContent=full?'Limit of 99 per size':scents[id].name+' · '+sizes[choice]+' ml added';
  animate(added,[{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}]);
  clearTimeout(timeout);timeout=setTimeout(()=>added.textContent='',2100);
};
basket.onclick=()=>{renderBag();bag.showModal();animate($('.bag-wrap'),[{opacity:0,transform:'translateY(16px)'},{opacity:1,transform:'none'}]);};
$('#close').onclick=$('#continue').onclick=()=>bag.close();
bag.addEventListener('click',e=>{if(e.target===bag)bag.close();});
save();
