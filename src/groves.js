import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

const palettes = {
  pine:   [0x0a3031,0x287068,0x758c47],
  willow: [0x305736,0x75a448,0xb2ce64],
  maple:  [0x7d1c25,0xd83c18,0xfa862d],
  gold:   [0x965119,0xec9f20,0xffdc54],
  bloom:  [0x9c3d58,0xeb8499,0xffddc6],
};
const point = (x,y,z) => new Vector3(x,y,z);
const polar = (a,r,y) => point(r*Math.cos(a),y,r*Math.sin(a));
const tau = 2*Math.PI;

// Standalone, Y-up and rooted at the origin. Each species has one deterministic
// branching pattern so transforms can reuse the same indexed mesh in glTF.
export function treeGeometry(kind) {
  if (typeof kind !== 'string' || !Object.hasOwn(palettes,kind)) throw new RangeError('Unknown tree species');
  const [shade,mid,tip] = palettes[kind].map(c=>new Color(c));
  const bark = new Color(kind==='willow' ? 0x66533f : 0x4b312a);
  const pine = kind==='pine', willow = kind==='willow', gold = kind==='gold';
  let seed = palettes[kind][1];
  function rnd() {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  const positions=[],colors=[],indices=[];
  function vertex(p,color,light=1) {
    positions.push(p.x,p.y,p.z);
    colors.push(...color.toArray().map(c=>Math.min(1,c*light)));
    return positions.length/3-1;
  }
  function ring(count,fn) {
    return Array.from({length:count},(_,i)=>fn(tau*i/count,i));
  }
  function join(low,high) {
    for(let i=0;i<low.length;i++) {
      const j=(i+1)%low.length;
      indices.push(low[i],high[i],high[j],low[i],high[j],low[j]);
    }
  }
  function cap(row,center,top) {
    for(let i=0;i<row.length;i++) {
      const j=(i+1)%row.length;
      indices.push(center,row[top?j:i],row[top?i:j]);
    }
  }
  // Transport the first radial direction along the axis at each joint.
  function branch(path,radii,count) {
    let u=point(1,0,0),prev;
    for(const [k,p] of path.entries()) {
      const last=k===path.length-1;
      const axis=k===0 ? point(0,1,0) : path[last?k:k+1].clone().sub(path[k-1]).normalize();
      const v=u.clone().cross(axis).normalize();
      u=axis.clone().cross(v).normalize();
      const r=radii[k];
      const row=ring(count,a=>vertex(p.clone().addScaledVector(u,r*Math.cos(a))
        .addScaledVector(v,r*Math.sin(a)),bark,.71+rnd()*.49));
      if(prev) join(prev,row);
      else cap(row,vertex(p,bark),false);
      if(last) cap(row,vertex(p,bark),true);
      prev=row;
    }
  }
  // Offset layer centres and alternate the rim heights to break up the skyline.
  function crown(center,w,h,d,angle,sides,tint) {
    const along=polar(angle,1,0),across=polar(angle+Math.PI/2,1,0);
    const bottom=vertex(center.clone().add(point(0,-h*.69,0)),shade,tint);
    const phase=rnd()*tau;
    const layers=[[-.26,.93,shade.clone().lerp(mid,.39)],[.38,.79,mid.clone().lerp(tip,.21)]];
    let prev;
    for(const [y,r,color] of layers) {
      const row=ring(sides,(a,i)=>{
        const span=(.78+.43*rnd())*r;
        const p=center.clone()
          .addScaledVector(along,w*(Math.cos(a+phase)*span+.13*y))
          .addScaledVector(across,d*Math.sin(a+phase)*span);
        p.y+=h*(y+(i%2?.12:-.09)+.28*(rnd()-.5));
        return vertex(p,color,tint*(.82+.27*rnd()));
      });
      if(prev) join(prev,row);
      else cap(row,bottom,false);
      prev=row;
    }
    cap(prev,vertex(center.clone().add(point(.18*w,h,0)),mid.clone().lerp(tip,.66),tint),true);
  }
  function frond(origin,a) {
    const start=origin.clone().add(polar(a,.13,.04));
    const length=1.51+2.31*rnd();
    const drift=polar(a,.21+ .34*rnd(),0);
    const first=vertex(start,mid);
    const belt=ring(4,t=>vertex(start.clone().add(drift).add(polar(t,.12,-.31*length)),mid));
    const end=vertex(start.clone().addScaledVector(drift,1.38).add(point(.14,-length,.08)),tip);
    cap(belt,first,true);
    cap(belt,end,false);
  }

  const spine = pine
    ? [[0,0,0],[-.12,1.28,.11],[.56,2.34,.06],[.38,3.13,.04],[-.44,4.27,-.16],
        [-.38,5.29,-.21],[.35,6.42,-.13],[.31,7.01,0]]
    : [[0,0,0],[.09,1.24,-.07],[-.24,2.25,-.08],[-.06,3.19,.11],[.26,4.16,.08],
        [.24,5.06,-.13],[-.1,5.73,-.13],[.03,6.27,-.07]];
  const trunk=spine.map(coords=>point(...coords));
  branch(trunk,[.386,.243,.21,.172,.139,.094,.076,.049],7);
  const count=pine ? 7 : willow ? 6 : 8;
  for(let i=0;i<count;i++) {
    const t=i/(count-1);
    const a=i*2.399+.27*rnd();
    const base=trunk[2+Math.floor(4.6*t)];
    const reach=(pine?1.83:1.53)*(1-t*(gold?.53:.31))+.22*rnd();
    const h=pine ? 2.96+3.65*t : (willow?5.32:4.36)+(willow?.58:1.65)*t+.28*rnd();
    const end=polar(a,reach,h);
    const knot=base.clone().lerp(end,.57).add(polar(a+.58,.35,pine?-.25:.11));
    branch([base,knot,end],[.099,.067,.027],4);
    const tint=.83+.23*t;
    if(willow) {
      crown(end,1.02,1.03,1.06,a,8,tint);
      for(let k=0;k<9;k++) {
        const b=a+(k-4)*.51;
        frond(end.clone().add(polar(b,.43+rnd()*.34,.16*rnd())),b);
      }
    } else {
      const radius=gold ? .91 : 1.06;
      const thick=pine ? .53 : gold ? 1.26 : .973;
      crown(end,radius,thick,1.09,a,8,tint);
      for(const sign of [-1,1]) {
        const tuft=end.clone().add(polar(a+sign*1.49,.72,.37*rnd()-.29));
        crown(tuft,.67,thick*.71,.59,a+sign*.64,6,tint*(.82+.23*rnd()));
      }
    }
  }
  const top=trunk.at(-1);
  crown(top,1.32,pine?.63:1.19,1.13,0,9,1.08);
  crown(top.clone().add(point(-.93,-.34,.34)),.82,.62,.86,1,6,.93);
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
