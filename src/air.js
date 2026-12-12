import { Mesh, ShaderMaterial, PlaneGeometry, Scene, OrthographicCamera, DataTexture,
  LinearFilter, RepeatWrapping, RedFormat, WebGLRenderTarget,
  DoubleSide, Vector3 } from 'three';
import { clock,lightRig } from './materials.js';
const plane = /* glsl */`
varying vec2 v;
void main(){
 v=uv;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

// A moving density field, rendered at a softer resolution than the product.
// Two rising vortices carry fine, uneven layers of incense through the set.
export function atmosphere(){
  const density=new Uint8Array(256*256);
  let seed=812;
  for(let i=0;i<density.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    density[i]=seed>>>24;
  }
  const noise=new DataTexture(density,256,256,RedFormat);
  noise.magFilter=noise.minFilter=LinearFilter;
  noise.wrapS=noise.wrapT=RepeatWrapping;
  noise.needsUpdate=true;
  const ortho=new OrthographicCamera(-1,1,1,-1,0,2);
  ortho.position.z=1;
  const fogScene=new Scene();
  const uniforms={noiseMap:{value:noise},time:{value:0},level:{value:.65},amount:{value:1},brightness:{value:1},solo:{value:0},portrait:{value:0},gust:{value:0},tint:{value:new Vector3(1,.55,.49)}};
  const source=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    vertexShader:plane,uniforms,fragmentShader:/* glsl */`
    varying vec2 v;
    uniform sampler2D noiseMap;
    uniform float time,portrait,gust,amount,brightness,level,solo;
    uniform vec3 tint;
    float noise(vec2 p){
        vec2 s=fract(p);
        return texture2D(noiseMap,(floor(p)+s*s*(3.-2.*s)+.5)/256.).r-.5;
    }
    float flow(vec2 p){
        mat2 m=mat2(1.63,1.21,-1.21,1.63);
        float a=noise(p);
        p=m*p+9.3;a+=.53*noise(p);
        p=m*p+8.8;a+=.24*noise(p);
        p=m*p+3.1;a+=.098*noise(p);
        return a;
    }
    float plume(vec2 p,float t,float side){
        float u=p.y;
        p.x-=side*(.275+.08*sin(u*6.+t*.81)+.13*u);
        p.x+=.018*gust*sin(u*11.);
        p*=vec2(4.5,4.35);
        p.y-=t;
        vec2 curl=vec2(flow(p*.77+vec2(0.,t*.38)),flow(p*.66+13.-t*.21));
        vec2 q=p+curl*1.16;
        float fine=flow(q*1.56+curl*.26);
        float ribbon=p.x+.63*curl.y+.36*fine;
        float k=abs(ribbon);
        float folds=abs(.69*fine+.27*curl.y+.24*ribbon);
        float mist=exp(-k*k*1.25)*(.15+.8*abs(fine));
        float wisp=exp(-folds*24.)+.39*exp(-abs(folds-.134)*41.);
        float gauze=exp(-abs(k-.25)*14.)*.5+exp(-k*5.);
        float fade=smoothstep(-.03,.22,u)*(1.-smoothstep(.32,.68,u));
        return (mist*.64+(gauze*.47+wisp*.61)*exp(-k*k*2.1)) *fade;
    }
    void main(){
       vec2 p=v-vec2(.5,1.-level);
       p.x*=mix(1.62,1.04,portrait);
       float t=time*.142;
       float a=plume(p,t,-1.)+plume(p,t*.83+19.,1.);
       a*=1.-.21*solo;
       // Low mist rolls toward the camera from the steps. A touch pushes
       // a second puff out of the lit centre near the atomiser and base.
       if(abs(p.y)<.305){
          vec2 pos=vec2(abs(p.x)*4.8-t*.65,p.y*6.4+sin(p.x*9.+t)*.32);
          float billow=flow(pos*.88+vec2(13.,t*.74));
          float eddy=flow(pos*1.52+billow+vec2(t*.54,-.73*t));
          float ctrl=p.y+.049*solo+.062*billow+.045*eddy;
          float cloud=exp(-ctrl*ctrl*136.)*smoothstep(-.4,.51,eddy+billow);
          float banks=smoothstep(.04,.26,abs(p.x));
          a+=(.58+1.11*solo+gust)*banks*cloud;
          a+=gust*.6*exp(-abs(p.y-.05+eddy*.068)*13.)*smoothstep(.0,.13,abs(p.x));
       }
       a*=smoothstep(.0,.055,v.x)*smoothstep(.0,.055,1.-v.x);
       float powder=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
       vec3 glow=mix(vec3(.79,.74,.77),tint,.49)+.13*gust;
       gl_FragColor=vec4(glow*brightness, min(.82,(1.-exp(-a*amount*1.52))*(.63+.04*powder)));
    }`
  }));
  fogScene.add(source);
  const target=new WebGLRenderTarget(640,384,{depthBuffer:false});
  const screen=new Scene();
  const quad=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    uniforms:{mist:{value:target.texture}},transparent:true,depthTest:false,depthWrite:false,vertexShader:plane,
    fragmentShader:'varying vec2 v;uniform sampler2D mist;void main(){gl_FragColor=texture2D(mist,v);}'
  }));
  screen.add(quad);
  let prev=-1,previousRoom=-1,previousSmoke=-1,previousLight=-1;
  return {
    uniforms,
    resize(w,h,portrait){
      const size=Math.min(1,800/Math.max(w,h));
      target.setSize(Math.round(w*size),Math.round(h*size));
      uniforms.portrait.value=portrait?1:0;prev=-1;
    },
    draw(renderer,room){
      if(clock.value-prev>=1/32||prev<0||room!==previousRoom||previousSmoke!==uniforms.amount.value||previousLight!==uniforms.brightness.value){
        previousRoom=room;previousSmoke=uniforms.amount.value;previousLight=uniforms.brightness.value;
        renderer.setRenderTarget(target);renderer.clear();renderer.render(fogScene,ortho);
        renderer.setRenderTarget(null);prev=clock.value;
      }
      renderer.render(screen,ortho);
      renderer.clearDepth();
    }
  };
}

export function grounding(id){
  const tone=[[.66,.35,1],[1,.035,.075],[1,.37,.025]][id];
  const ground=new Mesh(new PlaneGeometry(4.9,4.7),new ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{shadow:lightRig.shadow,floorLight:lightRig.floorLight,tint:{value:new Vector3(...tone)}},vertexShader:plane,fragmentShader:/* glsl */`
    uniform vec3 tint;uniform float floorLight,shadow;
    varying vec2 v;
    void main(){
      vec2 p=v-.5;
      float d=length(p*vec2(3.2,5.));
      float a=exp(-d*d*1.42);
      float contact=exp(-dot(p,p*vec2(25.,60.)))*.95;
      float light=.51*exp(-pow(abs(d-.68)*3.1,2.))*smoothstep(-.03,.16,-p.y);
      light+=.38*exp(-pow(abs(d-.57)*4.,2.));
      float opacity=min(1.,a+contact);
      float alpha=opacity*clamp(max(shadow,smoothstep(.0,.45,light*floorLight)),0.,2.);
      gl_FragColor=vec4(tint*light*floorLight*opacity/max(.001,min(1.,alpha)),min(1.,alpha));
    }`
  }));
  ground.rotation.x=-Math.PI*.5;ground.position.y=-.006;
  ground.name='Contact shadow and transmitted light';
  return ground;
}

// Thin, double-sided curled petals rotate on three axes as they fall.
export function petalDrift(scene){
  const geo=new PlaneGeometry(1,1,14,12),pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    let u=pos.getX(i)*2,v=pos.getY(i)*2;
    let x=u*Math.sqrt(1-.99*v*v)*(.74+v*.17);
    pos.setXYZ(i,x,v-.13*Math.exp(-x*x*15)*Math.max(v,0),x*x*.55+v*v*.25+.16*Math.sin(x*3+v*2));
  }
  geo.computeVertexNormals();
  const items=Array.from({length:15},(_,i)=>{
    const mat=new ShaderMaterial({side:DoubleSide,transparent:true,depthWrite:false,uniforms:{
      petalLight:lightRig.petalLight,fade:{value:1},tint:{value:new Vector3(...(i%4===0?[1,.61,.58]:i%4===1?[.72,.27,.39]:[.86,.07,.17]))}
    },vertexShader:/* glsl */`
      varying vec3 n;
      varying vec2 v;
      void main(){
       n=normalMatrix*normal;v=uv;
       gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,fragmentShader:/* glsl */`
      varying vec3 n;
      varying vec2 v;
      uniform float fade,petalLight;
      uniform vec3 tint;
      void main(){
        float light=dot(normalize(n),normalize(vec3(.32,.68,.38)));
        float ridge=.94+.055*sin(v.x*76.+sin(v.y*5.));
        vec3 c=tint*(.37+.69*abs(light))*ridge*(.54+.55*v.y)+.23*pow(abs(light),11.);
        gl_FragColor=vec4(c*petalLight,fade);
      }`
    });
    let m=new Mesh(geo,mat);
    scene.add(m);return m;
  });
  return function fall(t,span,top,burst,room,strength){
    items.forEach((m,i)=>{
      const a=i*41.571;
      const f=(t*(.049+.011*Math.sin(a))+i*.38196)%1;
      const p=.22*Math.sin(7*f+a)+.21*Math.sin(f*13+a);
      const color=room===0?(i%4===0?[1,.61,.58]:i%4===1?[.72,.27,.39]:[.86,.07,.17]):
        room===1?[.76,.54,.97]:room===2?[.82,.094,.19]:[1,.74,.28];
      m.material.uniforms.tint.value.fromArray(color);
      m.position.set((i%2?1:-1)*span*(.12+.27*Math.abs(Math.sin(a)))+p+.16*burst*Math.cos(a),
        (top+.45)*(1-f),i%4===0?.85:-1.6-.81*Math.cos(a));
      m.rotation.set(a+f*7.6,Math.sin(a+f*9)*1.84,a+f*5.6);
      m.scale.setScalar((.078+.047*Math.sin(a))*(room===3?.24:1));
      m.material.uniforms.fade.value=strength*.9*Math.min(1,f*7,(1-f)*9);
    });
  };
}
