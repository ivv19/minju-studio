// Local metres, Z up, front towards -Y. Keep the same origin for a lone
// download and for each instance placed in a courtyard or lane.
const colors = {
  wood_oak: [.42,.26,.15], wood_lacquer: [.27,.13,.08], wood_bamboo: [.64,.44,.225],
  bronze_iron: [.21,.225,.215], bronze_trim: [.73,.51,.23], stone_pier: [.52,.54,.53],
  stone_rim: [.68,.66,.61], stone_slate: [.37,.405,.415], wall_finish: [.90,.89,.86],
  tiles_grey: [.235,.265,.28], tiles_grey_roll: [.31,.34,.355],
  fabric_linen: [.92,.812,.61], fabric_oxide: [.745,.195,.105], fabric_indigo: [.15,.315,.49],
  fabric_turquoise: [.27,.555,.555], fabric_twine: [.655,.47,.27], fabric_red: [.65,.08,.03],
  produce_peach: [.895,.285,.14], produce_pear: [.615,.69,.19], produce_orange: [.97,.50,.055],
  produce_maize: [.945,.59,.055], produce_straw: [.86,.72,.35], produce_chilli: [.82,.145,.065],
  ceramic_teapot: [.455,.175,.092], ceramic_celadon: [.67,.825,.75], ceramic_tea: [.36,.175,.046],
  water_well: [.07,.20,.22], lantern_silk: [.93,.155,.065],
};

const n = value => Number(value.toFixed(5));
const pt = values => '(' + values.map(n).join(',') + ')';
const list = positions => '[' + positions.map(pt).join(',') + ']';
const at = p => Array.isArray(p[0]) ? list(p) : pt(p);
const series = (count, fn) => Array.from({length: count}, (_, i) => fn(i));
const sides = [-1, 1];
const box = (size, p, bevel) => `box(${size.map(n).join(',')}, at=${at(p)})` + (bevel ? ` | bevel(all, ${bevel})` : '');
const cyl = (r, h, p, axis = 'z', segs = 16) => `cyl(${n(r)}, ${n(h)}, segs=${segs}, axis=${axis}, at=${at(p)})`;
const tube = (path, r) => `tube(${list(path)}, r=${r}, segs=8)`;
const sheet = rows => `sheet([${rows.map(list).join(',')}], t=0.006)`;
const body = (profile, x, y, segs = 18) => `revolve(${list(profile)}, segs=${segs}) | move${pt([x,y,0])}`;
const ring = (rad, width, p) => `torus(${rad},${width}, segs=20, at=${at(p)})`;
const corners = (x, y, z) => sides.flatMap(i => sides.map(j => [x*i, y*j, z]));

function stall(add) {
  add('legs', box([.083,.083,.81], corners(.96,.415,.405)), 'wood_lacquer');
  add('aprons', box([2.08,.055,.118], sides.flatMap(y => [.224,.732].map(z => [0,y*.415,z]))), 'wood_oak');
  add('ends', box([.055,.865,.118], sides.flatMap(x => [.224,.732].map(z => [x*.96,0,z]))), 'wood_oak');
  add('counter', box([2.24,.235,.066], series(4, i => [0,-.36+.24*i,.835]), .006), 'wood_bamboo');
  add('posts', cyl(.038,2.246,sides.map(x => [1.086*x,-.486,1.123])), 'wood_lacquer');
  add('high_posts', cyl(.038,2.56,sides.map(x => [1.086*x,.486,1.28])), 'wood_lacquer');
  for (const s of sides) {
    add('brace_' + (s+1), tube([[1.086*s,-.486,2.2],[1.086*s,0,2.333],[1.086*s,.486,2.5]],.024), 'wood_bamboo');
  }
  add('rails', cyl(.033,2.39, [[0,-.487,2.238],[0,.487,2.556]],'x'), 'wood_oak');
  add('ties', cyl(.046,.061, sides.flatMap(x => sides.map(y =>
    [1.086*x,.486*y,2.317+.159*y])), 'z', 10), 'fabric_twine');

  // Each stripe follows the same canopy, including a scalloped valance.
  for (let i = 0; i < 9; i++) {
    const spans = [[.667,2.53],[.487,2.596],[.225,2.465],[-.16,2.32],[-.487,2.278],[-.648,2.218],[-.662,2.169],[-.656,2.065]];
    const rows = spans.map(([y,z], k) => series(5,j => {
      const x = 2.4*((i+j/4)/9-.5);
      const wave = .5-.5*Math.cos(j*Math.PI/2);
      return [x, y, z - (k === 7 ? .07 : .017)*wave - .032*(1-(x/1.2)**2)];
    }));
    add('awning_' + i, sheet(rows), i%2 ? 'fabric_linen' : 'fabric_oxide');
  }
  add('basket_bottoms', box([.615,.69,.128],[-.7,0,.7].map(x => [x,-.05,.932])), 'wood_bamboo');
  const slats = [-.7,0,.7].flatMap(x => sides.flatMap(s => [.945,1.003,1.061].map(z => [x,s,z])));
  add('basket_fronts', box([.64,.017,.052],slats.map(([x,s,z]) => [x,s*.34-.05,z])), 'wood_bamboo');
  add('basket_ends', box([.017,.68,.052],slats.map(([x,s,z]) => [x+s*.31,-.05,z])), 'wood_bamboo');
  add('basket_pegs', box([.028,.028,.217],[-.7,0,.7].flatMap(x => corners(.287,.322,1.002).map(([a,b,z]) => [x+a,b-.05,z]))), 'wood_oak');
  for (const [k,fruit] of ['pear','peach','orange'].entries()) {
    const fruitPile = [0,1].flatMap(level => series(4-level,i => series(4-level,j => {
      const offset = (level-3)/2;
      return [(k-1)*.7 + .133*(i+offset) + .006*Math.cos(j+k), -.05+.145*(j+offset), 1.053+level*.094+.007*Math.sin(2*i+j)];
    })).flat());
    add(fruit, `sphere(.066, segs=6, at=${list(fruitPile)})`, 'produce_'+fruit);
    add(fruit+'_stems', cyl(.004,.026,fruitPile.map(([x,y,z]) => [x,y,z+.069]),'z',5), 'wood_lacquer');
  }
}

function trestle(add, half, foot, height) {
  for (const s of sides) {
    const x = s * (half-.12);
    for (const dir of sides) {
      const rise = .034 * (foot + .033) / Math.hypot(foot + .033, height + .061);
      add(`leg_${s+1}_${dir+1}`, tube([[x,dir*foot,rise],[x,-dir*.033,height+.067]],.034), 'wood_oak');
    }
    add('crossrail_' + (s+1), cyl(.018,foot*1.76,[x,0,height*.23],'y'), 'wood_bamboo');
  }
  add('hanging_rail', cyl(.038,2*half,[0,0,height],'x'), 'wood_bamboo');
  add('windings', cyl(.044,.077,sides.map(x => [x*(half-.12),0,height]),'x'), 'fabric_twine');
}

function drying(add) {
  trestle(add,1.2,.355,1.92);
  const dyes = ['fabric_indigo','fabric_linen','fabric_turquoise','fabric_oxide'];
  dyes.forEach((dye,i) => {
    const drop = [1.39,.966,1.55,1.18][i];
    // Fold the textile across the bamboo pole, with a shorter tail at the back.
    const cloth = [[.058,1.62],[.054,1.92],[.035,1.962],[0,1.975],[-.035,1.962],[-.054,1.92],
      ...[.17,.42,.74,.916,.94,1].map(t => [-.054,1.92-drop*t])];
    const rows = cloth.map(([y,z],k) => series(11,j => {
      const t = Math.max(0,(5-k)/5) * .12 + Math.max(0,(k-5)/6);
      const ripple = .034*Math.sin(j*1.4+i) + .051*Math.cos(i*5.73+t*6.8);
      return [(i-1.5)*.49+(j-5)*.044, y + t*ripple, z + t*.011*Math.cos(j*1.34)];
    }));
    add('cloth_' + i, sheet(rows), dye);
    add('hem_' + i, sheet(rows.slice(-3,-1).map(row => row.map(([x,y,z]) => [x,y-.005,z]))),
      i === 1 ? 'fabric_indigo' : 'fabric_linen');
  });
}

function grain(add) {
  trestle(add,.75,.304,1.63);
  const maize = [], husks = [], peppers = [];
  for (let strand = 0; strand < 7; strand++) {
    const x = (strand-3)*.163;
    const length = [.87,.68,1.04,.77,.65,1.05,.86][strand];
    add('string_'+strand, cyl(.007,length,[x,0,1.63-length*.5],'z',6), 'fabric_twine');
    add('loop_'+strand, `torus(.052,.009,segs=12) | rot(0,90,0) | move${pt([x,0,1.63])}`, 'fabric_twine');
    for (let j=0; j<Math.floor(length/.107); j++) {
      const a = j*2.4+strand;
      const p = [x+.041*Math.cos(a), .049*Math.sin(a), 1.444-.106*j];
      if (strand===1 || strand===5) peppers.push(p);
      else maize.push(p);
      // Turn each husk inwards so it touches its suspension cord.
      husks.push([x+.42*(p[0]-x), p[1]*.42, p[2]+.077]);
    }
  }
  for (const [label,pts] of [['maize',maize],['chilli',peppers]]) {
    add(label, `sphere(.039,segs=6,at=${list(pts.map(([x,y,z])=>[x,y,z/2.46]))}) | scale(1,1,2.46)`, 'produce_'+label);
  }
  add('husks', cyl(.019,.056,husks,'z',6), 'produce_straw');
}

function tea(add) {
  const legs = corners(.433,.235,.355);
  add('legs', box([.066,.066,.71],legs,.006), 'wood_oak');
  add('long_aprons', box([.96,.04,.094],sides.map(y=>[0,y*.235,.643])), 'wood_lacquer');
  add('side_aprons', box([.041,.49,.087],sides.map(x=>[x*.433,0,.643])), 'wood_lacquer');
  add('braces', box([.055,.52,.053],sides.map(x=>[x*.433,0,.19])), 'wood_oak');
  add('stretcher', box([.91,.044,.055],[0,0,.19]), 'wood_lacquer');
  add('top', box([1.07,.669,.07],[0,0,.722],.008), 'wood_oak');
  add('tea_runner', box([.47,.67,.007],[-.054,0,.76]), 'fabric_indigo');
  add('runner_trim', box([.012,.668,.002],sides.map(s=>[-.054+s*.208,0,.764])), 'fabric_linen');
  const seats = [[.764,.018],[-.764,-.122],[-.214,.567],[.113,-.567]];
  add('seats', box([.335,.329,.05],seats.map(p=>[...p,.42]),.008), 'wood_oak');
  add('stool_feet', box([.041,.041,.402], seats.flatMap(([x,y])=>corners(.114,.114,.201).map(([a,b,z])=>[x+a,y+b,z]))), 'wood_oak');
  add('stool_rails', box([.242,.022,.028], seats.flatMap(([x,y])=>sides.map(s=>[x,y+s*.114,.11]))), 'wood_lacquer');
  add('stool_rungs', box([.022,.245,.028], seats.flatMap(([x,y])=>sides.map(s=>[x+s*.114,y,.15]))), 'wood_lacquer');
  add('pot', body([[.052,.764],[.084,.78],[.094,.82],[.086,.865],[.064,.889],[.065,.902],[.045,.912]],-.054,.02), 'ceramic_teapot');
  add('pot_knob',cyl(.021,.028,[-.054,.02,.921]), 'ceramic_teapot');
  add('pot_handle', tube([[-.13,.02,.867],[-.174,.02,.895],[-.196,.02,.88],[-.202,.02,.842],[-.17,.02,.816],[-.141,.02,.813]],.012), 'ceramic_teapot');
  add('pot_spout',tube([[.013,.02,.805],[.057,.02,.822],[.082,.02,.871],[.127,.02,.893]],.016), 'ceramic_teapot');
  const trays = [[.314,-.131],[-.375,.112],[-.017,-.213],[.031,.201]];
  for (const [i,[x,y]] of trays.entries()) {
    const z = i<2 ? .757 : .764;
    add('cup_'+i, body([[.026,z],[.034,z+.014],[.045,z+.056],[.043,z+.06]],x,y), 'ceramic_celadon');
    add('tea_'+i,cyl(.038,.002,[x,y,z+.061]),'ceramic_tea');
  }
}

function wall(add) {
  const arch = r => series(8,i=>[r*Math.cos(Math.PI*i/4 + Math.PI/8),1.376+r*Math.sin(Math.PI*i/4 + Math.PI/8)]);
  const face = [[-1.8,.22],[1.8,.22],[1.8,2.08],[-1.8,2.08]];
  add('lime_panel',`extrude2d(${list(face)},-.102,.102,holes=[${list(arch(.525).toReversed())}]) | rot(90,0,0)`,'wall_finish');
  const frame = `extrude2d(${list(arch(.59))},-.124,.124,holes=[${list(arch(.512).toReversed())}]) | rot(90,0,0)`;
  add('window_frame',frame,'stone_slate');
  add('centre_frame',`extrude2d(${list(arch(.231))},-.041,.041,holes=[${list(arch(.202).toReversed())}]) | rot(90,0,0)`, 'wood_lacquer');
  for (let i=0; i<8; i++) {
    const a=Math.PI*i/4;
    add('fret_'+i, tube([.209,.482].map(r=>[Math.cos(a)*r,0,1.376+Math.sin(a)*r]),.016), 'wood_lacquer');
    add('petal_'+i, tube([.054,.145,.19,.145,.054].map((r,j)=>{
      const b=a+(j-2)*.168;
      return [Math.cos(b)*r,0,1.376+Math.sin(b)*r];
    }),.005), 'wood_oak');
  }
  add('rosette', cyl(.05,.098,[0,0,1.376],'y'), 'bronze_trim');
  add('feet',box([.588,.24,.221],series(6,i=>[(i-2.5)*.6,0,.1105]),.005),'stone_pier');
  add('cap',box([3.6,.25,.067],[0,0,.246]),'stone_slate');
  add('beam',box([3.6,.244,.079],[0,0,2.073]),'stone_slate');
  const pitch = [[-.17,2.1],[0,2.214],[.17,2.1],[.17,2.142],[0,2.256],[-.17,2.142]];
  add('roof',`extrude2d(${list(pitch)},-1.8,1.8) | rot(90,0,90)`, 'tiles_grey');
  add('tile_rolls', tube([[-1.752,-.155,2.151],[-1.752,0,2.257],[-1.752,.155,2.151]],.028)+' | array(25,(.146,0,0))', 'tiles_grey_roll');
  add('ridge',cyl(.056,3.6,[0,0,2.269],'x'), 'tiles_grey');
}

function well(add) {
  for (let i=0; i<4; i++) {
    const rad = i===3 ? .613 : .574;
    const arc = r=>series(5,j=>[r*Math.cos(.51*j/4),r*Math.sin(.51*j/4)]);
    const profile=[...arc(rad), ...arc(.406).reverse()];
    const stone=`extrude2d(${list(profile)},${n(i*.147)},${n(i*.147+.144)}) | rot(0,0,${i%2*15}) | radial(12,r=0,axis=z)`;
    add('course_'+i,stone,i===3?'stone_rim':i===0?'stone_slate':'stone_pier');
  }
  const lining = r => series(36, i=>[r*Math.cos(i*Math.PI/18),r*Math.sin(i*Math.PI/18)]);
  add('mortar',`extrude2d(${list(lining(.562))},0,.57,holes=[${list(lining(.416).reverse())}])`, 'stone_slate');
  add('water',cyl(.412,.042,[0,0,.108],'z',32),'water_well');
  add('posts',box([.087,.142,1.861],sides.map(s=>[s*.644,0,.9305]),.005), 'wood_oak');
  add('caps',box([.101,.155,.069],sides.map(s=>[s*.644,0,1.853])), 'bronze_iron');
  add('shaft',cyl(.043,1.4,[0,0,1.563],'x'), 'wood_lacquer');
  add('windlass',cyl(.095,.58,[0,0,1.563],'x'), 'wood_bamboo');
  add('rims',cyl(.139,.035,sides.map(s=>[s*.291,0,1.563]),'x'), 'bronze_iron');
  add('rope_roll',cyl(.105,.21,[0,0,1.563],'x'), 'fabric_twine');
  add('coils', cyl(.113,.011,series(12,i=>[.017*i-.096,0,1.563]),'x'), 'fabric_twine');
  add('rope',cyl(.009,.409,[0,-.105,1.356]),'fabric_twine');
  add('bucket',body([[.114,.702],[.14,.96],[.132,.98]],0,-.105,12), 'wood_bamboo');
  add('bands', ring(.123,.01,[0,-.105,.781]), 'bronze_iron');
  add('bucket_rim',ring(.138,.01,[0,-.105,.952]),'bronze_iron');
  add('handle',tube([[-.134,-.105,.938],[-.132,-.105,1.073],[0,-.105,1.16],[.132,-.105,1.073],[.134,-.105,.938]],.011), 'bronze_iron');
}

function cart(add) {
  add('bed',box([1.198,.139,.065],series(5,j=>[-.32,(j-2)*.143,.442]),.004),'wood_oak');
  add('shafts',box([1.88,.061,.074],sides.map(s=>[.013,s*.24,.386]),.005),'wood_lacquer');
  add('rests',box([.068,.061,.369],sides.map(s=>[.2,s*.24,.1845])),'wood_lacquer');
  add('grips',cyl(.037,.23,sides.map(s=>[.88,s*.24,.386]),'x'),'wood_bamboo');
  add('uprights',box([.044,.04,.355],sides.flatMap(s=>[-.89,-.49,-.09,.24].map(x=>[x,s*.35,.605]))),'wood_lacquer');
  add('boards',box([1.198,.033,.074],sides.flatMap(s=>[.511,.605,.699].map(z=>[-.32,s*.326,z]))),'wood_bamboo');
  add('ends',box([.033,.636,.074],sides.flatMap(s=>[.511,.605,.699].map(z=>[-.32+s*.56,0,z]))),'wood_oak');
  add('axle',cyl(.031,.984,[-.45,0,.331],'y'),'bronze_iron');
  add('hub',cyl(.068,.119,sides.map(s=>[-.45,s*.426,.331]),'y'),'wood_oak');
  const wheel = r=>series(32,i=>[r*Math.cos(i*Math.PI/16),r*Math.sin(i*Math.PI/16)]);
  for (const s of sides) {
    const offset = ` | rot(90,0,0) | move${pt([-.45,s*.432,.331])}`;
    const annulus = (r,h,t) => `extrude2d(${list(wheel(r))},${-t},${t},holes=[${list(wheel(h).reverse())}])`+offset;
    add('rim_'+(s+1),annulus(.32,.279,.029),'wood_oak');
    add('tyre_'+(s+1),annulus(.331,.319,.031),'bronze_iron');
    add('spokes_'+(s+1), 'box(.24,.024,.028,at=(.168,0,0)) | radial(12,r=0,axis=z)' + offset,'wood_bamboo');
  }
  for (const [i,x] of [-.68,-.425,-.163,.09].entries()) {
    add('jar_'+i, body([[.06,.465],[.083,.521],[.114,.679],[.101,.76],[.068,.812],[.072,.841]],x,.111), 'ceramic_teapot');
    add('cloth_'+i, cyl(.079,.047,[x,.111,.841],'z',10), i%2?'fabric_oxide':'fabric_linen');
    add('tie_'+i, ring(.079,.006,[x,.111,.84]),'fabric_twine');
  }
}

function lantern(add) {
  add('base',box([.572,.574,.118],[0,0,.059],.014),'stone_slate');
  add('plinth',body([[.251,.112],[.231,.182],[.154,.229],[.152,.25]],0,0,8),'stone_rim');
  add('post',cyl(.078,1.261,[0,0,.861],'z',8),'wood_lacquer');
  add('bands',cyl(.087,.046,[.275,.351,1.345,1.457].map(z=>[0,0,z]),'z',8),'bronze_trim');
  add('trays',cyl(.286,.052,[1.491,2.111].map(z=>[0,0,z]),'z',8),'wood_lacquer');
  add('silk',body([[.205,1.507],[.239,1.574],[.239,2.02],[.205,2.107]],0,0,8),'lantern_silk');
  add('frame','cyl(.014,.592,segs=8,at=(.241,0,1.804)) | radial(8,r=0,axis=z)','wood_lacquer');
  add('trim',cyl(.249,.018,[1.546,1.597,2.006,2.061].map(z=>[0,0,z]),'z',8),'bronze_trim');
  add('hood',body([[.324,2.137],[.324,2.171],[.239,2.197],[.137,2.255],[.04,2.348]],0,0,8),'tiles_grey');
  add('hood_ribs',tube([[.319,0,2.19],[.235,0,2.2],[.133,0,2.261],[.035,0,2.349]],.013)+' | radial(8,r=0,axis=z)','bronze_trim');
  add('finial',body([[.056,2.342],[.04,2.369],[.061,2.41],[.035,2.452],[.008,2.488]],0,0,12),'bronze_trim');
}

const builders = { stall, tea, wall, well, drying, cart, grain, lantern };

export function buildPieceScript(kind) {
  if (typeof kind !== 'string' || !Object.hasOwn(builders,kind)) throw new RangeError('Unknown furnishing');
  const root = 'piece_' + kind;
  const lines = ['units("m")'];
  builders[kind]((name, geometry, material) => {
    const roughness = /^(water|ceramic)/.test(material) ? .26 : .78;
    const mat = `mat("${material}", color=${pt(colors[material])}, roughness=${roughness})`;
    lines.push(`${root}_${name} = ${geometry} | ${mat} | group("${root}")`);
  });
  return lines.join('\n') + '\n';
}
