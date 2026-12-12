import { lightRig } from './materials.js';
const $=selector=>document.querySelector(selector);
const names=['collection','iris','rose','ambre'];
const captions=['Trio','Iris','Rose','Ambre'];
const fields={
  'Studio lights':[
    ['key','Key light'],['angle','Key angle',0,-180,180],['elevation','Light height',0,-100,100],
    ['keyTemp','Key warmth',0,-100,100],['fill','Fill light'],['rim','Rim light'],['glassLight','Glass brightness'],['shine','Reflections']
  ],
  'Liquid & details':[
    ['liquid','Liquid light'],['density','Liquid depth',100,20,180],['transmission','Transmission',88,0,240],
    ['stemLight','Spray stem',112,0,175],['capLight','Cap brightness'],['metallic','Metal lustre'],['letterGlow','Raised lettering']
  ],
  'Architecture & glow':[
    ['exposure','Backdrop exposure',100,15,175],['warmth','Warmth',0,-100,100],
    ['glowHue','Glow hue shift',0,-180,180],['neon','Neon bloom',100,0,220],['sign','Sign glow',95,0,210],
    ['beam','Stage beam',75,0,240],['beamX','Beam horizontal',50,0,100],['beamY','Beam vertical',45,0,100],
    ['shadow','Contact shadow'],['floorLight','Floor bounce'],['reflection','Floor reflection']
  ],
  'Atmosphere':[
    ['smoke','Smoke density',84,0,190],['smokeLight','Smoke light'],
    ['speed','Drift speed',82,0,210],['response','Touch glow',100,0,200],['petals','Petals & dust',86,0,150],['petalLight','Petal light']
  ]
};
const all=Object.values(fields).flat();
const initial=Object.fromEntries(all.map(([id,,v=100])=>[id,v]));
const defaults=[
  {
    "key": 125,
    "angle": 17,
    "elevation": 83,
    "keyTemp": 12,
    "fill": 129,
    "rim": 118,
    "glassLight": 100,
    "shine": 101,
    "liquid": 103,
    "density": 145,
    "transmission": 0,
    "stemLight": 108,
    "capLight": 97,
    "metallic": 128,
    "letterGlow": 110,
    "exposure": 114,
    "warmth": 0,
    "glowHue": 9,
    "neon": 150,
    "sign": 122,
    "beam": 59,
    "beamX": 50,
    "beamY": 49,
    "shadow": 157,
    "floorLight": 71,
    "reflection": 146,
    "smoke": 130,
    "smokeLight": 64,
    "speed": 122,
    "response": 100,
    "petals": 150,
    "petalLight": 125
  },
  {
    "key": 141,
    "angle": 67,
    "elevation": 8,
    "keyTemp": -12,
    "fill": 110,
    "rim": 132,
    "glassLight": 103,
    "shine": 100,
    "liquid": 104,
    "density": 149,
    "transmission": 138,
    "stemLight": 157,
    "capLight": 87,
    "metallic": 128,
    "letterGlow": 138,
    "exposure": 108,
    "warmth": -6,
    "glowHue": -6,
    "neon": 194,
    "sign": 130,
    "beam": 130,
    "beamX": 46,
    "beamY": 45,
    "shadow": 120,
    "floorLight": 170,
    "reflection": 200,
    "smoke": 120,
    "smokeLight": 115,
    "speed": 157,
    "response": 109,
    "petals": 104,
    "petalLight": 142
  },
  {
    "key": 106,
    "angle": -100,
    "elevation": 24,
    "keyTemp": 53,
    "fill": 106,
    "rim": 181,
    "glassLight": 71,
    "shine": 152,
    "liquid": 100,
    "density": 144,
    "transmission": 83,
    "stemLight": 57,
    "capLight": 73,
    "metallic": 146,
    "letterGlow": 101,
    "exposure": 103,
    "warmth": 28,
    "glowHue": -27,
    "neon": 220,
    "sign": 166,
    "beam": 129,
    "beamX": 54,
    "beamY": 19,
    "shadow": 92,
    "floorLight": 136,
    "reflection": 200,
    "smoke": 61,
    "smokeLight": 160,
    "speed": 166,
    "response": 104,
    "petals": 150,
    "petalLight": 126
  },
  {
    "key": 184,
    "angle": 128,
    "elevation": -35,
    "keyTemp": 19,
    "fill": 49,
    "rim": 133,
    "glassLight": 100,
    "shine": 101,
    "liquid": 87,
    "density": 126,
    "transmission": 183,
    "stemLight": 112,
    "capLight": 137,
    "metallic": 122,
    "letterGlow": 104,
    "exposure": 101,
    "warmth": 5,
    "glowHue": 1,
    "neon": 209,
    "sign": 95,
    "beam": 44,
    "beamX": 55,
    "beamY": 52,
    "shadow": 96,
    "floorLight": 130,
    "reflection": 200,
    "smoke": 116,
    "smokeLight": 110,
    "speed": 123,
    "response": 103,
    "petals": 150,
    "petalLight": 159
  }
];
const palette=[[1,.52,.52],[.71,.56,1.],[1,.34,.45],[1,.65,.27]];
// Rotate both the CSS lights and the highlights reflected by the glass.
// This colour matrix uses the same luminance weights as CSS hue-rotate.
const inks=[[255,170,155],[197,165,255],[255,83,119],[255,168,50]];
const hues=[];
function shift(rgb,degrees,max){
  const [r,g,b]=rgb,rad=degrees*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
  const y=.213*r+.715*g+.072*b;
  return [y+c*(r-y)+s*(b-y),y+c*(g-y)+s*(.143*r+.14*g-.283*b),
    y+c*(b-y)+s*(y-r)].map(t=>Math.max(0,Math.min(t,max)));
}
const clean=(input,index)=>{
  const values={...defaults[index]};
  for(const [k,,,min=0,max=200] of all){
    if(Number.isFinite(input?.[k]))values[k]=Math.max(min,Math.min(max,input[k]));
  }
  return values;
};
function load(i){
  try{return clean(JSON.parse(localStorage.getItem('vesper.lights.v4.'+names[i])),i);}
  catch{return {...defaults[i]};}
}
const profiles=names.map((_,i)=>load(i));
let index=0,render=()=>{};
const zones=names.map(n=>document.getElementById(n));
const panel=$('#lighting'),button=$('#light-open'),status=$('#feedback'),box=$('#json');
const tabs=panel.querySelector('.tabs'),sliders=panel.querySelector('.sliders');
const dirty=new Set();
function applySurface(i){
  const root=zones[i],p=profiles[i];
  hues[i]=shift(palette[i],p.glowHue,1);
  root.style.setProperty('--ink',shift(inks[i],p.glowHue,255).map(Math.round).join(' '));
  root.style.setProperty('--hue',p.glowHue+'deg');
  root.style.setProperty('--beam-x',p.beamX+'%');
  root.style.setProperty('--beam-y',p.beamY+'%');
  for(const key of ['exposure','neon','beam','response','sign'])root.style.setProperty('--'+key,String(p[key]/100));
  root.style.setProperty('--warm',Math.max(0,p.warmth)*.003);
  root.style.setProperty('--cool',Math.max(0,-p.warmth)*.003);
}
export function illuminate(i,agitation){
  const p=profiles[i];
  for(const [k,u] of Object.entries(lightRig)){
    if(typeof p[k]==='number')u.value=p[k]/100;
  }
  lightRig.angle.value=p.angle*Math.PI/180;
  lightRig.elevation.value=p.elevation*.009;
  lightRig.room.value.fromArray(hues[i]);
  lightRig.motion.value=agitation;
  return p;
}

let group='Studio lights';
function populate(){
  tabs.querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
  panel.style.setProperty('--accent',['#fff0d4','#dac1ff','#ffb1b8','#ffc67e'][index]);
  const savedScroll=sliders.scrollTop;
  sliders.replaceChildren();box.hidden=true;
  status.textContent=dirty.has(index)?'Unsaved':'';
  for(const [title,entries] of Object.entries(fields)){
    const section=document.createElement('details');
    section.open=group===title;
    const label=document.createElement('summary');label.textContent=title;
    section.append(label);sliders.append(section);
    section.addEventListener('toggle',()=>{
      if(section.open&&section.isConnected){
        group=title;
        for(const other of sliders.querySelectorAll('details'))if(section!==other)other.open=false;
        if(!panel.hidden)sliders.scrollTop=section.offsetTop-sliders.offsetTop;
      }
    });
    for(const [id,title,,low=0,high=200] of entries){
      const row=document.createElement('label'),range=document.createElement('input'),out=document.createElement('output');
      row.textContent=title;range.type='range';range.min=low;range.max=high;range.step=1;
      range.name=id;range.setAttribute('aria-label',title);
      out.value=range.value=profiles[index][id];
      row.append(out,range);section.append(row);
      range.oninput=()=>{
        profiles[index][id]=range.valueAsNumber;
        out.value=range.value;dirty.add(index);status.textContent='Unsaved';
        box.hidden=true;applySurface(index);render();
      };
    }
  }
  sliders.scrollTop=savedScroll;
}
function fit(left,top){
  const rect=panel.getBoundingClientRect();
  panel.style.left=Math.max(6,Math.min(innerWidth-rect.width-6,left))+'px';
  panel.style.top=Math.max(6,Math.min(innerHeight-rect.height-6,top))+'px';
  panel.style.right=panel.style.bottom='auto';
}
function keepOnScreen(){
  if(!panel.hidden){const r=panel.getBoundingClientRect();fit(r.x,r.y);}
}
function open(flag){
  panel.hidden=!flag;button.setAttribute('aria-expanded',String(flag));box.hidden=true;
  if(flag){populate();keepOnScreen();}else button.focus({preventScroll:true});
}
let dragging;
const grip=$('.grip');
grip.onpointerdown=e=>{
  if(e.target.closest('button'))return;
  const r=panel.getBoundingClientRect();dragging=[e.clientX-r.left,e.clientY-r.top];
  grip.setPointerCapture(e.pointerId);
};
grip.onpointermove=e=>{if(dragging)fit(e.clientX-dragging[0],e.clientY-dragging[1]);};
grip.onlostpointercapture=()=>{dragging=null;};
window.addEventListener('resize',keepOnScreen);
function save(){
  try{
    localStorage.setItem('vesper.lights.v4.'+names[index],JSON.stringify(profiles[index]));
    dirty.delete(index);status.textContent='Saved here';
  }catch{status.textContent='Use Export all';}
}
function snapshot(every){
  return JSON.stringify({vesper:2,scenes:Object.fromEntries(names.flatMap((n,i)=>every||i===index?[[n,profiles[i]]]:[]))},null,2);
}
$('#save-light').onclick=save;
$('#reset-light').onclick=()=>{profiles[index]={...defaults[index]};dirty.add(index);applySurface(index);populate();render();};
$('#undo-light').onclick=()=>{profiles[index]=load(index);dirty.delete(index);applySurface(index);populate();render();};
$('#copy-light').onclick=async()=>{
  const data=snapshot(false);
  try{
    await navigator.clipboard.writeText(data);status.textContent='Copied';box.hidden=true;
  }catch{
    box.hidden=false;box.value=data;box.focus();box.select();
    let ok=false;try{ok=document.execCommand('copy');}catch{}
    status.textContent=ok?'Copied':'Select & copy';box.hidden=ok;keepOnScreen();
  }
};
$('#export-light').onclick=()=>{
  const url=URL.createObjectURL(new Blob([snapshot(true)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='Vesper-Lighting.json';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),20000);
  status.textContent='All 4 scenes';
};
button.onclick=()=>open(panel.hidden);
$('#light-close').onclick=()=>open(false);
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden&&!$('#bag').open)open(false);});
let pinned=-1;
zones.forEach((root,i)=>{
  applySurface(i);
  const el=document.createElement('button');el.textContent=captions[i];
  el.onclick=()=>{
    pinned=i;setLightingScene(i);
    root.scrollIntoView({behavior:'instant',block:'start'});requestAnimationFrame(()=>{pinned=-1;render();});
  };
  tabs.append(el);
});
export function bindLights(refresh){render=refresh;}
export function setLightingScene(i){
  if(pinned!==-1&&pinned!==i||i===index||i<0)return;
  index=i;if(!panel.hidden)populate();
}
