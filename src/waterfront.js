// Metres, Z up. The bridge and jetty meet the bank at Z=0. The boats'
// origins sit on the waterline, so the river height can change independently.
const palette = {
  stone_cloud: [.81,.79,.72], stone_bridge: [.61,.63,.64], stone_foot: [.41,.45,.48],
  wood_elm: [.39,.245,.135], wood_tar: [.215,.116,.074], wood_cane: [.66,.45,.235],
  bronze_ring: [.63,.435,.197], fabric_rope: [.66,.50,.29], fabric_cinnabar: [.805,.232,.102],
  fabric_russet: [.68,.155,.062], fabric_navy: [.098,.155,.179], lantern_silk: [.91,.151,.06],
  window_paper: [.96,.79,.42],
};
const n = x => Number(x.toFixed(5));
const pt = values => '(' + values.map(n).join(',') + ')';
const list = points => '[' + points.map(pt).join(',') + ']';
const seq = (count, fn) => Array.from({length: count}, (_, i) => fn(i));
const sides = [-1,1];
const box = (size, at) => 'box(' + size.map(n).join(',') + ',at=' + list(at) + ')';
const cyl = (r,h,at,axis='z') => 'cyl(' + n(r) + ',' + n(h) + ',segs=10,axis=' + axis + ',at=' + list(at) + ')';
const tube = (path,r) => 'tube(' + list(path) + ',r=' + n(r) + ',segs=6)';
const sheet = (rows,t) => 'sheet([' + rows.map(list).join(',') + '],t=' + n(t) + ') | flat()';
const across = (path,from,to) => 'extrude2d(' + list(path) + ',' + n(from) + ',' + n(to) + ') | rot(90,0,90)';
const pair = offset => ' | array(2,(' + n(offset) + ',0,0))';

function bridge(add) {
  const arch = (y,rx,rz,count,offset=0) => seq(count+1,i => {
    const a = Math.PI*i/count;
    return [y-(rx+offset)*Math.cos(a), -1.72+(rz+offset)*Math.sin(a)];
  });
  const spans = [[-7.2,1.25,2.17,12],[0,4.92,4.22,28],[7.2,1.25,2.17,12]];
  const rise = y => 3.46*(1-(y/10)**2);
  const profile = h => seq(41,i=>[(i-20)*.5,rise((i-20)*.5)+h]);
  const strip = (h,t) => [...profile(h),...profile(h+t).reverse()];
  const lower = [[-10,-1.72],...spans.flatMap(span=>arch(...span)),[10,-1.72]];
  add('vaults',across([...lower,...profile(-.31).reverse()],-1.915,1.915),'stone_bridge');
  for (const [i,span] of spans.entries()) {
    const trim = i===1 ? .37 : .237;
    const border = [...arch(...span), ...arch(...span,trim).reverse()];
    add('arch_'+i,across(border,-1.971,-1.905)+pair(3.876),'stone_cloud');
    const [y,,rz] = span;
    add('key_'+i,box([.14,.32,trim+.122], sides.map(s=>[1.934*s,y,rz-1.72+trim/2])),'stone_foot');
  }
  add('ledge',across(strip(-.335,.15),-2.052,2.052),'stone_foot');
  const steps = seq(51,i => (i-25)*.4);
  const tread = steps.slice(0,-1).flatMap((y,i) => {
    const end = steps[i+1];
    const h = Math.abs(y+.2)>9.7 ? 0 : rise(y+.2);
    return y===0 ? [[end,h]] : [[y,h],[end,h]];
  });
  add('stairs',across([...profile(-.32),...tread.reverse()],-2.1,2.1),'stone_cloud');
  const rail = (height,thickness,width) =>
    across(strip(height,thickness),-1.88-width/2,-1.88+width/2)+pair(3.76);
  add('curb',rail(-.16,.35,.30),'stone_bridge');
  add('handrail',rail(.87,.155,.203),'stone_cloud');
  add('lower_rail',rail(.24,.099,.14),'stone_cloud');
  const pillars = seq(13,i=>(i-6)*1.625);
  const stations = (ys,dz) => sides.flatMap(s=>ys.map(y=>[1.88*s,y,rise(y)+dz]));
  add('posts',box([.272,.272,1.115],stations(pillars,.624)),'stone_bridge');
  add('post_caps',box([.35,.35,.12],stations(pillars,1.193)),'stone_cloud');
  const gaps = pillars.slice(0,-1).flatMap(y=>[y+.52,y+1.104]);
  add('balusters',box([.107,.11,.627],stations(gaps,.61)),'stone_cloud');
  add('bud_finials','sphere(.129,segs=8,at='+list(stations(pillars.slice(1,-1),1.334))+')','stone_cloud');
  const ends = [-9.75,9.75];
  add('lamp_posts',cyl(.079,.61,stations(ends,1.55)),'wood_tar');
  add('lanterns',cyl(.177,.54,stations(ends,2.1)),'lantern_silk');
  add('hoods',cyl(.209,.065,stations(ends,2.383)),'bronze_ring');
  add('lamp_trays',cyl(.205,.065,stations(ends,1.826)),'wood_tar');
}

function pier(add) {
  const legs = z => sides.flatMap(s=>[-2.23,0,2.23].map(y=>[s*1.281,y,z]));
  add('piles',cyl(.141,2.59,legs(-.617)),'wood_tar');
  add('lashings',cyl(.152,.163,legs(.477)),'fabric_rope');
  add('iron_rims',cyl(.153,.057,legs(.662)),'bronze_ring');
  add('cleats',cyl(.039,.405,legs(.32),'x'),'wood_elm');
  add('sills',box([2.96,.208,.198],[-2.23,0,2.23].map(y=>[0,y,-.349])),'wood_tar');
  add('beams',box([.125,5,.176],[-1.17,0,1.17].map(x=>[x,0,-.173])),'wood_elm');
  add('deck',box([3,.239,.09],seq(20,i=>[0,(i-9.5)*.25,-.045])),'wood_elm');
  add('pins',cyl(.018,.009,sides.flatMap(s=>seq(20,i=>[s*1.064,(i-9.5)*.25,.001]))),'bronze_ring');
  add('hawser',tube(seq(76,i=>{
    const r=.137+.00285*i, a=i*.383;
    return [.69+r*Math.cos(a),-.93+r*Math.sin(a),.022];
  }),.021),'fabric_rope');
}

function hull(add,scale) {
  // Each station gives the longitudinal position, half-beam and sheer.
  const stations = [[-5,.35,1.61],[-4.45,.91,1.265],[-3.35,1.23,.972],[-2.1,1.39,.81],
    [0,1.465,.749],[1.89,1.38,.825],[3.17,1.156,.984],[4.31,.653,1.231],[5,.09,1.586]];
  const p = (x,y,z) => [x*scale,y*scale,z*scale];
  const section = ([x,w,h]) => [
    p(x,-w,h),p(x*.972,-w*.947,.226),p(x*.94,-w*.715,-.259),p(x*.932,-w*.362,-.535),
    p(x*.932,w*.362,-.535),p(x*.94,w*.715,-.259),p(x*.972,w*.947,.226),p(x,w,h),
  ];
  const sideshell = stations.map(section);
  add('hull',sheet(sideshell,.064*scale),'wood_tar');
  const cap = row => sheet([row.slice(0,4),row.slice(4).reverse()],.05*scale);
  add('transom',cap(sideshell[0]),'wood_elm');
  add('prow',cap(sideshell.at(-1)),'wood_elm');
  add('deck',sheet(stations.map(([x,w,h])=>sides.map(s=>p(x,s*w,h-.153))),.059*scale),'wood_elm');
  for (const s of sides) {
    const edge = stations.map(([x,w,h]) => p(x,s*w,h));
    add('gunwale_'+(s+1),tube(edge,.079*scale),'wood_cane');
    add('trim_'+(s+1),tube(stations.map(([x,w,h])=>p(.99*x,s*w,h*.72)),.043*scale),'fabric_russet');
  }
}

function sail(add,id,x,size,panels) {
  const mast = (dx,y,z) => [x+dx*size,y*size,.61+z*size];
  add(id+'_mast',cyl(.084*size,size*7.54,[mast(0,0,3.77)]),'wood_elm');
  add(id+'_mast_rings',cyl(.101*size,size*.064,[.79,2.6,4.46,7.34].map(h=>mast(0,0,h))),'bronze_ring');
  // Camber the fabric between battens. The head sweeps back over the quarter.
  function cloth(row,u) {
    const v = row / panels;
    const luff = .921-.31*v;
    const width = 3.965+.278*Math.sin(v*Math.PI)-1.823*v**4;
    const dx = luff-width*u;
    const belly = .412*Math.sin(Math.PI*u)+.142*Math.sin(row*Math.PI)**2;
    return mast(dx,.099+belly-.128*dx,.794+5.75*v+u*(.187+1.001*v));
  }
  for (let i=0;i<=panels;i++) {
    const edge = seq(8,j=>cloth(i,j/7));
    add(id+'_batten_'+i,tube(edge,.039*size),'wood_elm');
    if (i===panels) break;
    const rows = [edge,...[.5,1].map(t=>seq(8,j=>cloth(i+t,j/7)))];
    add(id+'_cloth_'+i,sheet(rows,.012*size),i%3 ? 'fabric_cinnabar':'fabric_russet');
  }
  add(id+'_luff',tube(seq(panels+1,i=>cloth(i,0)),.025*size),'fabric_rope');
  add(id+'_leech',tube(seq(panels+1,i=>cloth(i,1)),.024*size),'fabric_rope');
  add(id+'_flag',sheet([[0,0],[.5,-.19],[1.18,.09],[1.73,.158]].map(([dx,y],i)=>
    [mast(dx,y,7.48-.022*i),mast(dx,y,7.093+.073*i)]),.015*size),'fabric_cinnabar');
}

function junk(add) {
  hull(add,1);
  sail(add,'main',.02,1,7);
  sail(add,'fore',3.27,.683,5);
  add('stay',tube([[-4.76,0,1.61],[.02,0,8.06],[3.27,0,5.705],[4.88,0,1.556]],.022),'fabric_rope');
  add('stern_cabin',box([2.043,1.666,.984],[[-3.197,0,1.369]]),'wood_tar');
  add('window_paper',box([1.506,.044,.445],sides.map(s=>[-3.197,.84*s,1.462])),'window_paper');
  add('window_grilles',box([.051,.063,.451],sides.flatMap(s=>seq(9,i=>[-3.197+(i-4)*.181,.866*s,1.462]))),'wood_cane');
  add('cabin_roof',sheet([-4.41,-2.01].map(x=>seq(7,i=>[x,(i-3)*.342,2.135-.035*(i-3)**2])),.066),'fabric_navy');
  add('lanterns',cyl(.135,.302,sides.map(s=>[-2.05,.927*s,1.701])),'lantern_silk');
  add('cargo',cyl(.284,.478,[[1.847,-.49,.912],[1.82,.12,.91],[1.201,-.154,.897]]),'wood_elm');
}

function skiff(add) {
  hull(add,.6);
  const hood = (x,r) => seq(15,i=>{
    const a = Math.PI*i/14;
    return [x,r*Math.cos(a),.48+r*Math.sin(a)*1.42];
  });
  add('canopy',sheet([-1.429,1.082].map(x=>hood(x,.746)),.046),'fabric_navy');
  add('hoops',tube(hood(-1.44,.778),.027)+' | array(6,(.505,0,0))','wood_cane');
  add('benches',box([.238,1.37,.083],sides.map(s=>[1.87*s,0,.559])),'wood_cane');
  add('scull',tube([[-2.298,.545,.962],[-2.79,-.448,.442],[-2.96,-1.063,.033]],.041),'wood_cane');
  add('bow_light',cyl(.097,.231,[[2.635,0,.914]]),'lantern_silk');
  add('bow_post',cyl(.029,.526,[[2.747,0,.879]]),'wood_tar');
  add('shade',cyl(.134,.038,[[2.642,0,1.05]]),'bronze_ring');
}

const kinds = { bridge, junk, skiff, pier };

export function waterfront(kind) {
  if (typeof kind !== 'string' || !Object.hasOwn(kinds,kind)) throw new RangeError('Unknown waterfront asset');
  const root = 'waterfront_'+kind;
  const lines = ['units("m")'];
  kinds[kind]((name,shape,material) => {
    const mat = 'mat("' + material + '", color=' + pt(palette[material]) + ', roughness=.78)';
    lines.push(root+'_'+name+' = '+shape+' | '+mat+' | group("'+root+'")');
  });
  return lines.join('\n')+'\n';
}
