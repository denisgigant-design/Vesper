import { Group, Mesh, BufferGeometry, Float32BufferAttribute, Vector3, ShapePath,
  ExtrudeGeometry, CylinderGeometry, SphereGeometry, LatheGeometry, Vector2,
  TubeGeometry, CatmullRomCurve3, OctahedronGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import glyphs from './glyphs.json';
import { metal, crystal } from './materials.js';

const TAU=Math.PI*2;
const {sin,cos,pow,abs}=Math;
const lacquer=metal([.079,.047,.061],.065,true);
const jet=metal([.02,.01,.015],.02,true);
const alloy=[[.91,.86,1.],[1.,.772,.405],[1.,.713,.333]];

// Radius and height samples form closed cross-sections. Rings run from the
// centre of the base up to the narrow neck. All measurements are in scene units.
const shapes=[
  {name:'Iris',w:1.04,z:.66,h:2.08,top:3.085,
    profile:[[0,.001],[0,.49],[.018,.54],[.06,.57],[.11,.575],
      ...Array.from({length:59},(_,i)=>{const a=-1.012+i*2.293/58;return [1.029+1.068*sin(a),cos(a)];}),
      [2.068,.26],[2.08,.24],[2.08,.001]]},
  {name:'Rose',w:.937,z:.584,h:2.242,top:3.28,
    profile:[[0,.001],[0,.85],[.014,.914],[.043,.958],[.094,.986],[.162,.996],
      [.21,1],[.29,1],[.8,1.002],[1.3,1.002],[1.94,1],[2.01,.997],
      [2.071,.985],[2.129,.956],[2.18,.899],[2.21,.82],[2.232,.68],[2.242,.34],[2.242,.001]]},
  {name:'Ambre',w:.846,z:.555,h:2.19,top:3.22,
    profile:[[0,.001],[0,.637],[.022,.711],[.055,.758],[.084,.769],[.155,.773],[.199,.776],
      [1.727,.99],[1.852,1],[1.89,.996],[1.925,.971],[2.123,.627],[2.16,.535],[2.184,.399],[2.19,.28],[2.19,.001]]}
];

function section(id,theta,y,r,s){
  if(id===2){
    // Hand-cut, stepped corners around an uninterrupted front panel.
    const corners=[[0,1],[.591,1],[.647,.968],[.737,.89],[.936,.638],[1,.477],[1,0]];
    const k=Math.round(theta/TAU*24)%24;
    let [x,z]=corners[k<=6?k:k<=12?12-k:k<=18?k-12:24-k];
    return new Vector3(x*(k>12?-1:1)*r*s.w,y,z*(k>6&&k<18?-1:1)*r*s.z);
  }
  let x=sin(theta),z=cos(theta),p=id?7.4:2;
  const f=pow(pow(abs(x),p)+pow(abs(z),p),-1/p);
  const grooves=id?0:.016*pow(abs(x),2.65)*cos(theta*36)*Math.min(1,y*6,r*2);
  return new Vector3(x*f*s.w*r*(1+grooves),y,z*f*s.z*r*(1+grooves));
}

function vessel(id,s){
  const seg=id===2?24:id===0?216:120, verts=[],normals=[],idx=[];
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
  if(id===2){geo=geo.toNonIndexed();geo.computeVertexNormals();}
  return geo;
}

function radius(s,y) {
  let i=s.profile.findIndex(([h])=>h>=y);
  if(i<1)return .001;
  const [a,p]=s.profile[i-1],[b,q]=s.profile[i];
  return p+(q-p)*(y-a)/(b-a);
}
function surface(id,x,y){
  const s=shapes[id],r=radius(s,y),p=id===1?7.4:2;
  return id===2?s.z*r:s.z*r*pow(Math.max(0,1-pow(abs(x/(s.w*r)),p)),1/p);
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
    const jewel=crystal(0,.586,.729,.48);
    const geo=turn([[.001,.008],[.3,.008],[.34,.091],[.59,.37],[.593,.423],
      [.392,.67],[.256,.736],[.001,.736]],12).scale(1,1,.81).toNonIndexed();
    geo.computeVertexNormals();
    batch(cap,jewel,[geo],'Iris • cut amethyst stopper');
    batch(cap,alloyMat,[cyl(.358,.04,.008,48),cyl(.353,.035,.048,48,.342),
      cyl(.595,.018,.382,12).rotateY(0).scale(1,1,.81),
      cyl(.264,.021,.73,12).scale(1,1,.81)],'Platinum settings');
  } else if(id===1){
    batch(cap,lacquer,[turn([[.008,.02],[.495,.02],[.534,.042],[.547,.068],[.548,.102],
      [.548,.682],[.544,.728],[.532,.753],[.516,.765],[.49,.77],[.008,.77]])],'Rose • onyx stopper');
    batch(cap,alloyMat,[cyl(.547,.041,.018),cyl(.551,.013,.087),cyl(.531,.014,.747),
      cyl(.353,.012,.766)],'Gold rim');
  } else {
    batch(cap,alloyMat,[cyl(.351,.036,.009),cyl(.288,.072,.036),
      new SphereGeometry(.407,96,60).translate(0,.409,0),
      cyl(.414,.057,.381),...fluting(.412,.385,.049,100,.006)],'Ambre • gilded sphere');
    batch(cap,lacquer,[cyl(.405,.013,.357),cyl(.405,.013,.451),cyl(.313,.026,.057)],'Enamel inlay');
  }
  return base;
}

export function buildFlacon(id){
  const s=shapes[id],group=new Group(),cap=new Group();
  group.name=s.name;cap.name=s.name+' removable cap';
  const geom=vessel(id,s);
  const body=new Mesh(geom,crystal(id,s.w,s.h,s.z));
  body.name=s.name+' • crystal';
  const mirror=new Mesh(geom,crystal(id,s.w,s.h,s.z,true));
  mirror.scale.y=-1;mirror.renderOrder=1;mirror.name='Reflection';
  group.add(body,cap,mirror);
  const rest=hardware(id,s,group,cap,metal(alloy[id]));
  batch(group,metal(alloy[id],.1,false,true),[
    ...insignia(id,[1.437,1.55,1.45][id]),
    word(id,'VESPER',[1.083,1.077,.887][id],[.946,1.041,.953][id],132),
    word(id,s.name.toUpperCase(),[.438,.508,.566][id],[.678,.736,.685][id],221)
  ],s.name+' • raised hallmark');
  return {id,s,group,mirror,cap,body,rest,lift:0,angle:0,spin:0,peak:0,opened:false};
}
