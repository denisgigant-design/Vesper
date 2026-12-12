import { PerspectiveCamera, Scene, WebGLRenderer, Raycaster, Vector2, Vector3 } from 'three';
import { buildFlacon } from './flacons.js';
import { atmosphere, grounding, petalDrift } from './air.js';
import { clock,lightRig } from './materials.js';
import { bindLights,illuminate,setLightingScene } from './lights.js';

const TAU=Math.PI*2;
const wrap=n=>(n%3+3)%3;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const ease=t=>t*t*(3-2*t);
const accents=[[.7,.58,1],[1,.44,.47],[1,.68,.27]];
const projected=new Vector3();
const norm=a=>Math.atan2(Math.sin(a),Math.cos(a));

// One GPU context and one copy of each mesh, even in a long scrolling page.
// The carousel and each private stage retain separate interaction state.
export function stage(ui){
  const canvas=document.querySelector('#scene');
  const renderer=new WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.autoClear=false;
  const scene=new Scene(),camera=new PerspectiveCamera(35,1,.1,65);
  const smoke=atmosphere(),petals=petalDrift(scene);
  const bottles=[0,1,2].map(buildFlacon);
  const hits=[];
  for(const b of bottles){
    b.contact=grounding(b.id);b.group.add(b.contact);scene.add(b.group);
    for(const child of [...b.cap.children,...b.group.children.filter(m=>m.isMesh&&m!==b.mirror&&m!==b.contact)]){
      child.userData.owner=b.id;child.userData.lid=child.parent===b.cap;
      hits.push(child);
    }
  }
  let w,h,ratio,portrait,small,prior=0,raf=0,drag=null,active=true;
  let paused=ui.paused(),slowFrames=0,focus=0,pointerX=0,pointerY=0,cameraX=0,cameraY=0;
  const caster=new Raycaster(),pointer=new Vector2();
  const views=Array.from(document.querySelectorAll('.stage'),(node,i)=>{
    const id=i?i-1:1;
    return {i,node,id,cap:node.querySelector('.cap'),zone:node.querySelector('.hit'),
      position:id,destination:id,origin:id,travel:1,burst:0,smokeAge:7*i,
      intro:i||paused?1:0,arrived:false,turn:null,
      poses:bottles.map(()=>({lift:0,opened:false,angle:0,velocity:0,twist:0}))};
  });

  function invalidate(){if(!raf&&active)raf=requestAnimationFrame(animate);}
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;if(!w||!h)return;
    portrait=w<=h;small=!portrait&&h<=670;
    const narrow=clamp((1.08-w/h)*2.65,0,1);
    ratio=Math.max(1,Math.min(devicePixelRatio||1,2.2,Math.sqrt(2950000/(w*h))));
    renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);
    for(const v of views){
      v.ground=parseFloat(getComputedStyle(v.node).getPropertyValue('--ground'))*.01;
      v.unit=v.i?Math.min(h*(portrait?.116:.155),w*(portrait?.224:.172)):
        Math.min(h*(portrait?.139:small?.139:.153),w*(.125+narrow*.079));
      v.spread=2.46-.49*narrow;v.recede=1.48+.38*narrow;v.sideScale=.965-.279*narrow;
      // The invisible touch target tracks the cap without blocking vertical
      // scrolling elsewhere in the scene.
      v.cap.setAttribute('aria-label',(v.poses[v.id].opened?'Close ':'Lift ')+bottles[v.id].s.name+' cap');
    }
    smoke.resize(w,h,portrait);invalidate();
  }
  function wake(v){
    v.burst=1;
    if(!paused){
      v.node.classList.remove('awaken');void v.node.offsetWidth;
      v.node.classList.add('awaken');
    }
    invalidate();
  }
  function state(v){
    const open=v.poses[v.id].opened;
    v.cap.setAttribute('aria-pressed',String(open));
    v.cap.querySelector('span').textContent=open?'Close cap':'Lift cap';
    v.cap.setAttribute('aria-label',(open?'Close ':'Lift ')+bottles[v.id].s.name+' cap');
  }
  function whirl(v,delay=0){
    const p=v.poses[v.id];p.velocity=0;
    if(paused){p.angle=norm(p.angle+TAU/8);invalidate();return;}
    v.turn={p,start:norm(p.angle),t:-delay};
    wake(v);
  }
  function go(id){
    const v=views[0];
    if(id===v.id){whirl(v);return;}
    const direction=wrap(id-v.id)===1?1:-1;
    v.id=id;v.origin=v.position;v.destination+=direction;
    v.destination+=3*Math.round((v.origin-v.destination)/3);
    v.travel=0;v.turn=null;
    for(const p of v.poses){
      p.opened=false;p.angle=paused?0:norm(p.angle);p.velocity=0;
    }
    state(v);ui.changed(id);
    // Allow the selection to clear its neighbour, then turn exactly once.
    if(!paused)whirl(v,.25);else wake(v);
  }
  function toggle(v){
    const p=v.poses[v.id];p.opened=!p.opened;
    state(v);ui.lid(p.opened);wake(v);
  }
  function update(v,dt){
    const blend=paused?1:1-Math.exp(-dt*5.7);
    v.travel=paused?1:Math.min(1,v.travel+dt/1.03);
    v.position=v.origin+(v.destination-v.origin)*ease(v.travel);
    v.intro=paused?1:Math.min(1,v.intro+dt/1.33);
    v.burst=paused?0:Math.max(0,v.burst-dt*.72);
    for(const p of v.poses){
      const target=+p.opened;
      p.lift=paused?target:clamp(p.lift+Math.sign(target-p.lift)*Math.min(dt/.97,Math.abs(target-p.lift)),0,1);
      p.twist=TAU*ease(p.lift);
      if(v.turn?.p===p)continue;
      if(!paused&&!drag&&Math.abs(p.velocity)>.01){
        p.angle+=p.velocity*dt;p.velocity*=Math.exp(-dt*5);
      }else if(!paused&&drag?.pose!==p){
        p.angle=norm(p.angle)*(1-blend*.49);
      }
    }
    if(v.turn){
      const turn=v.turn;
      turn.t=paused?1:Math.min(1,turn.t+dt/1.79);
      const f=ease(Math.max(0,turn.t));
      turn.p.angle=turn.start+TAU*f;
      if(turn.t===1){turn.p.angle=paused?0:turn.start;v.turn=null;}
    }
  }
  function pose(v){
    const {unit,ground}=v;
    const eye=v.i?1.27:1.55+(paused?0:cameraY*.066);
    camera.aspect=w/h;
    camera.fov=Math.atan(h/(24*unit))*360/Math.PI;
    camera.position.set(0,eye,12);camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9]=ground*2-1-2*eye*unit/h;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    const opening=1-ease(v.intro);
    for(const b of bottles){
      b.group.visible=!v.i||b.id===v.id;
      if(!b.group.visible)continue;
      const p=v.poses[b.id];
      const a=v.i?0:(b.id-v.position)*TAU/3;
      const side=(1-Math.cos(a))/1.5,sine=Math.sin(a)/.8660254;
      const x=v.spread*sine*(1+opening*(portrait?.016:.068)),z=-side*v.recede;
      const lift=ease(p.lift);
      const swing=v.turn?.p===p?Math.sin(Math.max(0,v.turn.t)*Math.PI):0;
      const scale=(1+(v.sideScale-1)*side)*(1-(v.i?.079:portrait?.109:small?.161:.139)*lift)*(1-.028*opening);
      const floatY=swing*.145;
      b.group.scale.setScalar(scale);b.group.position.set(x,floatY,z);
      b.group.rotation.y=-.26*sine+p.angle+sine*.32*opening+
        (paused?0:.046*Math.sin(clock.value*.69+b.id*2.35)+cameraX*.074);
      b.mirror.position.y=-2*floatY/scale;
      b.contact.position.y=-floatY/scale-.006;
      b.contact.scale.setScalar(v.i?.76:1);
      b.cap.position.y=b.rest+lift*.77+Math.sin(p.lift*Math.PI)*.052+lift*(paused?0:.024*Math.sin(clock.value*2.32));
      b.cap.rotation.y=p.twist;
      b.cap.rotation.z=-lift*.088;b.cap.position.x=lift*.063;
      b.group.updateMatrixWorld();
      if(b.id===v.id){
        const reach=[.55,.77,.71][b.id]+lift*.086;
        projected.set(x+reach*scale,floatY+(b.cap.position.y+.38)*scale,z).project(camera);
        const left=clamp((projected.x+1)*w*.5+4,4,w-v.cap.offsetWidth-7);
        v.cap.style.left=left.toFixed(1)+'px';v.cap.style.top=((1-projected.y)*h*.5).toFixed(1)+'px';
        const show=v.travel>.88&&swing<.12;
        v.cap.style.opacity=show?'1':'0';v.cap.style.pointerEvents=show?'auto':'none';
      }
    }
  }
  function draw(v,dt,rect){
    update(v,dt);pose(v);
    const settings=illuminate(v.i,v.burst);
    if(!paused)v.smokeAge+=dt*settings.speed/100;
    const fx=smoke.uniforms;
    fx.time.value=v.smokeAge;fx.gust.value=v.burst*settings.response/100;
    fx.tint.value.fromArray(accents[v.id]);
    if(settings.glowHue)fx.tint.value.lerp(lightRig.room.value,Math.min(1,Math.abs(settings.glowHue)/66));
    fx.amount.value=settings.smoke/100;
    fx.brightness.value=settings.smokeLight/100;fx.level.value=v.ground;fx.solo.value=+!!v.i;
    lightRig.reflection.value*=v.i?.26:1;
    petals(clock.value,w/v.unit,v.ground*h/v.unit,v.burst,v.i,settings.petals/100);
    const y=Math.round(h-rect.bottom);
    renderer.setViewport(0,y,w,h);
    renderer.setScissor(0,Math.max(0,y),w,Math.max(1,h-Math.abs(y)));
    renderer.setScissorTest(true);
    smoke.draw(renderer,(v.i*3+v.id)*360+settings.glowHue);
    renderer.render(scene,camera);
  }
  function animate(now){
    raf=0;if(!active||!w||!h)return;
    const dt=prior?clamp((now-prior)/1000,.001,.085):.016;prior=now;
    if(!paused)clock.value+=dt;
    if(!paused&&ratio>1.24){
      slowFrames=dt>.038?slowFrames+1:Math.max(0,slowFrames-1);
      if(slowFrames>30){ratio=Math.max(1.22,ratio*.82);renderer.setPixelRatio(ratio);slowFrames=0;}
    }
    cameraX+=(pointerX-cameraX)*Math.min(dt*5,1);
    cameraY+=(pointerY-cameraY)*Math.min(dt*5,1);
    renderer.setScissorTest(false);renderer.setViewport(0,0,w,h);renderer.clear();
    const bounds=views.map(v=>v.node.getBoundingClientRect());
    let best=Infinity,closest=0,visible=false;
    for(const v of views){
      const rect=bounds[v.i],distance=Math.abs(rect.top);
      if(distance<best){best=distance;closest=v.i;}
      if(rect.top>=h||rect.bottom<=0)continue;
      visible=true;
      if(v.i&&!v.arrived&&distance<h*.22){v.arrived=true;if(!paused)whirl(v);}
      draw(v,dt,rect);
    }
    focus=closest;setLightingScene(focus);
    document.body.classList.toggle('beyond',bounds[0].top<-h*.45);
    if(!paused&&visible)invalidate();
  }
  function hit(v,e){
    const rect=v.zone.getBoundingClientRect();
    pose(v);
    pointer.set((e.clientX-rect.left)/w*2-1,1-(e.clientY-rect.top)/h*2);
    caster.setFromCamera(pointer,camera);
    return caster.intersectObjects(hits.filter(m=>!v.i||m.userData.owner===v.id),false)[0]?.object.userData;
  }
  for(const v of views){
    const zone=v.zone;
    v.cap.onclick=()=>toggle(v);
    zone.addEventListener('pointerdown',e=>{
      if(drag||e.button!==0)return;
      const item=hit(v,e),p=item?v.poses[item.owner]:null;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,time:e.timeStamp,start:e.timeStamp,
        owner:item?.owner,pose:p,lid:item?.lid,moved:false};
      zone.setPointerCapture(e.pointerId);
      if(p){if(!item.lid&&v.turn?.p===p)v.turn=null;p.velocity=0;}
    });
    zone.addEventListener('pointermove',e=>{
      if(e.pointerType==='mouse'){pointerX=e.clientX/w*2-1;pointerY=e.clientY/h*2-1;}
      if(!drag||drag.id!==e.pointerId)return;
      const dx=e.clientX-drag.last;
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6)drag.moved=true;
      if(drag.moved&&drag.pose&&!drag.lid){
        const velocity=dx/Math.max(69,v.unit*.94);
        drag.pose.angle+=velocity;
        drag.pose.velocity=paused?0:clamp(velocity*1000/Math.max(12,e.timeStamp-drag.time),-7,7);
        invalidate();
      }
      drag.last=e.clientX;drag.time=e.timeStamp;
    });
    zone.addEventListener('pointerup',e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const {owner,lid,moved,x,y,start}=drag;drag=null;
      const dx=e.clientX-x,dy=e.clientY-y;
      if(moved){
        if(!v.i&&Math.abs(dx)>Math.max(34,w*.07)&&Math.abs(dx)>Math.abs(dy)*1.25&&
          (owner===undefined||e.pointerType==='touch'&&e.timeStamp-start<460)){
          go(wrap(v.id+(dx<0?1:-1)));
        }else if(lid&&Math.abs(dy)>18){
          if(!v.i&&v.id!==owner)go(owner);
          if(v.poses[v.id].opened!==(dy<0))toggle(v);
        }
        return;
      }
      if(owner===undefined)return;
      if(!v.i&&v.id!==owner)go(owner);
      else if(!lid)whirl(v);
      if(lid)toggle(v);
    });
    zone.addEventListener('lostpointercapture',()=>{drag=null;});
  }
  document.addEventListener('visibilitychange',()=>{
    active=!document.hidden;prior=0;if(active)invalidate();
  });
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;});
  canvas.addEventListener('webglcontextrestored',()=>{active=true;prior=0;resize();});
  addEventListener('scroll',invalidate,{passive:true});
  new ResizeObserver(resize).observe(canvas);
  bindLights(invalidate);resize();
  return {go,toggle(){toggle(views[focus]);},whirl(){whirl(views[focus]);},
    focus(){return focus;},pause(flag){paused=flag;prior=0;invalidate();}};
}
