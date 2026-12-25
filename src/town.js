import { BoxGeometry } from 'three';
import { townPlan } from './town-layout.js';
import { townBuilding } from './town-buildings.js';
import { waterfront } from './waterfront.js';
import { buildPavilionScript } from './pavilion.js';
import { buildLandscape, floatingCrag } from './landscape.js';
import { treeGeometry } from './groves.js';
import { buildPieceScript } from './furnishings.js';
import { addFields } from './terraces.js';

const templates = new Map();
function reusable(key, make) {
  if (!templates.has(key)) templates.set(key, make());
  return templates.get(key);
}

// Hold only the two most recently drawn surrounds. Weather and loose props
// are independent of the town geometry.
const ring = new Map();
export function townParts(spec) {
  const plan = townPlan(spec);
  const cacheKey = JSON.stringify([plan.key,plan.deep,plan.margin,plan.legend]);
  if (ring.has(cacheKey)) return ring.get(cacheKey);
  const parts = [];
  const { key, north, south, deep, margin, dry, sea, tower, bridge, legend } = plan;
  let seed = plan.seed;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223) >>> 0)/4294967296);
  const counters = {};
  function add(script, tag, x=0,y=0,z=0,angle=0,scale=1) {
    counters[tag] = (counters[tag] || 0) + 1;
    parts.push({script, name:'town_'+tag+'_'+counters[tag], x,y,z,angle,scale});
  }
  const {height,mesh} = buildLandscape(plan,add);
  addFields(plan,add,mesh);
  const bankPath = reusable('path',()=>({geometry:new BoxGeometry(),material:'stone_path',name:'path'}));
  function path(x,y,w,d,z=-.02,h=.13,angle=0) {
    add(bankPath,'road',x,y,z-h/2,angle,[w,d,h]);
  }
  const trees = legend ? ['pine','bloom','gold','pine','maple','bloom'] :
    dry ? ['gold','pine','gold','maple'] : ['pine','willow','pine','gold','maple','willow','pine'];
  function grow(x,y,z,size,kind = trees[Math.floor(random()*trees.length)]) {
    const script = reusable(kind,()=>({geometry:treeGeometry(kind),material:'town_nature_tree_'+kind,name:kind}));
    add(script,'tree_'+kind,x,y,z-.1,random()*360,[size,size,size*(.82+random()*.4)]);
  }
  const spanAt = x => north(x)-south(x);
  const bridges = key === 'market' ? [bridge, -39] : key === 'village' ? [bridge,35] : [bridge];
  const central = x => (north(x)+south(x))/2;
  const isle = ({market:-27,coast:20,garden:30,loess:29,village:22,tea:-27})[key];
  for (const x of bridges) {
    add(waterfront('bridge'),'bridge',x,central(x),0,0,[1,(spanAt(x)+1.1)/20,1]);
    path(x,north(x)+2.9,4.1,6,-.012);
    path(x,south(x)-14,4.1,28,-.012);
    for (const sign of [-1,1]) {
      add(buildPieceScript('lantern'),'lamp',x+sign*2.5,north(x)+1);
      if (key!=='garden' && !dry) {
        const sx = x+sign*5;
        add(buildPieceScript('stall'),'quay_stall',sx,north(sx)+1.63,sign*12, .91);
      }
    }
  }
  const wharves = { market:[16,-17],coast:[4,25,-38],loess:[-14],village:[-24],garden:[-15],tea:[4,32] };
  for (const [i,x] of wharves[key].entries()) {
    add(waterfront('pier'),'pier',x,north(x)-2.1);
    add(waterfront('skiff'),'skiff',x+(i%2?-3:3),north(x)-6.2,-1.05,8-20*random());
  }
  const boats = { market:[-24,28],coast:[-39,-9,13,36],loess:[-3],village:[16],garden:[-32,1],tea:[-31,18] };
  for (const [index,x] of boats[key].entries()) {
    const sail = sea || (index===0 && key!=='village' && !dry);
    if (legend && Math.abs(x-isle)<8) continue;
    const delta = sea ? [1,-4,4,-2][index] : -.85;
    add(waterfront(sail?'junk':'skiff'),sail?'junk':'skiff',x,central(x)+delta,-1.05,
      index%2 ? 19 : -19,sea ? .84+random()*.48 : .88);
  }
  const occupied=[];
  const roof = sea?'brick':dry?'cliff':'hui';
  const towerY = Math.max(deep+6,15);
  path(tower,towerY,11,11,.45,.6);
  add(townBuilding('spire'),'pagoda',tower,towerY,.45,15, dry ? .84 : 1.1);
  occupied.push([tower,towerY,7]);
  if (!spec.alley) {
    path(0,0,margin*2+.6,deep*2+6.2,-.039);
    path(0,-plan.shore/2,3.9,plan.shore,-.018);
  }
  // Lanes run across the older centre and link the three groups of dwellings.
  const laneY = deep+3;
  path(0,laneY,102,3.2);
  path(0,deep+1.8,2.8,4.8,-.013);
  for (const side of [-1,1]) {
    const x = side*(margin+1.8);
    path(x,(north(x)+laneY)/2,3,laneY-north(x),-.016);
  }
  function home(kind,x,y,angle,scale) {
    const r = kind==='inn'?4.8:4.5;
    if (occupied.some(([u,v,d])=>Math.abs(u-x)<d+r*scale && Math.abs(v-y)<d+r*scale)) return;
    occupied.push([x,y,r*scale]);
    path(x,y,8.1*scale,7.68*scale,-.009,.14,angle);
    add(townBuilding(kind),'house_'+kind,x,y,-.008,angle,[scale,scale,scale*(.85+random()*.33)]);
  }
  for (const side of [-1,1]) {
    const step = sea?10.6:9.8;
    for (let i=0;i<4;i++) {
      const x=side*(margin+8+i*step);
      if (Math.abs(x)>54) continue;
      const turn=side*(2+random()*9);
      const y=Math.max(north(x-4),north(x+4),north(x))+7.5+random();
      const sparse = key==='garden' && (i===0 || (i===2 && side===-1));
      if (!sparse) home(!dry && (i+side+plan.seed)%3===0?'inn':roof,x,y,turn,.88+random()*.15);
      if (key!=='garden' && y+9 < laneY-4.8) home(roof,x,y+9.5,turn+180,.87);
      if (i!==3 || !dry) home(!dry && i===1?'inn':roof,x,laneY+7+random()*2,-turn,.84+random()*.21);
    }
  }
  for (const x of [-10,0,10]) {
    if (key!=='garden' || x===-10) home(dry?roof:x===0?'inn':roof,x,laneY+7+random(),x*.84,.94);
  }
  for (const x of [-47,-34,-21,23,36,49]) {
    if (Math.abs(x-bridge)<8 || bridges.some(b=>Math.abs(b-x)<8) || (key==='garden' && x>0)) continue;
    if (key==='village' && x<0) continue;
    const y = Math.min(south(x-4),south(x+4),south(x))-7;
    home(roof,x,y,175+random()*10,.84);
  }
  for (let i=0;i<510;i++) {
    const x = (random()-.5)*169;
    const y = north(x)+4+random()*(76-north(x));
    if (Math.abs(x)<margin+4 && y<laneY+5 || Math.abs(y-laneY)<2 ||
        occupied.some(([u,v,r])=> Math.abs(u-x)<r+1 && Math.abs(v-y)<r+1)) continue;
    const z=height(x,y);
    if (z>17 || (dry && random()>.32)) continue;
    const cluster = Math.sin(x*.26+seed*.000001)+Math.cos(y*.38);
    if (z>1 && cluster<-.35) continue;
    const kind = z>1 && !dry ? 'pine' : undefined;
    grow(x,y,z-.23,.39+random()*.72,kind);
    if (z>1 && cluster>.26 && !dry) {
      grow(x+2,y+1,height(x+2,y+1)-.4,.38+random()*.31,'pine');
    }
  }
  for (let i=-12;i<=12;i++) {
    const x=i*4.6+random()*2;
    if (bridges.some(b=>Math.abs(b-x)<4) || wharves[key].some(w=>Math.abs(w-x)<3.2)) continue;
    if (Math.abs(x)>6 && (random()>.33 || key==='garden')) {
      grow(x,north(x)+.73,0,.55+random()*.35,dry?'gold':legend?'bloom':'willow');
    }
    if (Math.abs(x)>12 || i%3===0) grow(x,south(x)-1.1,0,.49+random()*.37);
  }
  if (legend) {
    const x=isle;
    const y=central(x)+8.3;
    const h=22;
    floatingCrag(mesh,x,y,h,6.7,1);
    add(buildPavilionScript({width:5,depth:5}),'sky_pavilion',x,y,h,-16);
    grow(x-3.4,y+1,h,.83,'bloom');
    grow(x+3.5,y-1,h,.66,'pine');
    for (const [i,px] of [[2,x-12],[3,x+11]]) {
      const py=central(px)+2;
      floatingCrag(mesh,px,py,h-1-i*1.24,2.8,i);
      grow(px,py,h-1-i*1.24,.53,'gold');
    }
  }
  if (ring.size>=2) ring.delete(ring.keys().next().value);
  ring.set(cacheKey,parts);
  return parts;
}
