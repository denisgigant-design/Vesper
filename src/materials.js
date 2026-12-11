import { ShaderMaterial, Vector3 } from 'three';

// The same virtual studio is reflected in the glass, the metalwork and the onyx.
// Shader palettes use display colours. The canvas composites on top of the set.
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
uniform float time;
varying vec3 wp,lp,wn,ln;
float sat(float v){return clamp(v,0.,1.);}
float sq(float x){return x*x;}
float g(float x, float w){return exp(-sq(x/w));}
float band(float x, float a, float b, float w){
    return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
}
// Tall silk strips, dark flags, pin lights and overhead diffusion.
vec3 studio(vec3 r, float rough){
    float x=atan(r.x,r.z)+.058*sin(.73*time);
    float y=r.y;
    float w=.007+rough*.13;
    vec3 ivory=vec3(1.,.88,.75);
    vec3 light=vec3(.039,.017,.024)+vec3(.20,.045,.052)*g(y+.43,.29);
    light+=vec3(.87,.86,1.)*(.46*g(x+.71,.39)+1.55*band(x,-1.23,-.93,w)+1.9*g(x+.94,.018+w))*g(y-.11,.8);
    light+=ivory*(.62*band(x,.52,.96,w*2.)+.89*g(x-.68,.18)+2.25*g(x-.51,.016+w))*g(y-.3,.65);
    light+=ivory*(.91*band(x,1.52,1.89,w)+1.6*band(x,2.38,2.58,w)+1.35*g(x+2.35,.20));
    light+=vec3(.85,.89,1.)*(1.9*band(x,-1.98,-1.91,w)+1.22*g(x+2.71,.075+w));
    light+=ivory*(1.35*band(y,.52,.73,w)*(.2+.8*g(x,.96))+1.68*g(y-.88,.05+w)+.63*g(y+.72,.12));
    light+=vec3(1.,.73,.50)*2.6*g(y+.34,w+.014)*g(x-2.1,1.6);
    light+=vec3(1.,.83,.76)*3.2*g(y-.34,.06+w)*g(x+.56,.12+w);
    return light;
}
`;

export function metal(rgb, finish=0.1, black=false, engraving=false){
  return new ShaderMaterial({
    uniforms:{time:clock,tint:{value:new Vector3(...rgb)},rough:{value:finish},
      onyx:{value:+black},letters:{value:+engraving}},
    vertexShader,fragmentShader:studio+/* glsl */`
    uniform vec3 tint;
    uniform float rough,onyx,letters;
    void main(){
       vec3 N=normalize(wn), V=normalize(cameraPosition-wp), R=reflect(-V,N);
       vec3 L=studio(R,rough);
       float a=atan(R.x,R.z)+.045*sin(time*.8);
       L*=.73;
       L+=.38*g(a-.87,.028)+.32*g(a+1.49,.018);
       float rim=pow(1.-sat(dot(N,V)),3.);
       L+=vec3(.42,.39,.39)*g(a+.18,.24);
       vec3 f=tint*(.135+.8*L+.12*smoothstep(-.4,.5,N.y));
       f+=vec3(.3,.26,.23)*pow(max(L.r-1.,0.),2.);
       if(onyx>.5){
          f=tint*(.26+.2*L)+L*vec3(.19,.178,.177)+.2*rim;
          f+=.055*g(a-.18,.16);
       }
       if(letters>.5){
          float glide=g(wp.x-.62*sin(.92*time),.175);
          float bevel=smoothstep(.35,.91,dot(N,V));
          f=mix(f,tint*(.87+.37*glide)+L*.18,bevel);
          f+=.15*glide;
       }
       gl_FragColor=vec4(f,1.);
    }`
  });
}

const palettes=[
  [[.094,.039,.159],[.62,.45,.87],[.94,.83,1.]],
  [[.168,.0,.022],[.951,.023,.088],[1.,.58,.44]],
  [[.154,.035,.005],[.94,.449,.025],[1.,.86,.48]]
];

// Back wall estimate in the bottle's local space. The optical path through the
// coloured volume changes with the view ray, including at the bevels and foot.
const glass = studio + /* glsl */`
uniform vec3 deep,light,flash,halfSize;
uniform mat4 modelMatrix;
uniform float height,kind,mirror;
float field(vec3 p) {
    vec3 b=halfSize;
    if(kind<.5) {
        vec3 q=p/b;
        return (length(q)-1.)*.61;
    }
    if(kind>1.5){
        float width=.805+.195*min(1.,p.y*.56+.5);
        vec3 q=abs(p)-vec3(b.x*width,b.y,b.z*width);
        return max(max(max(q.x,q.z),q.y),.707*(q.x+q.z+.245));
    }
    vec3 d=abs(p)-b+.175;
    return min(max(d.x,max(d.y,d.z)),0.)+length(max(d,0.))-.175;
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
    float foot=.13+.028*(1.-nv)+.009*cos(a*3.);
    float floorLine=foot+(kind<.5?.012:.087)*pow(u,7.);
    float ceiling=.914-.018*(1.-nv)-.045*pow(u,4.)+.008*cos(x*3.);
    float side=kind<.5?1.:kind<1.5?.889:.806*(.83+.18*level);
    
    
    float sx=mix(abs(lp.z/halfSize.z),abs(x),smoothstep(.0,.63,abs(n.z)));
    float lip=(side-sx)-.095*pow(abs(2.*level-1.),7.);
    if(kind<.5)lip=.32*nv-.044;
    float shell=min(lip,min((level-floorLine),ceiling-level)*1.6);
    float liquid=smoothstep(-.012,.013,shell);
    float wall=smoothstep(.05,.33,nv)*smoothstep(.15,.55,d);
    float pool=liquid*wall;
    float caustic=1.-smoothstep(.27,.91,facing);
    float depth=sat(d/(halfSize.z*2.35));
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
    juice+=light*(inside*.17+caustic*.20)*(.25+.75*kick);
    juice+=flash*max(vec3(0.),inside-1.25)*(.08+.45*caustic);
    // Dip tube seen through the refracted liquid, with a bright edge and a shadow.
    float tube=start.x+T.x*.57*halfSize.z/max(.25,abs(T.z))-.067*sq(1.-level);
    float tubeAmount=.19*smoothstep(.54,.91,abs(n.z))*band(level,.137,.97,.014);
    juice*=1.-tubeAmount*.37*g(tube+.005,.011);
    juice+=tubeAmount*.31*flash*g(tube-.009,.008);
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
    edge+=mix(light,vec3(1.),.78)*(.76*filament*lightwell+.88*fold);
    edge+=light*(.34+.3*cos(86.*shell+a*4.))*g(shell+.025,.05);
    vec3 color=mix(edge,juice,pool);
    color+=flash*pow(.5+.5*cos(shell*99.+1.45*cos(4.*x+focus)*sin(level*12.)+sin(9.*level)+.7*sin(a*8.)),7.)*g(shell-.014,.086)*(.2+.42*lightwell);
    color+=light*variation*g(.81*sx-.42*sin(4.*path)-.123,.042)*g(path-.15,.09)*.43;
    color+=flash*g(path-.043-.016*sq(x),.008)*(.24+.61*pow(variation,8.));
    color+=vec3(.88,.9,1.)*pow(abs(sin(a*22.+level*2.)),26.)*g(lip+.04,.065)*.68;
    color+=vec3(.95,.74,.66)*.69*g(lip-.011,.005)*g(level-.39,.25);
    color+=vec3(.85,.76,.9)*.26*g(sx-.812,.006)*g(level-.67,.33);
    color+=flash*.33*g(sx-.63,.014)*g(level-.85,.06);
    color+=flash*(.21*g(level-floorLine,.004)+.27*g(level-ceiling,.004))*wall;
    color+=light*g(level-floorLine-.026,.023)*(.17+.34*kick);
    color+=L*(.081+.48*grazing+.12*(1.-pool)+.12*(1.-nv));
    color+=vec3(.87,.84,.83)*pow(max(L-1.18,vec3(0.)),vec3(2.))*.24;
    color+=flash*(.49*g(nv-.15,.055)+.18*g(nv-.39,.06));
    color+=flash*.24*g(level-.005,.003);
    color += light*pool*(.16*g(x+.43,.42)*g(level-.71,.26)+.27*g(path-.074,.056)*g(x-.49,.27));
    color += flash*pool*(.38*g(lip-.062,.01)*g(level-.42,.092)+.25*g(lip-.022,.022)*g(level-.81,.074));
    color *= (kind<.5?.83:.94);
    color=min(color,vec3(.8))+.2*(1.-exp(-max(vec3(0.),color-.8)*5.));
    float opacity=1.;
    if(mirror>.5){
        opacity=.43*exp(-level*6.2) * (1.-smoothstep(.4,.96,level));
        color*=.81+.14*sin(wp.y*219.+wp.x*4.);
    }
    gl_FragColor=vec4(color,opacity);
}`;
export function crystal(kind,w,h,z,mirror=false){
  const [deep,light,flash]=palettes[kind];
  return new ShaderMaterial({
    vertexShader,fragmentShader:glass,transparent:mirror,depthWrite:!mirror,
    uniforms:{time:clock,kind:{value:kind},deep:{value:new Vector3(...deep)},light:{value:new Vector3(...light)},
      flash:{value:new Vector3(...flash)},mirror:{value:+mirror},
      height:{value:h},halfSize:{value:new Vector3(w,h/2,z)}}
  });
}
