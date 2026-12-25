// Reusable medium-distance buildings. XY footprint in metres, front facing -Y.
// Repeated members are batched at source, and identical scripts share meshes
// across the town via assemble().
const palette = {
  wall_finish: [.94,.90,.81],
  brick_ochre: [.76,.39,.23],
  brick_silt: [.83,.65,.40],
  brick_loess: [.74,.51,.29],
  stone_foot: [.41,.44,.42],
  stone_sill: [.68,.70,.67],
  tiles_ink: [.21,.265,.29],
  tiles_pine: [.12,.25,.25],
  tiles_ridge: [.27,.32,.33],
  tiles_clay: [.74,.35,.18],
  tiles_red: [.59,.235,.11],
  wood_frame: [.25,.14,.095],
  wood_ruby: [.58,.178,.105],
  wood_gold: [.73,.44,.21],
  wood_celadon: [.11,.43,.36],
  gilt: [.99,.73,.29],
  window_paper: [.83,.57,.29],
  lantern_silk: [.93,.155,.065],
};
const num = x => Number(x.toFixed(5));
const tuple = a => '(' + a.map(num).join(',') + ')';
const points = a => '[' + a.map(tuple).join(',') + ']';
const range = (n, fn) => Array.from({length:n}, (_,i) => fn(i));
const sides = [-1,1];
const both = (x,y,z) => sides.map(k=>[x,k*y,z]);
const box = (w,d,h,p) => 'box(' + [w,d,h].map(num).join(',') + ',at=' +
  (Array.isArray(p[0]) ? points(p) : tuple(p)) + ')';
const lathe = (profile,segments=8) => 'revolve(' + points(profile) + ',segs=' + segments + ')';
const tube = (path,r) => 'tube(' + points(path) + ',r=' + r + ',segs=6)';
const sheet = (rows,t) => 'sheet([' + rows.map(points).join(',') + '],t=' + t + ') | flat()';
const slab = (path,start,end) => 'extrude2d(' + points(path) + ',' + num(start) + ',' + num(end) + ')';
const radial = ' | radial(8,r=0,axis=z)';

function house(add,kind) {
  const inn = kind === 'inn', brick = kind === 'brick';
  const wall = brick ? 'brick_ochre' : inn ? 'wood_gold' : 'wall_finish';
  const tile = brick ? 'tiles_clay' : 'tiles_ink';
  const trim = brick ? 'tiles_red' : 'tiles_ridge';
  const h = inn ? 6.04 : brick ? 3.72 : 3.51;
  const rise = inn ? 1.67 : 1.38;
  const width = kind === 'hui' ? 3.45 : 3.72;
  const depth = inn ? 3.56 : 3.27;
  const slope = t => h + rise * (1-t)**1.52;
  const attic = range(9,i=>[(4-i)*.71,slope(Math.abs(4-i)*.71/depth)]);
  add('walls', slab([[-2.84,.16],[2.84,.16],...attic],-3.31,3.31)+' | rot(90,0,90)',wall);
  add('plinth',box(6.87,5.81,.43,[0,0,.215]),'stone_foot');
  add('doorstep',box(1.8,.48,.21,[0,-2.77,.105]),'stone_sill');
  add('door',box(1.41,.11,2.44,[0,-2.874,1.56]),'wood_ruby');
  add('lintel',box(1.83,.23,.22,[0,-2.916,2.816]),'wood_frame');
  const rows = inn ? [1.93,4.67] : [1.93];
  const panes = rows.flatMap((z,i)=>(i ? [-2.18,0,2.18] : [-2.18,2.18]).flatMap(x=>both(x,2.858,z)));
  add('paper',box(1.39,.056,1.52,panes),'window_paper');
  add('lattice',box(.065,.081,1.52,panes.flatMap(([x,y,z])=>range(5,i=>[x+.34*(i-2),y*1.014,z]))),'wood_frame');
  add('rails',box(1.63,.142,.108,panes.flatMap(([x,y,z])=>[-.74,.24,.74].map(v=>[x,y*1.016,z+v]))),'wood_frame');
  add('posts',box(.163,.168,h-.3,[-3.25,-.81,.81,3.25].flatMap(x=>both(x,2.876,h/2+.15))),'wood_frame');
  const beams = inn ? [3.1,h-.074] : [h-.074];
  add('ties',box(6.87,.216,.233,beams.flatMap(z=>both(0,2.914,z))),'wood_frame');
  // Tile rolls are part of a single folded surface on both slopes.
  const roof = range(9,i=>{
    const t=(i-4)/4;
    return range(45,j=>{
      const u=(j-22)/22;
      const lift = (kind==='hui' ? 0 : (.18 + .18*t*t)*u**8);
      return [width*u,t*depth,slope(Math.abs(t))+lift+(j%2 ? .052 : 0)];
    });
  });
  add('pantiles',sheet(roof,.134),tile);
  const ridge = range(17,i=>{
    const u=(i-8)/8;
    return [u*width,0,h+rise+.113+(kind==='hui'?0:.28*u**8)];
  });
  add('ridge',tube(ridge,.136),trim);
  if (kind === 'hui') {
    // Three levels rise from the eaves to protect the end of the ridge.
    for (const [i,d] of [5.94,3.98,1.97].entries()) {
      const z=h+.94+i*.54;
      const start = i ? z-.60 : h-.06;
      add('gable_'+i,box(.264,d,z-start,sides.map(k=>[k*3.37,0,(z+start)/2])),wall);
      add('coping_'+i,box(.421,d+.19,.151,sides.map(k=>[k*3.37,0,z])),trim);
      add('horns_'+i,box(.257,.116,.235,sides.flatMap(k=>both(k*3.37,d/2+.037,z+.082))),trim);
    }
  }
  if (brick) {
    add('brick_bonds',box(.103,5.693,.103,sides.flatMap(k=>range(5,i=>[k*3.297,0,.84+i*.54]))),'stone_sill');
    add('quoins',box(.47,.124,.14,sides.flatMap(k=>range(5,i=>both(k*3.03,2.839,.82+i*.54)).flat())),'stone_sill');
    const tail = [[3.02,.16],[3.57,.29],[3.8,.46],[4.013,.72],[4.126,1.07]];
    for (const s of sides) {
      add('tail_'+(s+1),tube(tail.map(([x,z])=>[s*x,0,h+rise+z]),.096),trim);
      add('fork_'+(s+1),tube([[s*3.58,0,h+rise+.33],[s*3.49,0,h+rise+.57],[s*3.41,0,h+rise+.89]],.081),trim);
    }
  }
  if (inn) {
    add('gallery',box(7.02,.923,.174,both(0,3.12,3.106)),'wood_frame');
    add('balusters',box(.071,.071,.81,range(25,j=>both((j-12)*.271,3.471,3.558)).flat()),'wood_ruby');
    add('banister',box(6.68,.129,.116,both(0,3.471,3.966)),'wood_gold');
    add('pillars',box(.165,.165,5.76,[-3.23,-1.08,1.08,3.23].flatMap(x=>both(x,3.422,3.073))),'wood_ruby');
    add('lanterns','cyl(.191,.438,segs=10,at='+points(sides.flatMap(k=>both(k*1.36,3.33,2.814)))+')','lantern_silk');
  }
}

function cliff(add) {
  const arch = (radius,z=1.89) => range(13,i=>[radius*Math.cos(Math.PI*i/12),z+radius*Math.sin(Math.PI*i/12)]);
  add('earth',box(7,5.16,3.77,[0,.42,1.885]),'brick_loess');
  add('bank',slab([[-2.53,3.68],[2.96,3.68],[2.96,5.25],[1.98,5.14],[1.49,4.73],[-.13,4.62],[-.78,4.18],[-2.53,3.96]],-3.46,3.46)+' | rot(90,0,90)','brick_silt');
  // Cut both arched portals into a continuous earthen wall profile.
  const opening = sides.flatMap(k=>[
    [k*1.66-1.205,0],
    ...arch(1.205).toReversed().map(([x,z])=>[x+k*1.66,z]),
    [k*1.66+1.205,0],
  ]);
  add('front',slab([[-3.5,0],...opening,[3.5,0],[3.5,3.75],[-3.5,3.75]],2.139,2.869)+' | rot(90,0,0)','brick_silt');
  const front = (path,a,b) => slab(path,a,b)+' | rot(90,0,0) | move(-1.66,0,0) | array(2,(3.32,0,0))';
  add('reveals',front([...arch(1.359),...arch(1.201).toReversed()],2.817,2.937),'stone_foot');
  add('jambs',box(.157,.164,1.89,sides.flatMap(k=>sides.map(j=>[k*1.66+j*1.28,-2.855,.945]))),'stone_foot');
  add('paper',front([[-1.208,.46],[1.208,.46],...arch(1.208)],2.163,2.218),'window_paper');
  add('sills',box(2.46,.16,.49,sides.map(k=>[k*1.66,-2.217,.245])),'brick_loess');
  add('doors',box(1.03,.17,2.03,sides.map(k=>[k*1.66,-2.344,1.015])),'wood_ruby');
  add('frames',box(2.46,.147,.095,sides.map(k=>[k*1.66,-2.275,2.053])),'wood_frame');
  add('mullions',box(.066,.121,1.54,sides.flatMap(k=>[-.93,-.57,.57,.93].map(d=>[k*1.66+d,-2.267,1.254]))),'wood_frame');
  add('fan',box(.048,.099,.83,sides.flatMap(k=>[-.61,-.31,0,.31,.61].map(d=>[k*1.66+d,-2.236,2.504]))),'wood_frame');
  add('ledge',box(7.12,.47,.18,[0,-2.831,3.68]),'stone_sill');
  add('dentils',box(.16,.152,.22,range(24,i=>[(i-11.5)*.281,-2.907,3.506])),'stone_foot');
  add('chimneys','cone(.28,.177,1.37,segs=8) | move(-2.46,-.8,4.638) | array(2,(4.92,0,0))','brick_loess');
  add('caps',box(.55,.55,.175,sides.map(k=>[k*2.46,-.8,5.353])),'stone_foot');
}

function spire(add) {
  const tiers = 6, halfAngle = Math.PI/8;
  const base = i=>3.93+3.021*i;
  const r = i=>3.16-i*.26;
  const body = range(tiers,i=>[[r(i),i?base(i-1)+.78:.72],[r(i),base(i)+.55]]).flat();
  const turn = ' | rot(0,0,22.5)';
  add('plinth',lathe([[4.31,0],[4.31,.22],[4.03,.32],[4.03,.72],[4.174,.79],[4.174,.928]])+turn,'stone_sill');
  add('drum',lathe(body)+turn,'wood_ruby');
  for (let i=0;i<tiers;i++) {
    const last = i===tiers-1;
    const radius = r(i)+1.54-i*.07;
    const top = last ? .18 : r(i+1)-.04;
    const roof = (u,t) => {
      const distance=radius*(1-t)+top*t;
      const kick = u**4*(1-t)**2;
      return [distance*Math.sin(halfAngle)*u, -distance*Math.cos(halfAngle),
        base(i)+(last?1.9:1.055)*t**1.62 + .516*kick];
    };
    add('roof_'+i,sheet(range(5,k=>range(9,j=>roof((j-4)/4,k/4))),.137)+radial,'tiles_pine');
    const hip=range(5,k=>roof(1,k/4));
    const [x,y,z]=hip[0];
    hip.unshift([1.055*x,1.055*y,z+.415],[1.038*x,1.038*y,z+.166]);
    add('corner_'+i,tube(hip,.089)+radial,'gilt');
    const distance = r(i)*Math.cos(halfAngle);
    add('lights_'+i,box(distance*.35,.087,1.13,[0,-distance,base(i)-1.08])+radial,'window_paper');
  }
  // Each belt returns inside the solid drum, leaving windows exposed.
  const belts = range(tiers,i=>[[r(i)-.06,base(i)-.55],[r(i)+.07,base(i)-.48],
    [r(i)+.355,base(i)-.19],[r(i)+.48,base(i)-.144],[r(i)+.48,base(i)+.132],
    [r(i)-.4,base(i)+.228]]).flat();
  add('beams',lathe(belts)+turn,'wood_celadon');
  const lotus=[[.687,-.17],[.689,.07],[.426,.26],[.44,.38],[.322,.46]];
  const rings=range(6,i=>[[.138,.52+i*.172],[.413-i*.036,.56+i*.172],[.137,.656+i*.172]]).flat();
  add('finial',lathe([...lotus,...rings,[.104,1.624],[.191,1.733],[.125,1.894],[.02,2.193]]
    .map(([radius,z])=>[radius,z+base(tiers-1)+1.82]),12),'gilt');
}

const scripts = new Map();

export function townBuilding(kind) {
  if (scripts.has(kind)) return scripts.get(kind);
  if (!['hui','brick','inn','cliff','spire'].includes(kind)) throw new RangeError('Unknown town building');
  const lines = ['units("m")'];
  function add(name,shape,material) {
    lines.push(kind+'_'+name+' = '+shape+' | mat("'+material+'", color='+tuple(palette[material])+', roughness=.77) | group("town_'+kind+'")');
  }
  if (kind === 'spire') spire(add);
  else if (kind === 'cliff') cliff(add);
  else house(add,kind);
  const script = lines.join('\n')+'\n';
  scripts.set(kind,script);
  return script;
}
