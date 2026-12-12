import { Group, Mesh, BufferGeometry, Float32BufferAttribute, Vector3, ShapePath,
  ExtrudeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, LatheGeometry, Vector2,
  TubeGeometry, CatmullRomCurve3, OctahedronGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import glyphs from './glyphs.json';
import { metal, crystal, gem } from './materials.js';

const TAU=Math.PI*2;
const {sin,cos,pow,abs}=Math;
const jet=metal([.02,.01,.015],.02,true);
const alloy=[[.91,.86,1.],[1.,.772,.405],[1.,.713,.333]];

// Radius and height samples form closed cross-sections. Rings run from the
// centre of the base up to the narrow neck. All measurements are in scene units.
const shapes=[
  // A whorl of violet glass that gathers into a deliberately off-axis shoulder.
  {name:'Iris',w:1.027,z:.709,h:2.087,
    profile:[[0,.001],[0,.49],[.022,.542],[.052,.56],[.092,.576],[.12,.582],
      [.161,.632],[.237,.739],[.336,.843],[.478,.933],[.652,.986],[.788,1],[.945,.991],
      [1.124,.946],[1.315,.866],[1.493,.749],[1.684,.571],[1.814,.451],[1.921,.367],
      [1.977,.34],[2.033,.329],[2.087,.32],[2.087,.001]]},
  // Rose: a fan-shaped ruby decanter with a scalloped shoulder and heavy plinth.
  {name:'Rose',w:1.04,z:.602,h:2.16,
    profile:[[0,.001],[0,.58],[.016,.656],[.048,.686],[.092,.689],[.119,.676],[.153,.64],
      [.189,.625],[.225,.63],[.34,.66],[.63,.756],[1.04,.89],[1.369,.975],[1.514,.999],
      [1.617,1],[1.713,.979],[1.812,.925],[1.891,.852],[1.956,.749],[2.015,.605],
      [2.068,.43],[2.098,.361],[2.135,.327],[2.16,.325],[2.16,.001]]},
  // Ambre: a cylindrical column, a stepped heel and a cut crystal shoulder.
  {name:'Ambre',w:.767,z:.699,h:2.341,
    profile:[[0,.001],[0,.797],[.014,.875],[.043,.927],[.078,.957],[.125,.969],
      [.166,.956],[.187,.945],[.213,.95],[.257,.99],[.313,1],[.515,1],[1.565,1],[1.953,1],
      [2.015,.993],[2.065,.97],[2.107,.929],[2.248,.625],[2.283,.535],[2.307,.46],[2.341,.42],[2.341,.001]]}
];

function offset(id,y){return id===0 ? -.103*sin(Math.PI*y/2.087)*sin(2.8*y+.7) : 0;}
function section(id,theta,y,r,s){
  const x=sin(theta),z=cos(theta),p=[2,3.55,2.25][id];
  const f=pow(pow(abs(x),p)+pow(abs(z),p),-1/p);
  const amplitude=[.039,.021,.011][id],cuts=[14,28,40][id];
  // Leave one smooth cartouche at the front for the raised type.
  const sides=id===0?Math.min(1,Math.max(0,(abs(x)-.54)*3)):id===1?
    Math.min(1,Math.max(0,(abs(x)-.54)*3.1)) :
    Math.max(Math.min(1,Math.max(0,(abs(x)-.657)*4.3)), Math.min(1,Math.max(0,(abs(y-1.19)-.671)*4.9)));
  const grooves=amplitude*sides*cos(theta*cuts+(id===0?y*4.4:0))*Math.min(1,y*5,r*1.35);
  return new Vector3(x*f*s.w*r*(1+grooves)+offset(id,y),y,z*f*s.z*r*(1+grooves));
}

function vessel(id,s){
  const seg=[216,224,288][id], verts=[],normals=[],idx=[];
  const rows=s.profile.map(([y,r])=>Array.from({length:seg},(_,k)=>section(id,k*TAU/seg,y,r,s)));
  for(let j=0;j<rows.length;j++){
    for(let i=0;i<seg;i++){
      const lo=rows[Math.max(0,j-1)],hi=rows[Math.min(j+1,rows.length-1)];
      const l=(i+seg-1)%seg,r=(i+1)%seg;
      const n=rows[j][r].clone().sub(rows[j][l]).cross(hi[i].clone().sub(lo[i])).normalize();
      verts.push(...rows[j][i].toArray());
      normals.push(...n.toArray());
      if(j+1<rows.length){
        let a=j*seg+i,b=j*seg+r;
        idx.push(a,b,b+seg,a,b+seg,a+seg);
      }
    }
  }
  let geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(verts,3));
  geo.setAttribute('normal',new Float32BufferAttribute(normals,3));
  geo.setIndex(idx);
  return geo;
}

function radius(s,y) {
  let i=s.profile.findIndex(([h])=>h>=y);
  if(i<1)return .001;
  const [a,p]=s.profile[i-1],[b,q]=s.profile[i];
  return p+(q-p)*(y-a)/(b-a);
}
function surface(id,x,y){
  const s=shapes[id],r=radius(s,y),p=[2,3.55,2.25][id];
  return s.z*r*pow(Math.max(0,1-pow(abs((x-offset(id,y))/(s.w*r)),p)),1/p);
}

// Lettering is extruded, bevelled and conformed to each curved glass face.
function word(id,word,width,baseline,track){
  let offset=0;
  let paths=[];
  for(const ch of word){
    const [advance,commands]=glyphs[ch],path=new ShapePath();
    for(const [op,x,y,x2,y2,x3,y3] of commands){
      if(op==='m')path.moveTo(offset+x,y);
      if(op==='l')path.lineTo(offset+x,y);
      if(op==='c')path.bezierCurveTo(offset+x,y,offset+x2,y2,offset+x3,y3);
      if(op==='q')path.quadraticCurveTo(offset+x,y,offset+x2,y2);
      if(op==='z')path.currentPath.closePath();
    }
    paths.push(...path.toShapes(false));
    offset+=advance+track;
  }
  const g=new ExtrudeGeometry(paths,{depth:30,bevelSegments:1,bevelSize:6,bevelThickness:7,curveSegments:4});
  const k=width/(offset-track);
  g.scale(k,k,k).translate(-width*.5,baseline,.006);
  const position=g.attributes.position;
  for(let i=0;i<position.count;i++){
    position.setZ(i,position.getZ(i)+surface(id,position.getX(i),position.getY(i)));
  }
  g.computeVertexNormals();
  return g;
}

function insignia(id,y0){
  const result=[];
  const petals=[6,5,12][id];
  const xyz=(x,y)=>new Vector3(x,y+y0,surface(id,x,y+y0)+.017);
  const curve=(path,r)=>result.push(new TubeGeometry(new CatmullRomCurve3(path),path.length*2,r,6,false));
  for(let j=0;j<petals;j++){
    const a=TAU*j/petals,pts=[];
    const h=id===2?(j%2?.162:.226):id===0?.213:.181;
    for(let k=0;k<=18;k++){
      let t=k/18*TAU;
      let u=h*(.5-.5*cos(t)),v=(id===2?.023:.067)*sin(t);
      if(id===1){u+=.026*sin(t*2);v+=u*.35;}
      if(id===0){v*=.84+.32*cos(t);u*=1.13;}
      const x=u*sin(a)+v*cos(a),y=u*cos(a)-v*sin(a);
      pts.push(xyz(x,y));
    }
    curve(pts,.0075);
  }
  for(const r of id===1?[.062,.224]:[.052]){
    curve(Array.from({length:33},(_,i)=>xyz(r*sin(i*TAU/32),r*cos(i*TAU/32))),.0065);
  }
  result.push(new OctahedronGeometry(.042).translate(...xyz(0,0).toArray()));
  return result;
}

function batch(group,mat,geos,name){
  const list=geos.map(g=>{
    const v=g.index?g.toNonIndexed():g;
    v.deleteAttribute('uv');
    return v;
  });
  const mesh=new Mesh(list.length===1?list[0]:mergeGeometries(list),mat);
  mesh.name=name; group.add(mesh);return mesh;
}

const cyl=(r,h,y,count=80,rBottom=r)=>new CylinderGeometry(r,rBottom,h,count).translate(0,y+h/2,0);
const turn=(points,count=96)=>new LatheGeometry(points.map(p=>new Vector2(...p)),count);
function fluting(r,y,h,count,thickness){
  return Array.from({length:count},(_,i)=>cyl(thickness,h,y,6).translate(r*sin(i*TAU/count),0,r*cos(i*TAU/count)));
}
function hardware(id,s,assembly,cap,alloyMat){
  const y=s.h;
  const base=y+.253;
  const setting=metal(alloy[id],.07,false,false,true);
  const polish=metal([.071,.048,.053],.063,true,false,true);
  cap.position.y=base;
  batch(assembly,alloyMat,[
    turn([[.01,y-.034],[.325,y-.034],[.335,y+.016],[.331,y+.037],[.3,y+.049],[.286,y+.054],
      [.286,y+.206],[.294,y+.213],[.295,y+.238],[.284,y+.252],[.185,y+.253],
      [.184,y+.295],[.15,y+.31],[.15,y+.45],[.143,y+.463],[.005,y+.464]]),
    ...fluting(.286,y+.066,.133,76,.009),
    new CylinderGeometry(.044,.045,.02,32).rotateX(Math.PI/2).translate(0,y+.397,.148)
  ],s.name+' • collar and atomiser');
  batch(assembly,jet,[cyl(.294,.009,y+.204),cyl(.16,.016,y+.302),
    new CylinderGeometry(.022,.022,.021,24).rotateX(Math.PI/2).translate(0,y+.397,.155)],'Nozzle');
  if(id===0){
    // A pear-cut amethyst mounted in crossing open platinum orbits.
    const jewel=turn([[.001,.224],[.118,.307],[.153,.401],[.156,.446],[.113,.54],
      [.013,.711],[.001,.719]],9).scale(1,1,.77).toNonIndexed();
    jewel.computeVertexNormals();
    batch(cap,gem(0),[jewel],'Iris • suspended amethyst');
    const orbit=(rx,ry,r,angle,twist)=>new TorusGeometry(1,r,10,96)
      .scale(rx,ry,ry).rotateY(twist).rotateZ(angle).translate(0,.468,0);
    batch(cap,setting,[
      cyl(.334,.042,.006),cyl(.298,.047,.046,72,.331),cyl(.227,.061,.092,72,.296),
      cyl(.056,.116,.135,24,.096),cyl(.023,.11,.678,24),
      orbit(.451,.354,.112,.44,0),orbit(.492,.283,.057,-.443,.38),
      orbit(.468,.372,.026,.44,0),cyl(.158,.016,.411,9).scale(1,1,.77)
    ],'Iris • platinum orbits');
    batch(cap,polish,[cyl(.323,.012,.051)],'Violet enamel');
    batch(assembly,alloyMat,[cyl(.586,.021,.088,96).scale(1,1,.694)],'Platinum foot');
  } else if(id===1){
    // A wide, step-cut pink sapphire, supported on a fluted rosette.
    const points=[];
    const cuts=[[.002,.066,0],[.322,.091,0],[.533,.242,1],[.729,.437,0],
      [.743,.482,0],[.743,.523,0],[.694,.565,0],[.57,.685,1],[.421,.727,0],[.002,.727,0]];
    const facet=(index,i)=>{
      const [radius,y,shift]=cuts[index],theta=TAU*(i+.5*shift)/12;
      return [radius*sin(theta),y,radius*.61*cos(theta)];
    };
    for(let j=0;j<cuts.length-1;j++){
      for(let i=0;i<12;i++){
        const a=facet(j,i),b=facet(j,i+1),c=facet(j+1,i+1),d=facet(j+1,i);
        if(cuts[j+1][2]>cuts[j][2])points.push(...a,...b,...d,...d,...b,...c);
        else points.push(...a,...b,...c,...a,...c,...d);
      }
    }
    const steps=new BufferGeometry();
    steps.setAttribute('position',new Float32BufferAttribute(points,3));
    steps.computeVertexNormals();
    batch(cap,gem(1),[steps],'Rose • step-cut ruby crown');
    batch(cap,setting,[cyl(.365,.048,.009),cyl(.345,.08,.056),...fluting(.345,.058,.077,54,.01),
      cyl(.758,.027,.483,12).scale(1,1,.612),cyl(.744,.014,.447,12).scale(1,1,.612),
      cyl(.431,.015,.721,12).scale(1,1,.617)],'Rose gold girdle');
    batch(cap,polish,[cyl(.326,.015,.045)],'Enamel inlay');
    batch(assembly,alloyMat,[cyl(.714,.019,.106,80).scale(1,1,.606)],'Fine gold foot');
  } else {
    // Layered onyx and polished brass with vertically reeded gold corners.
    const block=(w,h,z,r,y)=>new RoundedBoxGeometry(w,h,z,4,r).translate(0,y,0);
    const brass=[cyl(.411,.06,.008),block(1.188,.06,.779,.028,.104),block(1.19,.028,.78,.013,.162),
      block(1.19,.023,.78,.011,.582),block(1.182,.043,.773,.021,.644),
      new CylinderGeometry(.138,.138,.025,64).rotateX(Math.PI/2).translate(0,.37,.391)];
    for(const sign of [-1,1]) for(let k=0;k<7;k++){
      brass.push(cyl(.011,.397,.176,8).translate(sign*(.323+.026*k),0,.39));
    }
    batch(cap,setting,brass,'Ambre • reeded brass mounts');
    batch(cap,polish,[block(1.181,.528,.778,.075,.366),block(1.113,.037,.73,.015,.666),
      new CylinderGeometry(.113,.113,.024,48).rotateX(Math.PI/2).translate(0,.37,.405)],'Polished obsidian');
    const star=insignia(2,1.45).map(g=>g.translate(0,-1.45,-s.z).scale(.395,.395,.15).translate(0,.37,.426));
    batch(cap,setting,star,'Sun seal');
    batch(assembly,alloyMat,[cyl(.746,.023,.126,96).scale(1,1,.923)],'Gold rim');
  }
  // Hollow dark underside and inset gold receiver are exposed as the lid rises.
  batch(cap,jet,[cyl(.285,.012,-.001)],'Cap liner');
  batch(cap,setting,[turn([[.157,.012],[.157,-.012],[.184,-.012],[.184,.011]])],'Atomiser recess');
  return base;
}

export function buildFlacon(id){
  const s=shapes[id],group=new Group(),cap=new Group();
  group.name=s.name;cap.name=s.name+' removable cap';
  const geom=vessel(id,s);
  const body=new Mesh(geom,crystal(id,s.w,s.h,s.z));
  // A physical tube is enclosed by the bottle. The crystal shader traces
  // this same bent centreline through the liquid to correct its apparent depth.
  const path=Array.from({length:25},(_,i)=>{
    const u=i/24;return new Vector3(.224*u*u,s.h*(1-u*.873),-.072*u*u);
  });
  const stem=new Mesh(new TubeGeometry(new CatmullRomCurve3(path),32,.015,8,false),
    metal([.77,.71,.67],.35));
  stem.name='Atomiser • dip tube';group.add(stem);
  body.name=s.name+' • crystal';
  const mirror=new Mesh(geom,crystal(id,s.w,s.h,s.z,true));
  mirror.scale.y=-1;mirror.renderOrder=1;mirror.name='Reflection';
  group.add(body,cap,mirror);
  const rest=hardware(id,s,group,cap,metal(alloy[id]));
  batch(group,metal(alloy[id],.1,false,true),[
    ...insignia(id,[1.321,1.484,1.579][id]),
    word(id,'VESPER',[1.022,1.054,.949][id],[.856,1.004,1.072][id],132),
    word(id,s.name.toUpperCase(),[.438,.508,.566][id],[.575,.719,.797][id],221)
  ],s.name+' • raised hallmark');
  return {id,s,group,mirror,cap,body,rest,lift:0,angle:0,spin:0,peak:0,opened:false};
}
