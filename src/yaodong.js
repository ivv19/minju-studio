const palette = {
  brick_loess: [.79, .54, .34],
  brick_bank: [.73, .48, .29],
  brick_ochre: [.68, .43, .25],
  brick_chalk: [.94, .8, .65],
  brick_sun: [.88, .66, .46],
  brick_dark: [.45, .275, .18],
  stone_footer: [.49, .44, .38],
  stone_threshold: [.62, .54, .46],
  stone_arch: [.56, .47, .415],
  stone_buff: [.63, .535, .445],
  stone_cool: [.45, .425, .4],
  wood_walnut: [.27, .145, .087],
  wood_lacquer: [.53, .21, .11],
  wood_chestnut: [.425, .2, .11],
  shadowed_recess: [.76, .53, .26],
  green_leaf_paper: [.59, .038, .015],
  green_leaf_straw: [.71, .551, .269],
  green_leaf_sage: [.424, .443, .185],
  green_leaf_pepper: [.83, .073, .017],
  green_leaf_grain: [.98, .615, .105],
  bronze_pull: [.79, .571, .215],
  tiles_crowns: [.31, .29, .248],
};

const n = x => Number(x.toFixed(5));
const tuple = p => '(' + p.map(n).join(',') + ')';
const points = ps => '[' + ps.map(tuple).join(',') + ']';
const seq = (count, fn) => Array.from({ length: count }, (_, i) => fn(i));
const sides = [-1, 1];
const box = (size, at, bevel = 0) =>
  `box(${size.map(n)}, at=${Array.isArray(at[0]) ? points(at) : tuple(at)})` +
  (bevel ? ` | bevel(all, ${n(bevel)})` : '');
const cylinder = (radius, length, at, axis = 'z', count = 12) =>
  `cyl(${n(radius)}, ${n(length)}, at=${points(at)}, axis=${axis}, segs=${count})`;
const tube = (path, radius) => `tube(${points(path)}, r=${n(radius)}, segs=8)`;

// Front elevation in X,Z, from the outer face to the back. Sculta's
// extrude2d works in X,Y, so rotate the resulting prism into place.
function elevation(profile, front, back) {
  return `extrude2d(${points(profile)}, ${n(-back)}, ${n(-front)}) | rot(90,0,0)`;
}

function arch(x, spring, radius, segments = 48) {
  return seq(segments + 1, i => {
    const angle = Math.PI * i / segments;
    return [x - radius * Math.cos(angle), spring + radius * Math.sin(angle)];
  });
}

function reveal(x, spring, inner, outer) {
  return [[x - outer, 0], ...arch(x, spring, outer), [x + outer, 0],
    [x + inner, 0], ...arch(x, spring, inner).reverse(), [x - inner, 0]];
}

function buildCliff(add, { width, depth }, bays, cornice) {
  const half = width / 2;
  const front = -depth / 2;
  const openings = bays.flatMap(({ x, spring, radius }) => {
    const r = radius + .185;
    return [[x - r, 0], ...arch(x, spring, r), [x + r, 0]];
  });
  const group = 'cliff';
  const wall = [[-half, 0], ...openings, [half, 0], [half, cornice], [-half, cornice]];
  add(group, 'cut_loess', elevation(wall, front, front + 1.12), 'brick_loess');
  const bankFoot = [
    [-half, front + 1.12], [half, front + 1.12],
    [half - .22, front + depth * .42], [half - .43, front + depth * .84],
    [half - .71, front + depth], [-half + .58, front + depth],
    [-half + .34, front + depth * .84], [-half + .17, front + depth * .41],
  ];
  add(group, 'loess_mass', `extrude2d(${points(bankFoot)}, 0, ${n(cornice - .01)})`, 'brick_bank');
  add(group, 'drip_shelf', box([width + .14, .37, .119], [0, front - .083, cornice - .099], .013), 'stone_buff');
  add(group, 'drip_lip', box([width + .23, .563, .102], [0, front - .096, cornice], .014), 'tiles_crowns');
  const corbels = Math.ceil(width / .236);
  const teeth = seq(corbels, i => [((i + .5) / corbels - .5) * width, front - .094, cornice - .242]);
  add(group, 'brick_corbels', box([.114, .22, .181], teeth, .009), 'stone_arch');

  // Cross sections follow one another up the bank, with a shallow lip in
  // front, two uneven loess terraces, and a higher, eroded rear crest.
  const bank = (label, outline, y, d, material) => {
    const profile = [[outline[0][0] * half, cornice - .074], [outline.at(-1)[0] * half, cornice - .074],
      ...outline.toReversed().map(([x, z]) => [x * half, cornice + z])];
    add(group, label, elevation(profile, front + depth * y, front + depth * (y + d)), material);
  };
  bank('parapet', [[-.997,.264],[-.812,.31],[-.527,.24],[-.22,.25],[.1,.34],[.45,.24],[.78,.25],[.997,.207]], .004, .045, 'brick_sun');
  bank('upper_bank', [[-.947,.17],[-.93,.51],[-.77,.7],[-.515,.63],[-.256,.82],[.124,.69],[.366,.39],[.554,.34],[.75,.524],[.91,.363],[.921,.131]], .23, .71, 'brick_loess');
  bank('high_bank', [[-.928,.22],[-.89,.92],[-.807,1.368],[-.578,1.54],[-.44,1.413],[-.325,1.627],[-.16,1.308],[.06,1.247],[.24,.874],[.44,.86],[.593,.666],[.811,.835],[.876,.487],[.91,.138]], .468, .509, 'brick_bank');
  bank('crest', [[-.86,.5],[-.783,1.85],[-.678,2.052],[-.54,2.142],[-.31,2.104],[-.228,1.884],[-.11,1.693],[.199,1.47],[.378,1.116],[.71,.914],[.797,.46]], .71, .261, 'brick_ochre');
  for (const side of sides) {
    for (let i = 0; i < 6; i++) {
      const x = (half - .45) * side;
      const y = front + depth * (.25 + i * .122);
      const shape = seq(10, j => {
        const angle = j * Math.PI / 5;
        return [Math.cos(angle) * (.86 + .18 * Math.sin(i * 1.7 + j)), Math.sin(angle) * .113 * depth];
      });
      const height = cornice + i * .235 - .55;
      const levels = [[0,1,0], [height * .37, .92,.02], [height * .92, .72,.21], [height, .22,.33]];
      const sections = levels.map(([z, scale, inset]) => {
        const rim = shape.map(([dx, dy]) => [x + dx * scale - side * inset, y + dy * scale]);
        return `(${n(z)}, ${points(rim)})`;
      });
      add('cliff/erosion', (side < 0 ? 'west' : 'east') + '_buttress_' + i,
        `loft([${sections}], segs=16)`, i % 3 ? 'brick_bank' : 'brick_ochre');
    }
  }
  const grass = [
    [-.903,.318,.42],[-.819,.343,.583],[-.581,.393,.53],[-.507,.334,.54],
    [-.327,.564,1.51],[-.47,.608,1.381],[-.583,.819,1.991],[-.649,.773,1.933],
    [-.68,.78,1.95],[-.028,.515,1.148],[.03,.633,1.134],[.28,.634,.755],
    [.663,.373,.35],[.711,.345,.36],[.847,.432,.278],[.751,.595,.674],
  ];
  for (const [index, [x, y, z]] of grass.entries()) {
    const h = .28 + .19 * Math.sin(index * 2.31) ** 2;
    const blade = [[.012,0,0],[.12,h*.195,h*.67],[.34,-.04,h]];
    const tuft = `sweep([(-.021,0), (0,.01), (.021,0), (0,-.01)], ${points(blade)}, scale_end=.13) | radial(11, r=0, axis=z)`;
    add('cliff/grass', 'tuft_' + index, `${tuft} | move${tuple([x * half, front + y * depth, cornice + z])}`,
      index % 3 === 0 ? 'green_leaf_straw' : 'green_leaf_sage');
  }
  for (const side of sides) {
    const x = half * (side < 0 ? -.69 : .64);
    const y = front + (side < 0 ? .207 : .168) * depth;
    const height = side < 0 ? 2.235 : 1.686;
    const name = side < 0 ? 'west' : 'east';
    const chimney = 'hearth/' + name;
    const stem = [[.266, 0], [.265, .24], [.185, height - .19], [.182, height], [.113, height], [.108, .04]];
    add(chimney, name + '_flue', `revolve(${points(stem)}, segs=12) | move${tuple([x, y, cornice - .03])}`, 'brick_dark');
    add(chimney, name + '_flue_collar', cylinder(.242, .122, [[x, y, cornice + height - .159]]), 'brick_ochre');
    const uprights = sides.flatMap(dx => sides.map(dy => [x + dx * .117, y + dy * .117, cornice + height + .042]));
    add(chimney, name + '_flue_vents', box([.064,.064,.19], uprights), 'stone_cool');
    add(chimney, name + '_flue_cap', box([.501,.5,.086], [x, y, cornice + height + .171], .018), 'tiles_crowns');
  }
}

function buildArch(add, { name, x, spring, radius }, front) {
  const group = 'vaults/' + name + '/masonry';
  const part = (label, shape, material) => add(group, name + '_' + label, shape, material);
  part('vault_lining', elevation(reveal(x, spring, radius - .06, radius + .21), front - .035, front + .76), 'brick_chalk');
  part('mortar', elevation(reveal(x, spring, radius - .026, radius + .221), front - .085, front + .04), 'stone_cool');
  const count = 25;
  const materials = ['stone_arch', 'stone_buff', 'stone_cool', 'stone_arch', 'stone_threshold'];
  const point = (r, angle) => [x + r * Math.cos(angle), spring + r * Math.sin(angle)];
  for (let i = 0; i < count; i++) {
    const key = i === (count - 1) / 2;
    const inner = radius + (key ? -.048 : -.014);
    const outer = radius + (key ? .293 : .208);
    const a = (i + .026) * Math.PI / count;
    const b = (i + .974) * Math.PI / count;
    const wedge = [point(inner, a), point(outer, a), point(outer, b), point(inner, b)];
    const stone = elevation(wedge, front - (key ? .189 : .143 + .006 * Math.cos(i * 15)), front - .07);
    part(key ? 'keystone' : 'voussoir_' + i, stone, key ? 'brick_sun' : materials[(i * 7 + Math.floor(i / 4)) % materials.length]);
  }
  const jambs = sides.map(side => x + side * (radius + .098));
  const pitch = (spring - .415) / 7;
  const courses = seq(7, i => jambs.map(j => [j, front - .107, .31 + pitch * (i + .5)]));
  part('jambs', box([.217, .096, pitch - .009], courses.filter((_, i) => i % 2 === 0).flat(), .004), 'stone_arch');
  part('jamb_bonds', box([.225, .09, pitch - .009], courses.filter((_, i) => i % 2 === 1).flat(), .004), 'stone_buff');
  part('springers', box([.311, .215, .096], jambs.map(j => [j, front - .092, spring - .054]), .009), 'stone_threshold');
  part('footings', box([.304, .215, .322], jambs.map(j => [j, front - .092, .161]), .011), 'stone_footer');
}

function buildJoinery(add, { name, x, spring, radius, side }, front) {
  const group = 'vaults/' + name + '/joinery';
  const part = (label, shape, material) => add(group, name + '_' + label, shape, material);
  const y = front + .45 + (side < 0 ? .17 : side > 0 ? .23 : .035);
  const r = radius - .055;
  const paper = [[x - r, .144], [x + r, .144], ...arch(x, spring, r).reverse()];
  part('paper', elevation(paper, y, y + .079), 'shadowed_recess');
  part('bent_frame', elevation(reveal(x, spring, r - .071, r + .013), y - .135, y + .008), 'wood_walnut');
  part('transom', box([r * 2, .162, .112], [x, y - .067, spring], .007), 'wood_chestnut');
  part('transom_trim', box([r * 2, .044, .031], [x, y - .145, spring - .025]), 'wood_walnut');
  const fan = r * .345;
  const arc = (rad, z = spring) => arch(x, z, rad).map(([u, v]) => [u, y - .069, v]);
  part('fanlight_arch', tube(arc(r - .16), .022), 'wood_chestnut');
  const ray = (distance, angle) => [x + distance * Math.cos(angle), y - .068, spring + distance * Math.sin(angle)];
  if (side < 0) {
    for (let i = -6; i <= 6; i++) {
      const dx = i * (r - .066) / 7;
      const h = Math.sqrt((r - .066) ** 2 - dx ** 2);
      part('upright_' + (i + 6), box([.032, .045, h], [x + dx, y - .08, spring + h / 2]), 'wood_walnut');
    }
    for (let i = 1; i < 5; i++) {
      const dz = i * (r - .066) / 5;
      const w = Math.sqrt((r - .066) ** 2 - dz ** 2);
      part('crosspiece_' + i, box([w * 2, .043, .037], [x, y - .088, spring + dz]), 'wood_walnut');
    }
  } else {
    part('fanlight_sill', tube(arc(fan), .033), 'wood_walnut');
    const count = side ? 10 : 16;
    for (let i = 1; i < count; i++) {
      const angle = i * Math.PI / count;
      part('spoke_' + i, tube([ray(i % 2 ? .045 : fan, angle), ray(r - .047, angle)], i === count / 2 ? .032 : .018), 'wood_walnut');
    }
    part('sun', cylinder(.114, .083, [[x, y - .132, spring + .062]], 'y', 16), 'green_leaf_paper');
  }

  // Doors hinge away from the centre on the two smaller chambers.
  const offset = side * (r - .52) * .24;
  const door = x + offset;
  const span = side ? .879 : 1.06;
  const top = 2.145;
  const posts = sides.map(sign => door + sign * span / 2);
  part('stiles', box([.095, .144, spring - .08], posts.map(u => [u, y - .074, (spring + .08) / 2]), .007), 'wood_walnut');
  part('leaf', box([span / 2 - .05, .073, top - .183], sides.map(sign => [door + sign * (span / 4 - .022), y - .035, (top + .155) / 2]), .006), 'wood_chestnut');
  part('seam', box([.036, .036, top - .199], sides.map(sign => [door + sign * .024, y - .086, (top + .155) / 2])), 'wood_walnut');
  part('panels', box([span / 2 - .119, .025, .483], sides.flatMap(sign => [.56, 1.22, 1.78].map(z => [door + sign * span / 4, y - .079, z])), .007), 'wood_lacquer');
  part('latch', cylinder(.049, .044, sides.map(sign => [door + sign * .092, y - .11, 1.145]), 'y'), 'bronze_pull');
  part('lintel', box([span + .164, .164, .124], [door, y - .1, top], .01), 'wood_walnut');
  part('vermilion', box([.072, .012, 1.67], posts.map(j => [j, y - .153, 1.19])), 'green_leaf_paper');
  const ornaments = posts.flatMap(j => seq(7, i => [j, y - .161, .535 + i * .214]));
  part('seals', cylinder(.019, .012, ornaments, 'y', 5), 'bronze_pull');
  for (const sign of sides) {
    const ring = seq(21, i => [door + .092 * sign + .049 * Math.sin(i * Math.PI / 10), y - .147, 1.096 + .049 * Math.cos(i * Math.PI / 10)]);
    part('knocker_' + (sign < 0 ? 'left' : 'right'), tube(ring, .009), 'bronze_pull');
  }
  for (const sign of sides) {
    const label = sign < 0 ? 'left_' : 'right_';
    const opening = r - .12 - span / 2 - offset * sign;
    const cx = x + sign * (r - .07 - opening / 2);
    part(label + 'dado', box([opening + .01, .131, .729], [cx, y - .057, .443], .009), 'brick_sun');
    part(label + 'sill', box([opening + .035, .267, .09], [cx, y - .106, .826], .01), 'stone_threshold');
    const grid = Math.max(3, Math.round(opening / .143));
    const mullions = seq(grid - 1, i => [cx + opening * ((i + 1) / grid - .5), y - .082, (spring + .84) / 2]);
    part(label + 'mullions', box([.028, .047, spring - .868], mullions), 'wood_walnut');
    const rails = seq(6, i => [cx, y - .075, .89 + (spring - .95) * (i + 1) / 7]);
    part(label + 'lattice', box([opening, .055, .029], rails), 'wood_walnut');
    const ornament = [[cx, 1.26], [cx + .107, 1.381], [cx, 1.502], [cx - .107, 1.381]];
    part(label + 'paper_cut', elevation(ornament, y - .112, y - .1), 'green_leaf_paper');
    const flower = seq(8, i => [cx + .042 * Math.cos(i * Math.PI / 4), y - .117, 1.381 + .042 * Math.sin(i * Math.PI / 4)]);
    part(label + 'plum', cylinder(.012, .011, flower, 'y', 6), 'bronze_pull');
  }
  const risers = [[x, front - .184, .046], [x, front + .053, .046]];
  part('steps', box([r * 2 + .118, .234, .092], risers, .009), 'stone_footer');
  part('landing', box([r * 2, y - front + .232, .129], [x, (y + front - .11) / 2, .089], .009), 'stone_threshold');
}

function harvest(add, pitch, front) {
  const group = 'courtyard/harvest';
  const x = -.5 * pitch;
  const y = front - .27;
  add(group, 'drying_rail', cylinder(.036, .791, [[x, y, 2.951]], 'x'), 'wood_chestnut');
  const brackets = sides.map(sign => [x + .319 * sign, y + .12, 2.912]);
  add(group, 'drying_arms', box([.064, .343, .077], brackets), 'wood_walnut');
  for (let i = 0; i < 4; i++) {
    const px = x + .165 * (i - 1.5);
    const length = 1.27 + i * .077;
    add(group, 'twine_' + i, cylinder(.011, length, [[px, y, 2.954 - length / 2]]), 'green_leaf_straw');
    const cobs = seq(21, j => {
      const a = j * 2.4 + i;
      return [px + Math.cos(a) * .054, y + Math.sin(a) * .054, 2.781 - j * (length - .232) / 20];
    });
    const size = i === 1 ? .044 : .031;
    const shape = `cyl(${size}, .143, at=${points(cobs)}, segs=7)`;
    add(group, 'garland_' + i, shape, i === 1 ? 'green_leaf_grain' : 'green_leaf_pepper');
  }
}

function courtyard(add, width, front, bays) {
  for (const side of sides) {
    const x = side * (width / 2 - .22);
    const name = side < 0 ? 'west' : 'east';
    const group = 'courtyard/' + name;
    const length = side < 0 ? 3.86 : 3.16;
    const height = side < 0 ? 1.08 : .79;
    const y = front - length / 2;
    add(group, name + '_toe', box([.422, length, .226], [x, y, .113], .019), 'stone_footer');
    add(group, name + '_wall', box([.343, length, height - .206], [x, y, height / 2 + .103], .024), 'brick_loess');
    const caps = Math.ceil(length / .52);
    add(group, name + '_coping', box([.429, length / caps - .009, .098], seq(caps, i => [x, front - length * (i + .5) / caps, height + .04]), .009), 'stone_buff');
    add(group, name + '_pier', box([.461, .458, height + .26], [x, front - length + .19, height / 2 + .13], .017), 'brick_ochre');
    add(group, name + '_pier_cap', box([.56, .556, .11], [x, front - length + .19, height + .29], .014), 'stone_arch');
  }
  const ends = [-width / 2, ...bays.flatMap(bay => [bay.x - bay.radius - .25, bay.x + bay.radius + .25]), width / 2];
  for (let i = 0; i < ends.length; i += 2) {
    const span = ends[i + 1] - ends[i];
    const mid = (ends[i] + ends[i + 1]) / 2;
    add('courtyard', 'plinth_' + i, box([span - .012, .157, .303], [mid, front - .067, .154], .013), 'stone_footer');
    add('courtyard', 'bond_' + i, box([span, .177, .08], [mid, front - .069, .339], .011), 'stone_buff');
  }
}

export function buildYaodongScript({ width, depth }) {
  const lines = ['units("m")'];
  const add = (group, label, shape, material) => {
    lines.push(`yd_${label} = ${shape} | mat("${material}", color=${tuple(palette[material])}, roughness=0.83) | group("yaodong/${group}")`);
  };
  const count = width >= 20 ? 5 : 3;
  const pitch = width / count;
  const bays = seq(count, i => {
    const side = i - (count - 1) / 2;
    return {
      name: side === 0 ? 'main' : (side < 0 ? 'west_' : 'east_') + Math.abs(side),
      x: side * pitch,
      spring: side === 0 ? 2.356 : 2.248,
      radius: Math.min(1.835, pitch * .34) * (side ? .903 : 1),
      side: Math.sign(side),
    };
  });
  const front = -depth / 2;
  const cornice = bays[(count - 1) / 2].radius + 3.134;
  buildCliff(add, { width, depth }, bays, cornice);
  for (const bay of bays) {
    buildArch(add, bay, front);
    buildJoinery(add, bay, front);
  }
  courtyard(add, width, front, bays);
  harvest(add, pitch, front);
  return lines.join('\n') + '\n';
}
