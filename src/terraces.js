import { BufferGeometry, Float32BufferAttribute, Color, MathUtils } from 'three';

const { sin, PI } = Math;
const { lerp } = MathUtils;

// Coordinates are measured outwards from the south bank. Reserve a strip for
// the towpath, keep the side plots behind the houses and leave both bridge exits open.
export function addFields(plan, add, mesh) {
  const { key, south, seed, dry, legend } = plan;
  const roads = [plan.bridge];
  if (key === 'market') roads.unshift(-39);
  if (key === 'village') roads.push(35);
  const homes = [-47,-34,-21,23,36,49].map(x=>({
    x, rear: Math.min(south(x-4),south(x+4),south(x))-11,
  }));
  // On steep bends the back of a dwelling can project beyond the nominal
  // 13-metre margin. Stop planting if the remaining strip is too narrow.
  const setback = x => homes.reduce((d,h)=>Math.abs(x-h.x)<4.5
    ? Math.max(d,south(x)-h.rear) : d, 13.48+.24*sin(x*.31+seed));
  const palette = dry ? [0x9b8238,0xd5a64d,0xc19a44,0xa5a053,0xc5843e] :
    legend ? [0x35825c,0xb7b348,0x568f50,0xe4b654,0x6d9d5c] :
    [0x739044,0xc8ac43,0x91a847,0xd3b859,0x6f984e];
  const soil = new Color(dry ? 0x957042 : 0x6d7139);
  const berm = new Color(dry ? 0xe2b674 : 0xb4a864);
  const positions = [], colors = [], indices = [];
  let serial = 0;

  function plot(left, right, start, end, near) {
    const span = right - left;
    const id = ++serial;
    const tint = new Color(palette[(seed + 3*id) % palette.length]);
    const count = Math.max(4,Math.ceil(span/1.05));
    // Two narrow, raised shoulders surround the ripening rows.
    function profile(t, step) {
      if (t === 0 || t === 1) return [-.044, soil];
      const edge = Math.min(t,1-t);
      if (edge < step*1.2) return [.08, berm];
      return [-.023,tint];
    }
    const rows = near ? Math.round((end-start)*21) : 6;
    const edge = .148/(near ? 11.6*(end-start) : 3.1);
    const tracks = [0, edge, 1.5*edge];
    for (let i=0;i<rows;i++) {
      tracks.push(lerp(1.5*edge,1-1.5*edge,(i+.43)/rows),lerp(1.5*edge,1-1.5*edge,(i+1)/rows));
    }
    tracks.push(1-edge,1);
    const trim = .132/span;
    const across = [0,trim,...Array.from({length:count+1},(_,i)=>lerp(1.6*trim,1-1.6*trim,i/count)),1-trim,1];
    const stride = across.length;
    for (const [j,v] of tracks.entries()) {
      const t = lerp(start,end,v);
      for (const [i,u] of across.entries()) {
        // Wavy dividers meet exactly where two plots share a boundary.
        const px = lerp(left,right,u);
        const x = near ? px + .39*sin(t*4.4+seed+.21*px)*sin(t*PI) : px;
        const bank = near ? 4.33+.25*sin(x*.42+seed) : setback(x);
        const back = 15.92+.39*sin(x*.36+seed*.13);
        const offset = lerp(bank,back,t) + (near ? .48 : .16)*sin(x*.34+seed+4*t)*sin(t*PI);
        const y = south(x) - offset;
        const [h,c] = Math.min(u,1-u)/trim < Math.min(v,1-v)/edge ? profile(u,trim) : profile(v,edge);
        const mound = c===tint && j%2;
        const light = (.95+.085*sin(x*1.1+y*1.65)+.047*sin(y*.32+id+x*.81)) *
          (c===tint ? mound ? 1.18 : .70 : 1);
        positions.push(x,h+(mound ? .094 : 0),-y);
        colors.push(c.r*light,c.g*light,c.b*light);
        if (i && j) {
          const k = positions.length/3 - 1;
          indices.push(k-stride-1,k,k-stride, k-stride-1,k-1,k);
        }
      }
    }
  }

  function band(left,right,near) {
    if (right-left < 3) return;
    const levels = near ? [0,.292,.677,1] : [0,1];
    for (let j=1;j<levels.length;j++) {
      const count = Math.max(1,Math.round((right-left)/(near ? 7.5+j : 11.2)));
      let a = left;
      for (let i=1;i<=count;i++) {
        const b = i===count ? right : lerp(left,right,i/count) + 1.43*sin(seed+i*1.71+j*3.5);
        plot(a,b,levels[j-1],levels[j],near);
        a = b;
      }
    }
  }

  const gaps = roads.map(x=>[x-2.8,x+2.8]);
  for (let x=-55;x<=55;x+=.25) {
    if (setback(x)>14.54) gaps.push([x-.85,x+.85]);
  }
  gaps.sort((a,b)=>a[0]-b[0]);
  for (const [from,to,near] of [[-55,-18.12,false],[-16.72,18.76,true],[20.08,55,false]]) {
    let start = from;
    for (const [a,b] of gaps) {
      band(start,Math.min(to,a),near);
      start = Math.max(start,b);
    }
    band(start,to,near);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh('fields',geometry,'town_nature_fields');
}
