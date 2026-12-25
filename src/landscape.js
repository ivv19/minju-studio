import { BufferGeometry, Float32BufferAttribute, Color, MathUtils } from 'three';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';

const noise = new ImprovedNoise();
const { sin, cos, abs, hypot, PI } = Math;
const { smoothstep, clamp, lerp } = MathUtils;
const color = hex => new Color(hex);

// Meshes are generated directly in glTF space. u runs east, v runs north.
function surface(nx, ny, sample) {
  const pos = [], colors = [], indices = [];
  for (let j=0;j<=ny;j++) for (let i=0;i<=nx;i++) {
    const [x,y,z,c] = sample(i/nx,j/ny,i,j);
    pos.push(x,z,-y);
    colors.push(c.r,c.g,c.b);
    if (i && j) {
      const k = j*(nx+1)+i;
      indices.push(k-nx-2,k-nx-1,k, k-nx-2,k,k-1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(pos,3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildLandscape(plan, add) {
  const { north, south, seed, dry, legend, sea, deep } = plan;
  function mesh(name, geometry, material = 'town_nature_land') {
    add({geometry, material, name},'terrain_' + name);
  }
  function n(x,y,d) { return noise.noise(x/d, y/d, seed*.129); }
  function height(x,y) {
    const back = y - Math.max(26,deep+9);
    const rim = Math.max(back, (abs(x)-59)*.84, south(x)-y-17);
    if (rim <= 0) return -.063;
    const layers = smoothstep(rim,0,37);
    const far = smoothstep(back,5,57);
    const ridge = .65*n(x,y,27) + .28*n(x,y,12) + .13*n(x,y,5.7) + .044*n(x,y,2);
    const peak = Math.pow(1-abs(n(x+43,y-2,24)),3);
    let z = layers*(6 + ridge*21 + peak*5) + far*(10+13*peak+ridge*27);
    // Valleys divide the distant skyline into asymmetric groups.
    z *= .54 + .46 * smoothstep(abs(x + 5 - 14*sin(seed+y*.028)),0,32);
    if (dry) z = .32*z + .45*(Math.floor(z/3)*3);
    if (y < south(x)) z *= .18;
    if (legend) z *= 1.42;
    return Math.max(-.063,z-.063);
  }
  function ground(x, y) {
    const h = height(x,y);
    const grain = n(x,y,3) + .35*n(x,y,1.1);
    const g = clamp(.48+grain*.37+n(x,y,13)*.48,0,1);
    const light = dry ? 0xd7aa69 : legend ? 0x9da956 : 0x9b9e58;
    const dark = dry ? 0x936537 : legend ? 0x286953 : 0x465d36;
    const c = color(dark).lerp(color(light),g);
    const rise = smoothstep(h+grain*3,1,26);
    c.lerp(color(dry ? 0xca8950 : legend ? 0x206b7c : 0x284c48),rise);
    const slope = hypot(height(x+1,y)-h,height(x,y+1)-h);
    c.lerp(color(dry ? 0xf1c181 : legend ? 0x52a7a1 : 0x8c8980),smoothstep(slope,1,5)*.8);
    c.multiplyScalar(.88 + .24*grain);
    return [x,y,h,c];
  }
  const across = u => 228*u - 114;
  for (const side of [1,-1]) {
    const bank = side === 1 ? north : south;
    const edge = side === 1 ? 120 : -plan.shore-plan.width-54;
    mesh(side===1?'mountain_range':'foothills',surface(210,side===1?128:52,(u,v)=>{
      const x = across(u);
      return ground(x,lerp(bank(x),edge,side===1?v:1-v));
    }),'town_terrain_hills');
    mesh(side===1?'quay_wall':'far_wall',surface(210,1,(u,v)=>{
      const x=across(u);
      return [x,bank(x),lerp(-1.9,-.04,v),color(dry ? 0xbf8d56 : 0x706b57).multiplyScalar(.37+v*.65)];
    }),'stone_quay');
    // A promenade, coping and narrow stone curb follow the bends of each bank.
    const strip = (name,start,end,z,mat,tone) => mesh(name+(side===1?'_north':'_south'),surface(210,1,(u,v)=>{
      const x=across(u);
      return [x,bank(x)+side*lerp(start,end,v),z,color(tone)];
    }),mat);
    strip('towpath',0,side===1?3.6:3,-.028,'stone_towpath',dry?0xd59f70:0xa9987b);
    strip('coping',-.05,.32,.008,'stone_river_edge',0xc5c0aa);
    strip('border',2.75,2.9,-.009,'town_nature_land',0xded1ac);
  }
  const water = dry ? [0x618479,0xa5ad76] : sea ? [0x156576,0x5bb3a4] :
    legend ? [0x046475,0x40c4ad] : [0x195e60,0x599991];
  mesh('river',surface(340,68,(u,v)=>{
    const x=across(u), y=lerp(south(x)-.11,north(x)+.11,v);
    const flow = n(x,y*3,5) + n(x,y*5,1.6)*.24;
    const c = color(water[0]).lerp(color(water[1]),clamp(.5+.45*n(x,y,13)+.32*flow,0,1));
    c.multiplyScalar(.45+.55*smoothstep(Math.min(v,1-v),0,.15));
    return [x,y,-1.05+.045*flow,c];
  }),'town_nature_water');
  // A second bed sits below the water so side views do not have an open channel.
  mesh('riverbed',surface(210,1,(u,v)=>{
    const x=across(u);
    return [x,lerp(south(x),north(x),v),-1.88,color(0x284540)];
  }));
  return {height,mesh};
}

export function floatingCrag(mesh,x,y,level,radius,index) {
  const label = 'isle_'+index;
  const phase = index * 1.849;
  function cliff(u,t) {
    const a=2*PI*u;
    const fold = .13*sin(7*a+phase)+.064*cos(13*a-2*t)+.035*sin(26*a+t);
    const r=radius*(1+fold)*(.025+Math.pow(t,.57)*.94 + .045*sin(20*t));
    return [x+cos(a)*r,y+sin(a)*r,level-(1-t)*radius*1.53,
      color(0x193649).lerp(color(0x33817c),t).lerp(color(0x8baf54),smoothstep(t,.87,1)).multiplyScalar(1+fold)];
  }
  mesh(label,surface(80,20,cliff),'town_terrain_jade');
  mesh(label+'_crown',surface(80,1,(u,t)=>{
    const p=cliff(u,1);
    return [lerp(x,p[0],.0001+.9999*t),lerp(y,p[1],.0001+.9999*t),level,color(0x819d4e)];
  }));
  for (let i=0;i<3;i++) mesh(label+'_gold_'+i,surface(80,1,(u,t)=>{
    const p=cliff(u,.54+.11*i+.012*t+.018*sin(PI*10*u));
    return [x+(p[0]-x)*1.025,y+(p[1]-y)*1.025,p[2],color(0xffbb49)];
  }),'town_nature_gold');
  for (let i=0;i<(index===1?4:0);i++) {
    const [sx,sy]=cliff(.752+i*.011,1);
    mesh(label+'_fall_'+i,surface(3,36,(u,t)=>{
      const a = 1.6*Math.sqrt(t);
      return [sx+(u-.5)*(.39+.13*i)+.18*sin(t*11+i)+.65*t*t,
        sy-a+.12*cos(40*t+i),lerp(level+.06,-1.07,t),
        color(0x85cbcf).lerp(color(0xf1faf0),.5+.48*sin(i+31*t+u*7))];
    }),'town_nature_falls');
  }
}
