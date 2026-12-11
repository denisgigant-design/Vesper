import { PerspectiveCamera, Scene, WebGLRenderer, Raycaster, Vector2, Vector3 } from 'three';
import { buildFlacon } from './flacons.js';
import { atmosphere, grounding, petalDrift } from './air.js';
import { clock } from './materials.js';

const TAU=Math.PI*2;
const wrap=n=>(n%3+3)%3;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const ease=t=>t*t*(3-2*t);
const accents=[[.7,.58,1],[1,.44,.47],[1,.68,.27]];
const projected=new Vector3();

export function stage(ui){
  const canvas=document.querySelector('#scene'),capButton=document.querySelector('#cap');
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.autoClear=false;
  const scene=new Scene(),camera=new PerspectiveCamera(35,1,.1,65);
  const smoke=atmosphere(),petals=petalDrift(scene);
  const bottles=[0,1,2].map(buildFlacon);
  const hits=[];
  for(const bottle of bottles){
    scene.add(bottle.group);
    const contact=grounding(bottle.id);
    bottle.group.add(contact);bottle.contact=contact;
    for(const child of [bottle.body,...bottle.cap.children,...bottle.group.children.filter(m=>m.isMesh&&m!==bottle.mirror&&m!==contact&&m!==bottle.body)]){
      child.userData.owner=bottle;child.userData.lid=child.parent===bottle.cap;
      hits.push(child);
    }
  }

  let selected=1,index=1,destination=1,origin=1,travel=1;
  let w,h,unit,ground,portrait,spread,recede,sideScale,ratio,small;
  let prior=0,raf=0,drag=null,spinTarget=null,burst=0,active=true;
  let paused=ui.paused(),intro=paused?1:0;
  let slowFrames=0;
  let cameraX=0,cameraY=0;
  let pointerX=0,pointerY=0;
  const caster=new Raycaster(),pointer=new Vector2();

  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    portrait=w<=h; small=!portrait&&h<=670;
    ground=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ground'))*.01;
    const narrow=clamp((1.08-w/h)*2.65,0,1);
    unit=Math.min(h*(portrait?.139:small?.139:.153),w*(.125+narrow*.079));
    spread=2.46-.49*narrow;
    recede=1.48+.38*narrow;
    sideScale=.965-.279*narrow;
    ratio=Math.max(1,Math.min(devicePixelRatio||1,2.45,Math.sqrt(3300000/(w*h))));
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.fov=Math.atan(h/(24*unit))*360/Math.PI;
    camera.updateProjectionMatrix();
    smoke.resize(w,h,portrait);invalidate();
  }

  function go(id){
    if(id===selected)return;
    let direction=wrap(id-selected)===1?1:-1;
    selected=id;origin=index;destination+=direction;
    if(Math.abs(destination-origin)>1.52)destination+=3*Math.round((origin-destination)/3);
    travel=0;burst=1;
    spinTarget=null;
    for(const b of bottles){
      b.opened=false;b.angle=paused?0:Math.atan2(Math.sin(b.angle),Math.cos(b.angle));b.spin=0;
    }
    ui.changed(id);ui.lid(false);invalidate();
  }
  function toggle(){
    const b=bottles[selected];b.opened=!b.opened;
    if(b.opened){b.angle=Math.atan2(Math.sin(b.angle),Math.cos(b.angle));spinTarget=null;}
    ui.lid(b.opened);burst=1;invalidate();
  }
  function whirl(){
    const b=bottles[selected];
    b.spin=0;
    if(paused){b.angle+=TAU/8;invalidate();return;}
    spinTarget={b,start:b.angle,t:0,end:TAU*(Math.floor(b.angle/TAU+.35)+1)};
    burst=1;invalidate();
  }
  function animate(now){
    raf=0;if(!active||!w||!h)return;
    const dt=prior?clamp((now-prior)/1000,.001,.085):.016;
    prior=now;
    let changing=false;
    if(!paused)clock.value+=dt;
    const blend=paused?1:1-Math.exp(-dt*5.7);
    if(!paused&&intro>=1&&ratio>1.22){
      slowFrames=dt>.038?slowFrames+1:Math.max(0,slowFrames-1);
      if(slowFrames>30){ratio=Math.max(1.2,ratio*.82);renderer.setPixelRatio(ratio);slowFrames=0;}
    }
    travel=paused?1:Math.min(1,travel+dt/1.12);
    index=origin+(destination-origin)*ease(travel);
    intro=paused?1:Math.min(1,intro+dt/1.33);
    const opening=1-ease(intro);
    burst=Math.max(0,burst-dt*.86);
    cameraX+=(pointerX-cameraX)*blend;
    cameraY+=(pointerY-cameraY)*blend;
    const eye=1.63+(paused?0:cameraY*.066);
    camera.position.set(0,eye,12);
    camera.projectionMatrix.elements[9]=ground*2-1-2*eye*unit/h;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    if(spinTarget){
      const o=spinTarget;
      o.t=paused?1:Math.min(1,o.t+dt/1.82);
      o.b.angle=o.start+(o.end-o.start)*ease(o.t);
      if(o.t===1){o.b.angle=0;spinTarget=null;}
    }
    for(const b of bottles){
      const a=(b.id-index)*TAU/3;
      const side=(1-Math.cos(a))/1.5;
      const sine=Math.sin(a)/.8660254;
      const x=spread*sine*(1+opening*(portrait?.016:.082)),z=-side*recede;
      const targetLift=b.opened?1:0;
      b.lift=paused?targetLift:clamp(b.lift+Math.sign(targetLift-b.lift)*Math.min(dt/.83,Math.abs(targetLift-b.lift)),0,1);
      const lift=ease(b.lift);
      const swing=spinTarget?.b===b?Math.sin(spinTarget.t*Math.PI):0;
      const scale=(1+(sideScale-1)*side)*(1-(portrait?.094:small?.161:.13)*lift)*(1-.028*opening);
      if(!paused&&!drag&&spinTarget?.b!==b&&Math.abs(b.spin)>.004){
        b.angle+=b.spin*dt;b.spin*=Math.exp(-dt*4.8);
      }else if(!paused&&drag?.b!==b&&spinTarget?.b!==b){
        b.angle=Math.atan2(Math.sin(b.angle),Math.cos(b.angle));
        b.angle*=1-blend*.58;
      }
      const floatY=swing*.155;
      b.group.scale.setScalar(scale);
      b.group.position.set(x,floatY,z);
      b.group.rotation.y=-.31*sine+b.angle+sine*.42*opening+
        (paused?0:.043*Math.sin(clock.value*.69+b.id*2.35)+cameraX*.074);
      b.mirror.position.y=-2*floatY/scale;
      b.contact.position.y=-floatY/scale-.006;
      b.cap.position.y=b.rest+lift*.778+Math.sin(b.lift*Math.PI)*.052+lift*(paused?0:.026*Math.sin(clock.value*2.32));
      b.cap.rotation.y=lift*1.25;
      b.cap.rotation.z=-lift*.088;
      b.cap.position.x=lift*.063;
      if(b.id===selected){
        // Anchor to a camera-facing edge so the control stays outside the cap
        // during both free rotation and the automated turn.
        const reach=(b.id===2?.486:.635)+lift*.11;
        projected.set(x+reach*scale,floatY+(b.cap.position.y+.38)*scale,z);
        projected.project(camera);
        const left=clamp((projected.x+1)*w*.5+5,4,w-capButton.offsetWidth-9);
        capButton.style.left=left.toFixed(1)+'px';
        capButton.style.top=((1-projected.y)*h*.5).toFixed(1)+'px';
        const show=travel>.8&&swing<.12;
        capButton.style.opacity=show?'1':'0';
        capButton.style.pointerEvents=show?'auto':'none';
      }
      changing=changing||b.lift!==targetLift;
    }
    smoke.uniforms.gust.value=burst;
    smoke.uniforms.tint.value.lerp(projected.fromArray(accents[selected]),blend*.55);
    petals(clock.value,w/unit,ground*h/unit,burst);
    smoke.draw(renderer);
    renderer.render(scene,camera);
    if(!paused||changing||travel<1||spinTarget)invalidate();
  }

  function invalidate(){if(!raf&&active)raf=requestAnimationFrame(animate);}
  function hit(e){
    const rect=canvas.getBoundingClientRect();
    pointer.set((e.clientX-rect.left)/w*2-1,1-(e.clientY-rect.top)/h*2);
    caster.setFromCamera(pointer,camera);
    return caster.intersectObjects(hits,false)[0]?.object.userData;
  }
  canvas.addEventListener('pointerdown',e=>{
    if(drag||e.button!==0)return;
    const picked=hit(e);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,time:e.timeStamp,b:picked?.owner,lid:picked?.lid,moved:false};
    canvas.setPointerCapture(e.pointerId);
    if(drag.b){
      if(spinTarget?.b===drag.b)spinTarget=null;
      drag.b.spin=0;
    }
  });
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse'){
      pointerX=e.clientX/w*2-1;pointerY=e.clientY/h*2-1;
    }
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.last;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;
    if(drag.moved&&drag.b&&!drag.lid){
      const v=dx/Math.max(65,unit*.85);
      drag.b.angle+=v;
      drag.b.spin=paused?0:clamp(v*1000/Math.max(12,e.timeStamp-drag.time),-7,7);
      invalidate();
    }
    drag.last=e.clientX;drag.time=e.timeStamp;
  });
  canvas.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {b,lid,moved,x,y}=drag;drag=null;
    if(moved){
      if(lid&&Math.abs(e.clientY-y)>20&&b){
        go(b.id);
        if(b.opened!==(e.clientY<y))toggle();
      }else if(!b&&Math.abs(e.clientX-x)>36){
        go(wrap(selected+(e.clientX<x?1:-1)));
      }else if(b&&paused)b.spin=0;
      return;
    }
    if(!b)return;
    if(lid){go(b.id);toggle();}
    else if(b.id!==selected)go(b.id);
    else whirl();
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  document.addEventListener('visibilitychange',()=>{
    active=!document.hidden;prior=0;
    if(active)invalidate();
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;});
  canvas.addEventListener('webglcontextrestored',()=>{active=true;prior=0;resize();});
  new ResizeObserver(resize).observe(canvas);
  resize();
  return {go,toggle,whirl,pause(flag){paused=flag;prior=0;invalidate();}};
}
