const palette = {
  wood: [0.31, 0.20, 0.135],
  lantern_silk: [0.93, 0.155, 0.065],
  silk_tassel: [0.66, 0.105, 0.055],
  bronze: [0.61, 0.39, 0.18],
  stone: [0.52, 0.525, 0.51],
  stone_coping: [0.395, 0.42, 0.43],
  wall_finish: [0.90, 0.89, 0.86],
  tiles_lane: [0.215, 0.245, 0.255],
  tiles_lane_roll: [0.29, 0.305, 0.32],
  brick_pot: [0.53, 0.275, 0.18],
  brick_rim: [0.66, 0.37, 0.24],
  soil: [0.17, 0.13, 0.085],
  green_leaf_deep: [0.16, 0.32, 0.16],
  green_leaf_jade: [0.24, 0.445, 0.22],
  green_leaf_spring: [0.39, 0.55, 0.235],
};

function num(value) {
  return Number(value.toFixed(4));
}

function tuple(values) {
  return `(${values.map(num).join(', ')})`;
}

function points(values) {
  return `[${values.map(tuple).join(', ')}]`;
}

function box(size, placement) {
  const at = Array.isArray(placement[0]) ? points(placement) : tuple(placement);
  return `box(${size.map(num).join(', ')}, at=${at})`;
}

function repeat(part, count, spacing) {
  return count > 1 ? `${part} | array(${count}, (0, ${num(spacing)}, 0))` : part;
}

function addLanterns(add, side, x, y, count, step, suffix = '', rise = 0) {
  const label = (side < 0 ? 'west' : 'east') + suffix;
  const group = `lanterns/${label}`;
  const lampX = x - side * 0.607;
  const railX = x - side * 0.329;
  function part(name, expression, material) {
    const place = repeat(expression, count, step) + (rise ? ' | move(0,0,' + num(rise) + ')' : '');
    add(group, `${label}_${name}`, place, material);
  }
  part('lamp_wall_bracket', box([0.102, 0.127, 0.43], [x - side * 0.043, y, 3.012]), 'wood');
  part('lamp_arm', box([0.696, 0.081, 0.078], [railX, y, 3.174]), 'wood');
  const brace = [[x - side * 0.055, y, 2.86], [x - side * 0.424, y, 3.163]];
  part('lamp_brace', `tube(${points(brace)}, r=0.03, segs=8)`, 'wood');
  part('lamp_hook', `cyl(0.014, 0.243, segs=8, at=${tuple([lampX, y, 3.03])})`, 'bronze');
  const silk = [[0.104, 2.336], [0.153, 2.353], [0.207, 2.417], [0.235, 2.507],
    [0.243, 2.624], [0.231, 2.737], [0.198, 2.816], [0.145, 2.864], [0.102, 2.88]];
  part('lantern_body', `revolve(${points(silk)}, segs=20) | move${tuple([lampX, y, 0])}`, 'lantern_silk');
  const ribs = silk.map(([r, z]) => [r + 0.001, 0, z]);
  const cage = `tube(${points(ribs)}, r=0.005, segs=6) | radial(10, r=0, axis=z)`;
  part('lantern_ribs', `${cage} | move${tuple([lampX, y, 0])}`, 'silk_tassel');
  const caps = [2.326, 2.90].map(z => [lampX, y, z]);
  part('lantern_caps', `cyl(0.124, 0.062, segs=16, at=${points(caps)})`, 'bronze');
  const trims = [2.357, 2.852].map(z => [lampX, y, z]);
  part('lantern_trim', `cyl(0.157, 0.021, segs=20, at=${points(trims)})`, 'bronze');
  const knot = [[0.018, 2.049], [0.033, 2.071], [0.026, 2.154], [0.019, 2.197], [0.048, 2.229], [0.036, 2.265], [0.018, 2.285], [0.018, 2.308]];
  part('lantern_tassel', `revolve(${points(knot)}, segs=12) | move${tuple([lampX, y, 0])}`, 'silk_tassel');
  const fibres = Array.from({ length: 7 }, (_, i) => [lampX + 0.032 * Math.cos(i * 0.898), y + 0.032 * Math.sin(i * 0.898), 2.117]);
  part('tassel_threads', `cyl(0.008, 0.154, segs=6, at=${points(fibres)})`, 'silk_tassel');
}

function blade(x, y, phase, index) {
  const angle = phase + 2.4 * index;
  const length = 0.198 + 0.124 * Math.cos(index * 1.543) ** 2;
  const height = 0.28 + 0.24 * Math.sin(index * 2.208) ** 2;
  const rows = [[0.0, 0.008, 0.0], [0.24, 0.033, 0.58], [0.6, 0.043, 0.93], [0.87, 0.025, 1], [1, 0.004, 0.79]];
  const surface = rows.map(([along, halfWidth, rise]) => {
    const distance = 0.015 + length * along;
    return points([-1, 0, 1].map(offset => [
      x + distance * Math.cos(angle) - offset * halfWidth * Math.sin(angle),
      y + distance * Math.sin(angle) + offset * halfWidth * Math.cos(angle),
      0.355 + rise * height + Math.abs(offset) * halfWidth * 0.43,
    ]));
  });
  return `sheet([${surface.join(', ')}], t=0.003)`;
}

function addPlanters(add, side, x, y, count, step, suffix = '') {
  const label = (side < 0 ? 'west' : 'east') + suffix;
  const group = `pots/${label}`;
  const profile = [[0.104, 0.012], [0.109, 0.033], [0.133, 0.065], [0.181, 0.253],
    [0.178, 0.317], [0.183, 0.356], [0.18, 0.389]];
  function part(name, expression, material) {
    add(group, `${label}_${name}`, repeat(expression, count, step), material);
  }
  part('planter_body', `revolve(${points(profile)}, segs=18) | move${tuple([x, y, 0])}`, 'brick_pot');
  part('planter_lip', `cyl(0.192, 0.045, segs=18, at=${tuple([x, y, 0.367])})`, 'brick_rim');
  part('planter_soil', `cyl(0.157, 0.021, segs=18, at=${tuple([x, y, 0.381])})`, 'soil');
  const leaves = ['green_leaf_deep', 'green_leaf_jade', 'green_leaf_spring'];
  for (let index = 0; index < 13; index++) {
    part(`leaf_${index + 1}`, blade(x, y, side, index), leaves[index % leaves.length]);
  }
}

function addMoonGate(add, width, y, extra = 0) {
  const group = 'end_screen';
  const half = width / 2 + 2.45 + extra;
  const top = 3.08;
  const radius = 1.26;
  const axis = 1.06;
  const angle = Math.asin(axis / radius);
  function curve(r) {
    const cut = Math.asin(axis / r);
    return Array.from({ length: 55 }, (_, index) => {
      const a = Math.PI + cut - (Math.PI + 2 * cut) * index / 54;
      return [r * Math.cos(a), axis + r * Math.sin(a)];
    });
  }
  const arch = curve(radius);
  // The plaster opening sits behind the stone reveal without coplanar faces.
  const profile = [[-half, 0], ...curve(radius + .03), [half, 0], [half, top], [-half, top]];
  const centres = [-1, 1].map(sign => sign * (half + radius + 0.22) / 2);
  const holes = centres.map(x => [[x - 0.374, 1.03], [x - 0.374, 1.921], [x + 0.374, 1.921], [x + 0.374, 1.03]]);
  const body = `extrude2d(${points(profile)}, -0.143, 0.143, holes=[${holes.map(points).join(', ')}])`;
  add(group, 'moon_gate_screen', `${body} | rot(90,0,0) | move(0,${num(y)},0)`, 'wall_finish');
  const archivolt = [...curve(radius + 0.153), ...arch.toReversed()];
  const archRing = `extrude2d(${points(archivolt)}, -0.184, 0.184)`;
  add(group, 'stone_archivolt', `${archRing} | rot(90,0,0) | move(0,${num(y)},0)`, 'stone_coping');
  const spring = Math.cos(angle) * radius;
  const inner = spring + 0.518;
  const bases = [-1, 1].map(sign => [sign * (inner + half) / 2, y, 0.18]);
  add(group, 'screen_base_course', box([half - inner, 0.352, 0.36], bases), 'stone');
  const topRails = centres.flatMap(x => [1.008, 1.943].map(z => [x, y, z]));
  const uprights = centres.flatMap(x => [-0.395, 0.395].map(dx => [x + dx, y, 1.475]));
  add(group, 'screen_window_sills', box([0.915, 0.372, 0.079], topRails), 'stone_coping');
  add(group, 'screen_window_jambs', box([0.074, 0.341, 0.91], uprights), 'stone_coping');
  const lattice = centres.flatMap(x => [-0.24, -0.12, 0, 0.12, 0.24].map(dx => [x + dx, y, 1.475]));
  const crossbars = centres.flatMap(x => [1.215, 1.737].map(z => [x, y, z]));
  add(group, 'screen_lattice', box([0.032, 0.10, 0.89], lattice), 'wood');
  add(group, 'screen_lattice_rails', box([0.74, 0.094, 0.032], crossbars), 'wood');
  add(group, 'screen_eave_beam', box([2 * half + 0.134, 0.403, 0.107], [0, y, top]), 'stone_coping');
  const coping = [[-0.321, top + 0.036], [0, top + 0.173], [0.321, top + 0.036], [0.321, top + 0.108], [0, top + 0.245], [-0.321, top + 0.108]];
  add(group, 'screen_roof', `extrude2d(${points(coping)}, ${num(-half - 0.09)}, ${num(half + 0.09)}) | rot(90,0,90) | move(0,${num(y)},0)`, 'tiles_lane');
  const rolls = Math.ceil(2 * half / 0.153);
  const path = [[-half, y - 0.337, top + 0.106], [-half, y, top + 0.253], [-half, y + 0.337, top + 0.106]];
  add(group, 'screen_cover_tiles', `tube(${points(path)}, r=0.047, segs=8) | array(${rolls + 1}, (${num(2 * half / rolls)},0,0))`, 'tiles_lane_roll');
  add(group, 'screen_ridge', `cyl(0.079, ${num(2 * half + 0.237)}, segs=12, axis=x, at=${tuple([0, y, top + 0.27])})`, 'tiles_lane');
}

function dressLots(add, spec, lots) {
  const stride = spec.width + 1.1;
  for (const [index, lot] of lots.entries()) {
    const { i, side, front, type, y, doorY, span, scale } = lot;
    const suffix = '_' + (i + 1);
    const openSide = doorY === y ? side : Math.sign(y - doorY);
    if (type === 'house') {
      const lamp = doorY + openSide * (Math.min(1.34, spec.width * .26) / 2 + .34) * scale[0];
      addLanterns(add, side, front, lamp, 1, 0, suffix, 3 * (scale[2] - 1));
    } else if (type === 'teahouse') {
      // The tea shop has an open colonnade. Fasten both lamps to its outer posts.
      for (const s of [-1, 1]) {
        addLanterns(add, side, front, y + s * (span - .323) / 2, 1, 0, suffix + (s < 0 ? '_a' : '_b'));
      }
    }
    if ((i + (side < 0 ? 0 : 1)) % 2 === 0) {
      const x = type === 'pavilion' ? front : front - side * .49;
      addPlanters(add, side, x, y + openSide * (span / 2 - .335), 1, 0, suffix);
    }
    const next = lots[index + 1];
    if (!next || next.side !== side || type === 'pavilion' || next.type === 'pavilion') continue;
    // Set the courtyard wall just behind the deeper of the two neighbouring fronts.
    const x = side * (Math.max(Math.abs(front), Math.abs(next.front)) + .52);
    const start = y + span / 2;
    const end = next.y - next.span / 2;
    const height = (i % 2 === 0 ? 1.74 : 2.15);
    const center = (start + end) / 2;
    const length = end - start + .036;
    const panel = (name, thickness, z, h, material) => {
      add('garden_walls', 'wall_' + index + '_' + name,
        box([thickness, length, h], [x, center, z + h / 2]), material);
    };
    panel('foot',.307,0,.23,'stone');
    panel('plaster',.214,.226,height-.226,'wall_finish');
    panel('coping',.376,height,.087,'tiles_lane');
    const rolls = Math.ceil(length / .154);
    const path = [[x-.191, start, height+.083],[x,start,height+.159],[x+.191,start,height+.083]];
    add('garden_walls', 'wall_' + index + '_rolls', repeat(`tube(${points(path)},r=.032,segs=7)`,
      rolls, length / rolls), 'tiles_lane_roll');
  }
  addMoonGate(add, spec.alley.width, stride * spec.alley.count / 2 + .55, .76);
}

export function buildLanePropsScript(spec, lots) {
  const { width, count } = spec.alley;
  const spacing = spec.width + 1.1;
  const firstHouse = -(count - 1) * spacing / 2;
  const door = { left: -1, right: 1, center: 0 }[spec.door];
  const lines = ['units("m")'];
  function add(group, name, expression, material) {
    const glow = material === 'lantern_silk' ? ', emissive=(0.84, 0.145, 0.035), emissive_strength=0.7' : '';
    const finish = `mat("${material}", color=${tuple(palette[material])}, roughness=0.76${glow})`;
    lines.push(`${name} = ${expression} | ${finish} | group("lane_props/${group}")`);
  }
  if (lots) dressLots(add, spec, lots);
  else for (const side of [-1, 1]) {
    const facadeX = side * (width / 2 + 0.95);
    const doorOffset = -side * door * 0.23 * spec.width;
    const openSide = doorOffset === 0 ? side : -Math.sign(doorOffset);
    const lampY = firstHouse + doorOffset + openSide * (Math.min(1.34, spec.width * 0.26) / 2 + 0.34);
    addLanterns(add, side, facadeX, lampY, count, spacing);
    const potOffset = side < 0 ? 0 : 1;
    const potY = firstHouse + potOffset * spacing + openSide * (spec.width / 2 - 0.435);
    addPlanters(add, side, facadeX - side * 0.526, potY, Math.ceil((count - potOffset) / 2), spacing * 2);
  }
  const posts = [-1, 1].map(side => [side * (width / 2 + 0.337), firstHouse - spec.width / 2 - 0.31, 0]);
  const postProfile = [[0.16, 0], [0.16, 0.086], [0.133, 0.104], [0.12, 0.327], [0.137, 0.349], [0.151, 0.394], [0.112, 0.438], [0.065, 0.454]];
  for (const [index, post] of posts.entries()) {
    add('stone_posts', `entry_post_${index + 1}`, `revolve(${points(postProfile)}, segs=8) | move${tuple(post)}`, 'stone');
  }
  if (!lots) addMoonGate(add, width, spacing * count / 2 + 0.55);
  return `${lines.join('\n')}\n`;
}
