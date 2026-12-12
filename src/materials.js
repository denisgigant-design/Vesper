import { ShaderMaterial, Vector3 } from 'three';

// The same virtual studio is reflected in the glass, the metalwork and the onyx.
// Shader palettes use display colours. The canvas composites on top of the set.
export const lightRig=Object.fromEntries(['key','fill','rim','shine','liquid','density','metallic','letterGlow','stemLight','reflection','floorLight','glassLight','capLight','transmission','smokeLight'].map(k=>[k,{value:1}]));
Object.assign(lightRig,{petalLight:{value:1},shadow:{value:1},keyTemp:{value:0},angle:{value:0},elevation:{value:0},motion:{value:0},neon:{value:1},room:{value:new Vector3(1,.79,.78)}});
export const clock = { value: 0 };
const vertexShader = /* glsl */`
varying vec3 wp, lp, wn, ln;
void main(){
    lp=position;
    wp=(modelMatrix*vec4(position,1.)).xyz;
    wn=normalize(mat3(modelMatrix)*normal);
    ln=normal;
    gl_Position=projectionMatrix * viewMatrix * vec4(wp,1.);
}`;
const studio = /* glsl */`
uniform float time,key,fill,rim,shine,liquid,density,metallic,letterGlow,stemLight,reflection,floorLight,glassLight,capLight,transmission;
uniform float angle,elevation,motion,neon,keyTemp;
uniform vec3 room;
varying vec3 wp,lp,wn,ln;
float sat(float v){return clamp(v,0.,1.);}
float sq(float x){return x*x;}
float g(float x, float w){return exp(-sq(x/w));}
float band(float x, float a, float b, float w){
    return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
}
// Tall silk strips, dark flags, pin lights and overhead diffusion.
vec3 studio(vec3 r, float rough){
    float x=mod(atan(r.x,r.z)+.058*sin(.73*time)+angle+3.14159265,6.28318531)-3.14159265;
    vec3 lamp=key*vec3(1.+.42*keyTemp,1.-.09*abs(keyTemp),1.-.6*keyTemp);
    float y=r.y+elevation;
    float w=.007+rough*.13;
    vec3 ivory=mix(vec3(1.,.88,.75),room,.195);
    vec3 light=vec3(.039,.017,.024)+vec3(.20,.045,.052)*g(y+.43,.29);
    light+=fill*vec3(.87,.86,1.)*(.46*g(x+.71,.39)+1.55*band(x,-1.23,-.93,w)+1.9*g(x+.94,.018+w))*g(y-.11,.8);
    light+=lamp*ivory*(.62*band(x,.52,.96,w*2.)+.89*g(x-.68,.18)+2.25*g(x-.51,.016+w))*g(y-.3,.65);
    light+=rim*ivory*(.91*band(x,1.52,1.89,w)+1.6*band(x,2.38,2.58,w)+1.35*g(x+2.35,.20));
    light+=rim*vec3(.85,.89,1.)*(1.9*band(x,-1.98,-1.91,w)+1.22*g(x+2.71,.075+w));
    light+=lamp*ivory*(1.35*band(y,.52,.73,w)*(.2+.8*g(x,.96))+1.68*g(y-.88,.05+w)+.63*g(y+.72,.12));
    light+=vec3(1.,.73,.50)*2.6*g(y+.34,w+.014)*g(x-2.1,1.6);
    light+=lamp*vec3(1.,.83,.76)*3.2*g(y-.34,.06+w)*g(x+.56,.12+w);
    light+=room*neon*(.45*g(x-2.95,.25)+.38*g(y+.72,.13)+.32*g(x+1.31,.074));
    return light;
}
`;

export function metal(rgb, finish=0.1, black=false, engraving=false, lid=false){
  return new ShaderMaterial({
    uniforms:{...lightRig,time:clock,tint:{value:new Vector3(...rgb)},rough:{value:finish},
      lid:{value:+lid},onyx:{value:+black},letters:{value:+engraving}},
    vertexShader,fragmentShader:studio+/* glsl */`
    uniform vec3 tint;
    uniform float rough,onyx,letters,lid;
    void main(){
       vec3 N=normalize(wn), V=normalize(cameraPosition-wp), R=reflect(-V,N);
       vec3 L=studio(R,rough);
       float a=atan(R.x,R.z)+.045*sin(time*.8);
       L*=.73;
       L+=.38*g(a-.87,.028)+.32*g(a+1.49,.018);
       float edgeF=pow(1.-sat(dot(N,V)),3.);
       L+=vec3(.42,.39,.39)*g(a+.18,.24);
       vec3 f=tint*(.135+.8*L+.12*smoothstep(-.4,.5,N.y));
       f+=vec3(.3,.26,.23)*pow(max(L.r-1.,0.),2.);
       if(onyx>.5){
          f=tint*(.26+.2*L)+L*vec3(.19,.178,.177)+.2*edgeF;
          f+=.055*g(a-.18,.16);
       }
       if(letters>.5){
          float glide=g(wp.x-.62*sin(.92*time),.175);
          float bevel=smoothstep(.35,.91,dot(N,V));
          f=mix(f,tint*(.87+.37*glide)+L*.18,bevel);
          f+=.15*glide;
       }
       f*=mix(metallic,letterGlow,letters);
       f+=vec3(.065,.055,.046)*g(wp.x+sin(time*.61)*1.48,.093)*metallic;
       gl_FragColor=vec4(f*mix(1.,capLight,lid),1.);
    }`
  });
}

const palettes=[
  [[.112,.065,.185],[.653,.466,.88],[.94,.83,1.]],
  [[.213,.009,.058],[.982,.052,.203],[1.,.58,.44]],
  [[.202,.059,.006],[.925,.471,.051],[1.,.86,.48]]
];

// Back wall estimate in the bottle's local space. The optical path through the
// coloured volume changes with the view ray, including at the bevels and foot.
const glass = studio + /* glsl */`
uniform vec3 deep,light,flash,halfSize;
uniform mat4 modelMatrix;
uniform float height,kind,mirror;
// A smooth approximation of the interior cavity for refracted exit rays.
float field(vec3 p){
    vec3 b=halfSize;
    float h=(p.y+b.y)/height;
    if(kind<.5){
        float width=1.-1.38*sq(h-.365)-.65*max(0.,h-.57);
        p.x+=.103*sin(3.14159*h)*sin(2.8*(p.y+b.y)+.7);
        return max((length(p.xz/b.xz)-width)*.60,abs(p.y)-b.y);
    }
    if(kind>1.5){
        return max((length(p.xz/b.xz)-1.04+max(0.,h-.87)*3.65)*.63,abs(p.y)-b.y);
    }
    float width=.61+.42*smoothstep(.03,.78,h)-.64*smoothstep(.79,1.03,h);
    vec3 d=abs(p)-b*vec3(width,1.,width)+.233;
    return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.))-.233;
}
vec3 exitN(vec3 p){
    vec2 h=vec2(.01,0.);
    return normalize(vec3(field(p+h.xyy)-field(p-h.xyy),
      field(p+h.yxy)-field(p-h.yxy),field(p+h.yyx)-field(p-h.yyx)));
}
void main(){
    vec3 V=normalize(cameraPosition-wp), N=normalize(wn);
    float plane=pow(abs(ln.z),6.);
    // The slight pillow curvature of a moulded panel bends the strip lights.
    N=normalize(N+mat3(modelMatrix)*vec3(.035*lp.x,.034*(lp.y-1.),0.)*plane);
    vec3 R=reflect(-V,N);
    float nv=sat(dot(N,V)), grazing=pow(1.-nv,3.);
    vec3 n=normalize(ln);
    vec3 v=normalize(V*mat3(modelMatrix));
    vec3 T=refract(-v,n,.662);
    vec3 start=lp-vec3(0.,halfSize.y,0.);
    float d=.055;
    for(int i=0;i<10;i++){
        d+=max(.0,-field(start+T*d))*.96;
    }
    vec3 end=start+T*d;
    vec3 back=exitN(end);
    float facing=abs(dot(T,back));
    vec3 bounced=reflect(T,back);
    vec3 ray=normalize(mat3(modelMatrix)*bounced);
    float level=lp.y/height, x=lp.x/halfSize.x;
    float a=atan(n.x,n.z);
    float u=abs(x);
    float foot=kind<.5?.104:kind<1.5?.129:.109;
    float floorLine=foot+.034*(1.-nv)+.010*cos(a*3.);
    // The free surface oscillates in local space as a turn or cap motion settles.
    float agitation=motion*(.026*sin(10.*time+kind)*lp.x+.018*cos(9.*time)*lp.z);
    float wave=.002*sin(6.*lp.x+time*1.6)+.0015*sin(lp.z*5.-time*2.)+agitation;
    float ceiling=(kind<.5?.798:kind<1.5?.817:.837)+wave+.016*pow(1.-nv,2.);
    float lip=.35*nv-.072;
    if(kind>.5&&kind<1.5){
       float side=.564+.349*smoothstep(.015,.731,level);
       lip=min(lip,side-abs(x)+.078*abs(n.x));
    }
    float sx=abs(x);
    float shell=min(lip,min((level-floorLine),ceiling-level)*1.52);
    float filled=smoothstep(-.006,.006,shell);
    float wall=smoothstep(.02,.24,nv)*smoothstep(.055,.37,d);
    float pool=filled*wall;
    float caustic=1.-smoothstep(.27,.91,facing);
    float depth=sat(d/(halfSize.z*2.35)*density);
    vec3 L=studio(R,.054);
    vec3 inside=studio(ray,.13);
    float kick=.5+.5*sin(a*7.+end.x*5.-3.*end.y);
    float horizon=.141+(.79-depth)*.8+.022*(1.-level)+.081*g(level-.73,.17);
    float path=level-floorLine;
    float focus=atan(T.x,-T.z);
    float variation=.55+.45*cos(5.*x-4.*focus+2.*level);
    float bottom=g(path-.053,.034);
    horizon+=.24*g(x-.62,.21)*variation+.1*g(x+.55,.22)*level;
    horizon+=.17*(1.-level)*variation;
    horizon+=.65*bottom*variation-.09*g(path-.007,.013);
    horizon+=.29*g(lip-.026,.019)*(.65+.35*sin(level*14.));
    horizon+=.22*g(ceiling-level-.025-.045*(1.-sq(x)),.013)*variation;
    horizon+=.11*pow(1.-nv,1.1)+caustic*(.05+.28*kick);
    horizon+=.164*g(end.y+.69*halfSize.y,.18)+.067*g(end.x+.72*halfSize.x,.25);
    vec3 juice=mix(deep,light,sat(horizon));
    vec3 transmitted=mix(room,vec3(1.,.84,.77),.31)*(1.-.72*depth);
    juice=mix(juice,transmitted*sqrt(light),sat(.35*transmission));
    juice+=light*(inside*.17+caustic*.20)*(.25+.75*kick);
    juice+=flash*max(vec3(0.),inside-1.25)*(.08+.45*caustic);
    juice*=liquid;
    // Closest point of the refracted view ray to the curved spray stem.
    // The submerged segment bends optically at the meniscus.
    vec2 l=T.xz;
    float t=clamp(-dot(lp.xz,l)/max(dot(l,l),.001),0.,d);
    vec3 stemPoint=lp+T*t;
    float U=sat((height-stemPoint.y)/(.873*height));
    vec2 bend=vec2(.224,-.072)*U*U;
    t=clamp(dot(bend-lp.xz,l)/max(dot(l,l),.001),0.,d);
    stemPoint=lp+T*t;
    float stem=dot(stemPoint.xz-bend,normalize(vec2(-l.y,l.x)));
    float tubeWidth=max(.015,.84*fwidth(stem));
    float stemMask=band(stemPoint.y/height,.124,1.,.008)*smoothstep(.012,.065,t);
    float line=g(stem,tubeWidth), stripe=g(stem+.011,tubeWidth*.49);
    float bulb=g(stem,.066)*band(stemPoint.y/height,.901,1.01,.012);
    float tip=g(stem,.021)*g(stemPoint.y/height-.132,.009);
    float stemTint=.59-.24*filled;
    // Internal reflections in the heavy glass foot and colourless shoulders.
    float folds=.5+.5*sin(136.*level+1.6*sin(4.*a)+7.*end.y+3.*T.y+24.*lp.x*lp.x*pow(1.-level,8.));
    float seam=sin(79.*shell+1.25*cos(3.*x+focus)*cos(8.*level)+1.2*sin(17.*level)+3.*sin(5.*a));
    float filament=pow(abs(seam),14.);
    float bending=sin(18.*a+5.*end.y+sin(7.*level)+2.*cos(29.*shell));
    float lightwell=.55+.45*sin(6.*a+1.5*cos(16.*shell)+end.y*3.);
    float fold=pow(abs(bending),13.)*lightwell;
    vec3 edge=(.05+folds*.13)*mix(light,flash,.5)+inside*(.045+.3*folds);
    edge+=light*caustic*(.08+.31*folds)+vec3(.06,.046,.048);
    edge+=flash*(.42*g(level-.034,.012)+.23*g(level-.064,.007))*g(x,.8);
    edge+=mix(light,vec3(1.),.78)*(.47*filament*lightwell+.59*fold);
    edge+=light*(.34+.3*cos(86.*shell+a*4.))*g(shell+.025,.05);
    float air=smoothstep(ceiling,ceiling+.017,level);
    vec3 clearGlass=mix(deep,room,.36)*(.52+.3*inside)+.1*flash;
    edge=mix(edge,clearGlass+inside*.12,.77*air*wall);
    vec3 color=mix(edge,juice,pool);
    color*=1.-stemLight*stemMask*(.47*line+.42*bulb);
    color+=stemLight*stemMask*stemTint*(.57*stripe+.28*g(stem-.011,.007)+.15*line+.29*tip+.42*bulb);
    color+=flash*.285*g(level-ceiling+.009,.004)*wall;
    color+=room*.11*g(level-ceiling-.008,.005)*wall;
    color+=flash*pow(.5+.5*cos(shell*99.+1.45*cos(4.*x+focus)*sin(level*12.)+sin(9.*level)+.7*sin(a*8.)),7.)*g(shell-.014,.086)*(.2+.28*lightwell);
    color+=light*variation*g(.81*sx-.42*sin(4.*path)-.123,.042)*g(path-.15,.09)*.43;
    color+=flash*g(path-.043-.016*sq(x),.008)*(.24+.61*pow(variation,8.));
    color+=vec3(.88,.9,1.)*pow(abs(sin(a*22.+level*2.)),26.)*g(lip+.04,.065)*.68;
    color+=vec3(.95,.74,.66)*.69*g(lip-.011,.005)*g(level-.39,.25);
    color+=vec3(.85,.76,.9)*.26*g(sx-.812,.006)*g(level-.67,.33);
    color+=flash*.33*g(sx-.63,.014)*g(level-.85,.06);
    color+=flash*(.21*g(level-floorLine,.004)+.27*g(level-ceiling,.004))*wall;
    color+=light*g(level-floorLine-.026,.023)*(.17+.34*kick);
    color+=L*shine*(.066+.48*grazing+.12*(1.-pool)+.12*(1.-nv));
    color+=shine*vec3(.87,.84,.83)*pow(max(L-1.18,vec3(0.)),vec3(2.))*.24;
    color+=flash*(.49*g(nv-.15,.055)+.18*g(nv-.39,.06));
    color+=flash*.24*g(level-.005,.003);
    color += light*pool*(.16*g(x+.43,.42)*g(level-.71,.26)+.27*g(path-.074,.056)*g(x-.49,.27));
    color += flash*pool*(.38*g(lip-.062,.01)*g(level-.42,.092)+.25*g(lip-.022,.022)*g(level-.81,.074));
    color *= (kind<.5?.89:.96)*glassLight;
    color+=neon*room*.073*g(nv-.26,.17);
    color+=flash*.12*rim*g(nv-.62,.029)*g(level-.61,.29);
    color=min(color,vec3(.8))+.2*(1.-exp(-max(vec3(0.),color-.8)*5.));
    float opacity=1.;
    if(mirror>.5){
        opacity=reflection*.43*exp(-level*6.2) * (1.-smoothstep(.4,.96,level));
        color*=.81+.14*sin(wp.y*219.+wp.x*4.);
    }
    gl_FragColor=vec4(color,opacity);
}`;
export function crystal(kind,w,h,z,mirror=false){
  const [deep,light,flash]=palettes[kind];
  return new ShaderMaterial({
    vertexShader,fragmentShader:glass,transparent:mirror,depthWrite:!mirror,
    uniforms:{...lightRig,time:clock,kind:{value:kind},deep:{value:new Vector3(...deep)},light:{value:new Vector3(...light)},
      flash:{value:new Vector3(...flash)},mirror:{value:+mirror},
      height:{value:h},halfSize:{value:new Vector3(w,h/2,z)}}
  });
}

// Facet-dependent virtual pavilion reflections, separated from the liquid.
export function gem(id){
  return new ShaderMaterial({
    uniforms:{...lightRig,time:clock,stone:{value:new Vector3(...(id===0?[.61,.39,.99]:[1,.12,.233]))}},
    vertexShader,fragmentShader:studio+/* glsl */`
    uniform vec3 stone;
    void main(){
      vec3 n=normalize(wn),v=normalize(cameraPosition-wp),r=reflect(-v,n);
      vec3 q=refract(-v,n,.63);
      float a=atan(ln.x,ln.z);
      float table=dot(n,v);
      float k=.5+.5*sin(22.*q.x-11.*q.z+17.*q.y+lp.y*6.);
      float stripe=abs(sin(lp.y*8.+lp.x*4.+a*4.));
      float shard=.52+.47*cos(6.7*a+4.*n.y+5.*q.z+3.*v.x);
      float diamond=pow(abs(cos(3.2*r.x-5.8*r.y+.7*q.z)),15.);
      float ruby=step(.84,stone.r);
      vec3 light=studio(r,.035)*.42+studio(reflect(q,n),.06)*.23;
      vec3 f=stone*(.087+.47*k*stripe+.28*shard)+light*mix(stone,vec3(1.),.29)*.76;
      f+=diamond*.53*stone+mix(stone,vec3(1.),.57)*pow(shard,13.)*.39;
      f*=mix(1.,.72,ruby);
      f+=vec3(.039,.004,.013)+pow(abs(n.y),18.)*.28;
      f+=mix(stone,vec3(1.),.73)*(.14*pow(stripe,26.)+.43*pow(1.-sat(table),3.));
      f+=vec3(.48,.39,.32)*g(sin(a*2.+time*.8),.073)*g(lp.y-.53,.145);
      gl_FragColor=vec4(f*capLight,1.);
    }`
  });
}
