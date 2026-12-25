// Four-way timber pavilion. In local space -Y faces the steps, Z is up.
const palette = {
  stone_plinth: [.445,.46,.455],
  stone_pavilion: [.64,.65,.64],
  wood_sandal: [.435,.179,.111],
  wood_ebony: [.258,.113,.081],
  wood_ochre: [.64,.35,.164],
  wood_malachite: [.105,.345,.295],
  bronze_pavilion: [.74,.52,.238],
  lantern_silk: [.93,.155,.065],
  fabric_red: [.66,.075,.045],
  tiles_ink: [.205,.257,.285],
  tiles_roll: [.324,.361,.38],
  tiles_ridge: [.189,.216,.232],
};

const fixed = v => Number(v.toFixed(5));
const tuple = coords => '(' + coords.map(fixed).join(',') + ')';
const list = points => '[' + points.map(tuple).join(',') + ']';
const at = coords => Array.isArray(coords[0]) ? list(coords) : tuple(coords);
const steps = (length, fn) => Array.from({length}, (_, i) => fn(i));
const sides = [-1, 1];
const corners = (x, y, z) => sides.flatMap(i => sides.map(j => [i*x,j*y,z]));
const box = (size, points, bevel) => `box(${size.map(fixed).join(',')}, at=${at(points)})` + (bevel ? ` | bevel(all,${bevel})` : '');
const cyl = (r, h, points, axis='z', segs=16) => `cyl(${fixed(r)}, ${fixed(h)}, segs=${segs}, axis=${axis}, at=${at(points)})`;
const tube = (path, r) => `tube(${list(path)}, r=${fixed(r)}, segs=8)`;
const lathe = profile => `revolve(${list(profile)}, segs=16)`;

function platform(add, x, y) {
  const slab = [2*x+.78, 2*y+.78];
  const stairWidth = Math.min(x*1.56, 2.36);
  add('base', 'footing', box([...slab,.106], [0,0,.053], .014), 'stone_plinth');
  add('base', 'plinth', box([slab[0]-.12,slab[1]-.12,.217], [0,0,.212]), 'stone_plinth');
  add('base', 'rim', box([...slab,.106], [0,0,.351], .012), 'stone_pavilion');
  add('base', 'lower_tread', box([stairWidth+.12,.26,.136],[0,-y-.689,.068],.012),'stone_pavilion');
  add('base', 'upper_tread', box([stairWidth,.266,.27],[0,-y-.456,.135],.01),'stone_pavilion');
  // Plank lengths follow the pavilion span. Thin joints separate the deck boards.
  const count = Math.round((slab[1]-.12)/.215);
  const pitch = (slab[1]-.12)/count;
  add('base', 'deck', box([slab[0]-.12,pitch-.005,.039],steps(count,i=>[0,(i+.5-count/2)*pitch,.422])), 'wood_ochre');
}

function structure(add, x, y, eave) {
  const height = eave-.786;
  add('frame','posts',cyl(.123,height,corners(x,y,.575+height/2)),'wood_sandal');
  for (const [name,radius,z,h,mat] of [
    ['stone_base',.211,.505,.142,'stone_pavilion'],
    ['stone_pad',.167,.594,.063,'stone_plinth'],
    ['shoe',.142,.694,.145,'bronze_pavilion'],
    ['boot_band',.146,.789,.03,'wood_ochre'],
    ['collar',.152,eave-.56,.157,'wood_malachite'],
    ['capital',.159,eave-.65,.034,'bronze_pavilion'],
  ]) {
    add('frame',name,cyl(radius,h,corners(x,y,z)),mat);
  }
  // Staggered bracket arms extend past the columns toward the roof corners.
  for (const [i,along] of ['east','north'].entries()) {
    const size = (w,d,h) => i===0 ? [w,d,h] : [d,w,h];
    const length = 2*(i===0 ? x : y);
    const across = z => sides.map(s => i===0 ? [0,y*s,z] : [x*s,0,z]);
    add('frame',along+'_beam',box(size(length+.28,.153,.196),across(eave-.404)),'wood_ebony');
    add('frame',along+'_trim',box(size(length+.325,.172,.036),across(eave-.505)),'wood_ochre');
    const segments = Math.round(length/.302);
    const upper = steps(segments-1,j=>across(eave-.628).map(p=>{
      p[i] = ((j+1)/segments-.5)*length;
      return p;
    })).flat();
    add('frame',along+'_fretboard',box(size(length,.079,.054),across(eave-.719)),'wood_sandal');
    add('frame',along+'_fret_keys',box(size(.042,.056,.212),upper),'wood_ebony');
    add('frame',along+'_fret_heads',box(size(.146,.066,.038),upper),'wood_sandal');
    add('brackets',along+'_blocks',box(size(.415,.237,.129),corners(x,y,eave-.252+i*.026)), 'wood_malachite');
    add('brackets',along+'_arms',box(size(.818,.152,.123),corners(x,y,eave-.134+i*.079)), 'wood_sandal');
    const tips = corners(x,y,eave-.012+i*.086).flatMap(p=>sides.map(s=> {
      const end=p.slice(); end[i]+=.321*s; return end;
    }));
    add('brackets',along+'_shoes',box(size(.144,.183,.126),tips), 'wood_malachite');
    add('brackets',along+'_cap',box(size(1.038,.138,.125),corners(x,y,eave+.1+i*.077)), 'wood_sandal');
  }
  add('brackets','riser',box([.264,.264,.412],corners(x,y,eave+.259)),'wood_ebony');
  add('frame','ridge_ties',box([2*x+.29,.182,.139],sides.map(s=>[0,s*y,eave+.143])), 'wood_ebony');
  add('frame','ridge_purlins',box([.182,2*y+.29,.139],sides.map(s=>[s*x,0,eave+.143])), 'wood_ebony');
}

function benches(add,x,y) {
  for (const [name,normal,span] of [['back',1,x],['east',1,y],['west',-1,y]]) {
    const back = name==='back';
    const size = (a,b,c) => back ? [a,b,c] : [b,a,c];
    const atRail = (u, offset, z) => back ? [u,y+offset,z] : [normal*(x+offset),u,z];
    const count = Math.max(3,Math.ceil(span/.53));
    const supports = steps(count,i=>(2*i/(count-1)-1)*(span-.42));
    const length = 2*span-.46;
    const prefix = 'seating/'+name;
    add(prefix,name+'_seat',box(size(length,.385,.064),atRail(0,-.064,.887),.01),'wood_sandal');
    add(prefix,name+'_apron',box(size(length,.103,.057),atRail(0,-.151,.823)),'wood_ebony');
    add(prefix,name+'_feet',box(size(.066,.173,.424),supports.map(u=>atRail(u,-.041,.645))),'wood_ebony');
    add(prefix,name+'_rail',box(size(length,.093,.072),atRail(0,.228,1.327),.015),'wood_sandal');
    add(prefix,name+'_lath',box(size(length,.049,.042),atRail(0,.149,1.114)),'wood_ochre');
    for (const [i,u] of supports.entries()) {
      add(prefix,name+'_backrest_'+i,tube([[.078,.853],[.098,1.012],[.164,1.165],[.226,1.332]].map(([v,z])=>atRail(u,v,z)),.033),'wood_ebony');
    }
  }
}

function canopy(add, width, depth, eave) {
  const a = width/2-.204;
  const b = depth/2-.204;
  const rise = .43 + Math.sqrt(width*depth)*.225;
  const kick = .29 + Math.sqrt(width*depth)*.045;
  for (const [face,index] of ['south','east','north','west'].entries()) {
    const horizontal = face%2 === 0;
    const across = horizontal ? a : b;
    const normal = horizontal ? b : a;
    const point = (u, t, lift=0) => {
      const corner = Math.abs(u)**4 * (1-t)**2;
      const radial = normal*(1-t)+.104*t+.106*corner;
      const lateral = u*(across*(1-t)+.104*t+.106*corner);
      const z = eave + rise*t**1.78 + kick*corner + lift;
      return [[lateral,-radial,z],[radial,lateral,z],[-lateral,radial,z],[-radial,-lateral,z]][face];
    };
    const count = Math.round(2*across/.188);
    const profile = steps(10,i=>i/9);
    const crest = t => .057*Math.max(0,1-1.36*t);
    const section = t => steps(count*2+1, j=>point(j/count-1,t,j%2 ? crest(t) : 0));
    const slope = profile.map(t=>list(section(t)));
    const edge = dz => steps(count+1,j=>point(j*2/count-1,0,dz));
    const group = 'canopy/'+index;
    add(group,index+'_tiles',`sheet([${slope.join(',')}], t=.037) | flat()`,'tiles_ink');
    add(group,index+'_drip',tube(edge(-.055),.054),'wood_ebony');
    add(group,index+'_cornice',tube(edge(-.118),.023),'wood_ochre');
    const ends = steps(count,i=>point((i+.5)*2/count-1,0,.013));
    add(group,index+'_tile_ends',cyl(.053,.117,ends,horizontal?'y':'x',10),'tiles_roll');
    add(group,index+'_ridge',tube(profile.map(t=>point(1,t,.059)),.073),'tiles_ridge');
    add(group,index+'_fin',tube(profile.map(t=>point(1,t,.135)),.026),'tiles_roll');
    const [x,y,z] = point(1,0);
    const finial = [[-.14,0],[-.06,.085],[0,.164],[.043,.249],[.067,.362],[.077,.443]]
      .map(([d,h])=>[x+Math.sign(x)*d,y+Math.sign(y)*d,z+h]);
    add(group,index+'_upturn',tube(finial,.044),'tiles_ridge');
    const beads = finial.at(-1);
    add(group,index+'_bell',cyl(.047,.089,beads,'z',8), 'bronze_pavilion');
    add(group,index+'_hip_beam',tube(profile.map(t=>point(1,t,-.092)),.082),'wood_ebony');
    // Slightly concave rafter undersides, gathered towards the central support.
    const spars = Math.max(5, Math.round(count*.39));
    for (let i=0; i<spars; i++) {
      const along = 2*(i+.5)/spars-1;
      add(group,index+'_rafter_'+i,tube(profile.slice(0,-1).map(t=>point(along,t,-.071)),.049), 'wood_sandal');
    }
  }
  const base = eave+rise;
  const profile = [[.26,-.146],[.294,-.044],[.22,.03],[.212,.146],[.139,.225],[.173,.285],
    [.164,.368],[.084,.49],[.114,.546],[.056,.631],[.012,.711]];
  add('canopy','spire',lathe(profile.map(([r,z])=>[r,base+z])), 'bronze_pavilion');
  add('canopy','spire_pad',cyl(.229,.244,[0,0,base-.227]),'tiles_ridge');
}

function lamps(add,x,y,eave) {
  for (const side of sides) {
    const name = side < 0 ? 'west' : 'east';
    const u = side*(x-.346);
    const v = -y;
    const z = eave-1.215;
    const profile = [[.072,-.198],[.14,-.147],[.176,-.054],[.176,.054],[.14,.147],[.072,.198]];
    const offset = ` | move${tuple([u,v,z])}`;
    const ribs = profile.map(([r,h])=>[r+.002,0,h]);
    add('lighting',name+'_wire',cyl(.009,.33,[u,v,z+.34],'z',8),'bronze_pavilion');
    add('lighting',name+'_silk',lathe(profile)+offset,'lantern_silk');
    add('lighting',name+'_ribs',tube(ribs,.004)+' | radial(8,r=0,axis=z)'+offset,'fabric_red');
    add('lighting',name+'_caps',cyl(.091,.044,sides.map(s=>[u,v,z+s*.196])),'bronze_pavilion');
    add('lighting',name+'_tassel',lathe([[.022,-.462],[.016,-.31],[.032,-.285],[.012,-.252],[.01,-.191]])+offset,'fabric_red');
  }
}

export function buildPavilionScript({ width=6, depth=6 } = {}) {
  const lines = ['units("m")'];
  const add = (group,name,geometry,material) => {
    const color = tuple(palette[material]);
    lines.push(`pavilion_${name} = ${geometry} | mat("${material}", color=${color}, roughness=.77) | group("pavilion/${group}")`);
  };
  const x = width*.29, y = depth*.29;
  const eave = 3.33 + .119*(Math.min(width,depth)-4);
  platform(add,x,y);
  structure(add,x,y,eave);
  benches(add,x,y);
  canopy(add,width,depth,eave);
  lamps(add,x,y,eave);
  return lines.join('\n')+'\n';
}
