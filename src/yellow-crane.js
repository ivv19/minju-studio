import { plaqueCharacters } from './plaque.js';

const palettes = {
  granite: [0.42, 0.43, 0.42],
  granite_inlay: [0.56, 0.55, 0.50],
  dressed_stone: [0.69, 0.67, 0.61],
  balustrade: [0.73, 0.42, 0.29],
  tower_wall: [0.43, 0.19, 0.13],
  cinnabar: [0.69, 0.29, 0.20],
  window_recess: [0.14, 0.12, 0.13],
  window_paper: [0.88, 0.64, 0.40],
  painted_lattice: [0.57, 0.205, 0.125],
  painted_beam: [0.12, 0.32, 0.31],
  bracket_blue: [0.105, 0.23, 0.28],
  jade: [0.24, 0.51, 0.43],
  bronze: [0.41, 0.265, 0.13],
  gilt: [0.91, 0.68, 0.33],
  lantern_silk: [0.91, 0.17, 0.08],
  glazed_tile: [0.77, 0.42, 0.15],
  glazed_roll: [0.89, 0.57, 0.21],
  yellow_ridge: [0.94, 0.64, 0.25],
  eave_underside: [0.34, 0.15, 0.095],
  plaque_face: [0.065, 0.105, 0.112],
  plaque_script: [1, 0.82, 0.42],
};

const stories = [
  { scale: 1, floor: 2.6, eave: 9.6, rise: 3.0 },
  { scale: 0.86, floor: 12.05, eave: 18.45, rise: 2.9 },
  { scale: 0.755, floor: 20.8, eave: 26.85, rise: 2.8 },
  { scale: 0.665, floor: 29.05, eave: 34.65, rise: 2.9 },
  { scale: 0.58, floor: 37.05, eave: 43.25, rise: 5.4 },
];

const faces = ['front', 'right', 'rear', 'left'];

function number(value) {
  return Number(value.toFixed(4));
}

function point(values) {
  return `(${values.map(number).join(', ')})`;
}

function points(values) {
  return `[${values.map(point).join(', ')}]`;
}

function box(size, centers) {
  return `box(${size.map(number).join(', ')}, at=${Array.isArray(centers[0]) ? points(centers) : point(centers)})`;
}

function cylinder(radius, height, centers) {
  return `cyl(${number(radius)}, ${number(height)}, segs=16, at=${points(centers)})`;
}

function tube(path, radius) {
  return `tube(${points(path)}, r=${number(radius)})`;
}

function atFace(face, along, offset, z) {
  switch (face) {
    case 'front': return [along, -offset, z];
    case 'right': return [offset, along, z];
    case 'rear': return [-along, offset, z];
    case 'left': return [-offset, -along, z];
  }
}

function faceBox(face, span, thickness, height, centers) {
  const size = face === 'front' || face === 'rear'
    ? [span, thickness, height]
    : [thickness, span, height];
  return box(size, centers);
}

// Rotate one batch of slats around its own centers, then turn it onto the target facade.
function slats(face, length, thickness, height, angle, centers) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const unrotated = centers.map(([x, offset, z]) => [x * cos + z * sin, -offset, z * cos - x * sin]);
  return `${box([length, thickness, height], unrotated)} | rot(0, ${number(-angle * 180 / Math.PI)}, 0) | rot(0, 0, ${faces.indexOf(face) * 90})`;
}

function addLozenges(add, group, name, face, centers, span, rise, thickness, paint) {
  const angle = Math.atan2(rise, span);
  const length = Math.hypot(span, rise) / 2 + thickness * 0.5;
  for (const slope of [-1, 1]) {
    const corners = centers.flatMap(([x, offset, z]) => [-1, 1].map(side =>
      [x + side * span / 4, offset, z - side * slope * rise / 4]));
    const side = slope === 1 ? 'ascending' : 'descending';
    add(group, `${name}_${side}`, slats(face, length, thickness, thickness, angle * slope, corners), paint);
  }
}

function addPodium(add, width, depth) {
  add('podium', 'foundation_footing', box([width * 1.11, depth * 1.11, 0.45], [0, 0, 0.225]), 'granite');
  add('podium', 'granite_podium', box([width * 1.02, depth * 1.02, 1.76], [0, 0, 1.33]), 'granite');
  add('podium', 'dressed_stone_cap', box([width * 1.067, depth * 1.067, 0.52], [0, 0, 2.34]), 'dressed_stone');
  add('podium', 'hewn_stone_course', box([width * 1.045, depth * 1.045, 0.22], [0, 0, 0.53]), 'dressed_stone');
  add('podium', 'chamfer_course', box([width * 1.056, depth * 1.056, 0.15], [0, 0, 2.0]), 'granite_inlay');

  for (const face of faces) {
    const horizontal = face === 'front' || face === 'rear';
    const across = horizontal ? width : depth;
    const outward = (horizontal ? depth : width) * 0.53;
    const blockCount = Math.ceil(across / 1.5);
    const spacing = across * 1.02 / blockCount;
    const course = [];
    const ends = [];
    for (let row = 0; row < 3; row++) {
      const z = 0.845 + row * 0.433;
      const count = blockCount - row % 2;
      for (let index = 0; index < count; index++) {
        const x = spacing * (index - (count - 1) / 2);
        course.push(atFace(face, x, outward * 0.962, z));
      }
      if (row % 2) {
        for (const sign of [-1, 1]) ends.push(atFace(face, sign * (across * 0.51 - spacing / 4), outward * 0.962, z));
      }
    }
    add('podium/masonry', `${face}_ashlar_blocks`, faceBox(face, spacing - 0.026, 0.13, 0.407, course), 'granite_inlay');
    add('podium/masonry', `${face}_bonding_stones`, faceBox(face, spacing / 2 - 0.026, 0.13, 0.405, ends), 'dressed_stone');
    for (let step = 1; step <= 9; step++) {
      const offset = outward + (9 - step) * 0.38;
      const height = step * 2.6 / 9;
      const center = atFace(face, 0, offset, height / 2);
      add('podium/stairs', `${face}_stone_step_${step}`, faceBox(face, across * 0.31, 0.38, height, center), 'dressed_stone');
    }
    const jambCenters = [-0.18, 0.18].map(position => atFace(face, across * position, outward + 0.04, 1.33));
    add('podium/stairs', `${face}_stair_posts`, faceBox(face, 0.64, 0.70, 2.62, jambCenters), 'granite');
  }
}

function addBalcony(add, name, w, d, floor, ratio) {
  const group = `${name}/balcony`;
  add(group, `${name}_gallery_deck`, box([w * 0.91, d * 0.91, 0.47], [0, 0, floor - 0.22]), 'dressed_stone');
  add(group, `${name}_gallery_trim`, box([w * 0.935, d * 0.935, 0.17], [0, 0, floor - 0.29]), 'balustrade');

  for (const face of faces) {
    const horizontal = face === 'front' || face === 'rear';
    const across = horizontal ? w : d;
    const outward = (horizontal ? d : w) * 0.433;
    const span = across * 0.866;
    const railingHeight = Math.max(ratio * 1.25, 1.08);
    const groundLevel = name === 'story_01';
    const railPosition = groundLevel ? [-across * 0.3, across * 0.3] : [0];
    const railSpan = groundLevel ? across * 0.266 : span;
    const segments = Math.max(4, Math.round(railSpan / 1.46));
    const spacing = railSpan / segments;
    const posts = railPosition.flatMap(center => Array.from({ length: segments + 1 }, (_, index) =>
      center - railSpan / 2 + spacing * index));
    const panels = railPosition.flatMap(center => Array.from({ length: segments }, (_, index) =>
      [center - railSpan / 2 + spacing * (index + 0.5), outward, floor + (railingHeight + 0.2) * 0.5]));
    const faceName = `${name}_${face}`;
    const postCenters = posts.map(x => atFace(face, x, outward, floor + railingHeight * 0.53));
    const postCaps = posts.map(x => atFace(face, x, outward, floor + railingHeight + 0.135));
    add(group, `${faceName}_balusters`, faceBox(face, 0.138, 0.155, railingHeight * 1.08, postCenters), 'balustrade');
    add(group, `${faceName}_baluster_caps`, faceBox(face, 0.21, 0.218, 0.09, postCaps), 'gilt');
    addLozenges(add, group, `${faceName}_openwork`, face, panels, spacing - 0.08, railingHeight - 0.28, 0.073, 'balustrade');
    const dividers = panels.map(([x, y, z]) => atFace(face, x, y, z));
    add(group, `${faceName}_rail_muntins`, faceBox(face, 0.074, 0.086, railingHeight - 0.2, dividers), 'cinnabar');
    for (const [label, height] of [['lower', 0.2], ['upper', railingHeight]]) {
      const centers = railPosition.map(position => atFace(face, position, outward, floor + height));
      add(group, `${faceName}_${label}_rail`, faceBox(face, railSpan + 0.17, 0.198, 0.121, centers), 'balustrade');
    }
    const apron = atFace(face, 0, (horizontal ? d : w) * 0.464, floor - 0.29);
    add(group, `${faceName}_gallery_apron`, faceBox(face, across * 0.937, 0.22, 0.28, apron), 'painted_beam');
    const cornice = [-0.15, 0.15].map(dz => [apron[0], apron[1], apron[2] + dz]);
    add(group, `${faceName}_apron_fillet`, faceBox(face, across * 0.94, 0.25, 0.044, cornice), 'gilt');
  }
}

function addBracketSets(add, name, face, across, beyond, height, eave, positions) {
  const group = `${name}/columns/brackets`;
  const faceName = `${name}_${face}`;
  const gap = across * 0.145;
  const beamLength = across * 0.825;
  const beamRows = [
    ['tie', 0.372, 0.213, 0.18, 'cinnabar'],
    ['frieze', 0.385, 0.169, 0.43, 'bracket_blue'],
    ['frieze_banding', 0.402, 0.139, 0.075, 'gilt'],
    ['painted_architrave', 0.414, 0.107, 0.29, 'jade'],
    ['flying_barge', 0.46, 0.067, 0.24, 'painted_beam'],
  ];
  for (const [label, offset, level, h, paint] of beamRows) {
    const center = atFace(face, 0, beyond * offset, eave - height * level);
    add(group, `${faceName}_${label}`, faceBox(face, beamLength, 0.27, h, center), paint);
  }
  const brackets = [
    ['corbel', 0.379, 0.213, 0.23, 0.097, 0.26, 'painted_lattice'],
    ['lower_arm', 0.399, 0.176, 0.57, 0.044, 0.20, 'painted_beam'],
    ['lower_block', 0.414, 0.145, 0.18, 0.152, 0.20, 'bracket_blue'],
    ['upper_arm', 0.441, 0.117, 0.71, 0.042, 0.17, 'gilt'],
    ['twin_corbel', 0.449, 0.094, 0.22, 0.101, 0.17, 'jade'],
  ];
  for (const [label, offset, level, length, thickness, h, paint] of brackets) {
    const centers = positions.map(x => atFace(face, x * across, beyond * offset, eave - height * level));
    add(group, `${faceName}_${label}`, faceBox(face, gap * length, beyond * thickness, h, centers), paint);
  }
  const gildedTips = positions.map(x => atFace(face, x * across, beyond * 0.499, eave - height * 0.094));
  add(group, `${faceName}_beam_end_gilding`, faceBox(face, gap * 0.23, 0.055, 0.192, gildedTips), 'gilt');
}

function addPavilion(add, name, w, d, floor, eave) {
  const height = eave - floor;
  const walls = `${name}/walls`;
  const columnSpacing = 0.36;
  const columnRadius = Math.max(0.24, Math.min(w, d) * 0.012);
  const centerZ = floor + height * 0.48;
  add(walls, `${name}_wall_body`, box([w * 0.586, d * 0.586, height * 0.93], [0, 0, centerZ]), 'tower_wall');
  add(walls, `${name}_upper_beam`, box([w * 0.79, d * 0.79, height * 0.115], [0, 0, floor + height * 0.934]), 'painted_beam');
  add(walls, `${name}_lower_beam`, box([w * 0.75, d * 0.75, height * 0.051], [0, 0, floor + height * 0.842]), 'cinnabar');

  const postCenters = [];
  for (const face of faces) {
    const horizontal = face === 'front' || face === 'rear';
    const across = horizontal ? w : d;
    const beyond = horizontal ? d : w;
    const outside = beyond * 0.298;
    const bays = 5;
    const transoms = [];
    const rails = [];
    const outerFrames = [];
    for (let index = 0; index < bays; index++) {
      const position = (index / (bays - 1) - 0.5) * across * 0.46;
      const isEntry = index === (bays - 1) / 2;
      const panelWidth = across * (isEntry ? 0.108 : 0.08);
      const panelHeight = height * (isEntry ? 0.681 : 0.486);
      const panelZ = floor + height * (isEntry ? 0.374 : 0.472);
      const part = `${name}_${face}_bay_${index + 1}`;
      add(walls, `${part}_frame`, faceBox(face, panelWidth + 0.25, 0.32, panelHeight + 0.26,
        atFace(face, position, outside, panelZ)), 'painted_lattice');
      add(walls, `${part}_panel`, faceBox(face, panelWidth, 0.16, panelHeight,
        atFace(face, position, outside + 0.17, panelZ)), isEntry ? 'window_recess' : 'window_paper');
      const glazing = [-0.38, -0.24, 0, 0.24, 0.38]
        .map(spacing => atFace(face, position + panelWidth * spacing, outside + 0.28, panelZ));
      add(walls, `${part}_vertical_lattice`, faceBox(face, 0.059, 0.121, panelHeight, glazing), 'painted_lattice');
      const fretwork = [-0.43, -0.31, -0.2, 0, 0.2, 0.31, 0.43]
        .map(spacing => atFace(face, position, outside + 0.276, panelZ + panelHeight * spacing));
      add(walls, `${part}_horizontal_lattice`, faceBox(face, panelWidth, 0.119, 0.061, fretwork), 'painted_lattice');
      if (isEntry) {
        const bottom = [-1, 1].map(side => atFace(face, position + side * panelWidth / 4, outside + 0.342, panelZ - 0.369 * panelHeight));
        add(walls, `${part}_carved_door`, faceBox(face, panelWidth * 0.457, 0.085, panelHeight * 0.247, bottom), 'cinnabar');
        const knockers = [-1, 1].map(side => atFace(face, position + side * panelWidth * 0.065, outside + 0.384, panelZ - 0.14 * panelHeight));
        add(walls, `${part}_door_pulls`, faceBox(face, 0.133, 0.147, 0.253, knockers), 'gilt');
      } else {
        transoms.push([position, outside + 0.322, panelZ]);
        const trim = [0.254, -0.254].map(side => atFace(face, position, outside + 0.329, panelZ + side * panelHeight));
        rails.push(...trim);
        outerFrames.push(...[-1, 1].map(side => atFace(face, position + side * (panelWidth / 2 + 0.07), outside + 0.235, panelZ)));
      }
    }
    addLozenges(add, walls, `${name}_${face}_window_lozenges`, face, transoms, across * 0.073, height * 0.251, 0.052, 'cinnabar');
    add(walls, `${name}_${face}_window_bands`, faceBox(face, across * 0.082, 0.085, 0.052, rails), 'gilt');
    add(walls, `${name}_${face}_outer_frames`, faceBox(face, 0.088, 0.18, height * 0.513, outerFrames), 'cinnabar');

    // End the row at its clockwise corner. The next facade provides the opposite corner.
    const positions = [-0.187, -0.078, 0.078, 0.187, columnSpacing];
    const insideCorner = positions.map(position => atFace(face, across * position, beyond * columnSpacing, centerZ));
    postCenters.push(...insideCorner);
    addBracketSets(add, name, face, across, beyond, height, eave, [-columnSpacing, ...positions]);
  }
  add(`${name}/columns`, `${name}_gallery_columns`, cylinder(columnRadius, height * 0.958, postCenters), 'cinnabar');
  const stoneFootCenters = postCenters.map(([x, y]) => [x, y, floor + 0.13]);
  add(`${name}/columns`, `${name}_column_stone_feet`, cylinder(columnRadius * 1.37, 0.27, stoneFootCenters), 'dressed_stone');
  for (const [label, radius, z, h, paint] of [
    ['bronze_boot', 1.131, floor + 0.395, 0.278, 'bronze'],
    ['gilded_base', 1.137, floor + 0.57, 0.075, 'gilt'],
    ['painted_capital', 1.27, floor + height * 0.774, 0.259, 'jade'],
    ['capital_ring', 1.26, floor + height * 0.745, 0.099, 'gilt'],
  ]) {
    const centers = postCenters.map(([x, y]) => [x, y, z]);
    add(`${name}/columns`, `${name}_${label}`, cylinder(columnRadius * radius, h, centers), paint);
  }
}

function roofPoint(face, along, progress, roof, tileLift = 0) {
  const horizontal = face === 'front' || face === 'rear';
  const across = horizontal ? roof.w : roof.d;
  const normal = horizontal ? roof.d : roof.w;
  const innerAcross = horizontal ? roof.innerW : roof.innerD;
  const innerNormal = horizontal ? roof.innerD : roof.innerW;
  const edge = Math.abs(along) ** 5;
  const corner = edge * (1 - progress) ** 2.2;
  const acrossPosition = along * (across + progress * (innerAcross - across))
    + Math.sign(along) * across * 0.10 * corner;
  const normalPosition = normal + progress * (innerNormal - normal) + normal * 0.10 * corner;
  const elevation = roof.eave + roof.rise * Math.max(0, progress) ** 1.48 + roof.kick * corner + tileLift;
  return atFace(face, acrossPosition, normalPosition, elevation);
}

function addRoof(add, name, roof) {
  const group = `${name}/roof`;
  const profileSteps = 8;
  const trimRadius = Math.max(Math.min(roof.w, roof.d) * 0.013, 0.12);
  const profile = Array.from({ length: profileSteps + 1 }, (_, index) => index / profileSteps);

  for (const face of faces) {
    const width = (face === 'front' || face === 'rear') ? roof.w : roof.d;
    const tileCount = Math.max(24, Math.round(2 * width / 0.37));
    const pitch = Array.from({ length: tileCount * 2 + 1 }, (_, index) => -1 + index / tileCount);
    const surface = profile.map(progress => pitch.map((along, index) => {
      // At the crown the pitch converges to a few millimetres; taper before offsetting the sheet.
      const taper = roof.innerW < 1 ? Math.max(0, 1 - 1.5 * progress) : 1 - progress;
      const lift = index % 2 === 1 ? 0.095 * taper : 0;
      return roofPoint(face, along, progress, roof, lift);
    }));
    add(group, `${name}_${face}_glazed_roof`, `sheet([${surface.map(points).join(', ')}], t=0.108) | flat()`, 'glazed_tile');

    const curvedRidge = profile.map(progress => roofPoint(face, 1, progress, roof, trimRadius * 0.72));
    for (const sign of [-1, 1]) {
      const exposedEdge = Array.from({ length: 10 }, (_, index) =>
        roofPoint(face, sign * (0.62 + 0.38 * index / 9), 0, roof, -0.045));
      const side = sign === -1 ? 'left' : 'right';
      add(group, `${name}_${face}_${side}_drip_edge`, tube(exposedEdge, trimRadius * 0.75), 'eave_underside');
    }
    add(group, `${name}_${face}_corner_ridge`, tube(curvedRidge, trimRadius * 1.08), 'yellow_ridge');

    const tip = [0, -0.04, -0.077, -0.091, -0.088].map((progress, index) =>
      roofPoint(face, 1, progress, roof, trimRadius * (0.45 + index * index * 0.36)));
    add(group, `${name}_${face}_turned_eave_finial`, tube(tip, trimRadius * 0.74), 'yellow_ridge');

    const edgeCenters = pitch.filter((x, index) => Math.abs(x) > 0.64 && index % 2 === 1)
      .map(x => roofPoint(face, x, 0, roof, 0.02));
    const axis = face === 'front' || face === 'rear' ? 'y' : 'x';
    add(group, `${name}_${face}_side_tile_ends`, `cyl(0.097, 0.29, segs=8, axis=${axis}, at=${points(edgeCenters)})`, 'glazed_roll');

    addProjectedEave(add, name, face, roof, profile, tileCount, trimRadius);
  }
}

function projectedEavePoint(face, along, progress, roof, lift = 0) {
  const horizontal = face === 'front' || face === 'rear';
  const across = horizontal ? roof.w : roof.d;
  const normal = horizontal ? roof.d : roof.w;
  const corner = Math.abs(along) ** 6 * (1 - progress) ** 2;
  const acrossPosition = along * across * (0.66 - 0.12 * progress);
  const normalPosition = normal * (1.18 - 0.47 * progress + 0.08 * corner);
  const overlapHeight = 0.40 * Math.sin(Math.PI * progress);
  const elevation = roof.eave - 0.38 + 0.45 * roof.rise * progress ** 1.62 + 1.1 * roof.kick * corner + overlapHeight + lift;
  return atFace(face, acrossPosition, normalPosition, elevation);
}

function addProjectedEave(add, name, face, roof, profile, tileCount, trimRadius) {
  const group = `${name}/roof/projecting_eaves`;
  const count = Math.round(tileCount * 0.73);
  const tilePitch = Array.from({ length: count * 2 + 1 }, (_, index) => -1 + index / count);
  const surface = profile.map(progress => tilePitch.map((along, index) => {
    const lift = index % 2 === 1 ? 0.097 * (1 - 0.55 * progress) : 0;
    return projectedEavePoint(face, along, progress, roof, lift);
  }));
  add(group, `${name}_${face}_projecting_eave`, `sheet([${surface.map(points).join(', ')}], t=0.104) | flat()`, 'glazed_tile');

  const rolls = tilePitch.filter((_, index) => index % 2 === 1);
  const edge = tilePitch.filter((_, index) => index % 2 === 0).map(along => projectedEavePoint(face, along, 0, roof, -0.12));
  add(group, `${name}_${face}_projecting_eave_fascia`, tube(edge, 0.119), 'eave_underside');
  const ends = rolls.map(x => projectedEavePoint(face, x, 0, roof, 0.035));
  const axis = face === 'front' || face === 'rear' ? 'y' : 'x';
  add(group, `${name}_${face}_tile_ends`, `cyl(0.108, 0.25, segs=10, axis=${axis}, at=${points(ends)})`, 'glazed_roll');
  const row = edge.map(([x, y, z]) => [x, y, z - 0.135]);
  add(group, `${name}_${face}_gilt_eave_line`, tube(row, 0.036), 'gilt');
  add(group, `${name}_${face}_drip_tips`, faceBox(face, 0.071, 0.12, 0.126, row), 'bronze');
  for (const sign of [-1, 1]) {
    const ridge = profile.map(progress => projectedEavePoint(face, sign, progress, roof, trimRadius * 0.45));
    const side = sign === -1 ? 'left' : 'right';
    add(group, `${name}_${face}_projecting_eave_${side}_ridge`, tube(ridge, trimRadius * 0.75), 'yellow_ridge');
    const tip = [0, 0.15, 0.28, 0.32, 0.28].map((out, index) => {
      const [x, y, z] = ridge[0];
      const [dx, dy] = atFace(face, out * sign * 0.6, out, 0);
      return [x + dx, y + dy, z + index * index * 0.045];
    });
    add(group, `${name}_${face}_projecting_eave_${side}_finial`, tube(tip, trimRadius * 0.68), 'yellow_ridge');
  }
}

function addCrown(add) {
  const centralProfile = '[(0.2, 48.59), (0.98, 48.59), (0.98, 48.8), (0.76, 48.94), (0.76, 49.11), (0.96, 49.35), (0.91, 49.6), (0.60, 49.86), (0.56, 50.01), (0.7, 50.24), (0.55, 50.49), (0.34, 50.63), (0.41, 50.82), (0.27, 51.06), (0.14, 51.2), (0, 51.22)]';
  add('story_05/roof/crown', 'golden_crown', `revolve(${centralProfile}, segs=24)`, 'yellow_ridge');
  add('story_05/roof/crown', 'crown_red_finial', 'sphere(0.22, at=(0, 0, 51.22))', 'cinnabar');
}

function raisedLetter(contours, x, offset, z, width, height) {
  const [outline, ...counters] = contours.map(loop =>
    points(loop.map(([u, v]) => [x + width * u / 1000, z + height * v / 1000])));
  const holes = counters.length ? `, holes=[${counters.join(', ')}]` : '';
  return `extrude2d(${outline}, ${number(offset + 0.25)}, ${number(offset + 0.316)}${holes}) | rot(90, 0, 0)`;
}

function addPlaque(add, width, depth) {
  const span = Math.max(5.2, width * 0.346);
  const height = Math.min(2.26, span * 0.37);
  const z = 40.97;
  const offset = depth * 0.473;
  const group = 'story_05/walls/plaques';
  const hangers = [-0.37, 0.37].map(x => [span * x, -offset * 0.934, z + 0.79]);
  add(group, 'front_plaque_hangers', box([0.166, offset * 0.182, 1.79], hangers), 'bronze');
  add(group, 'front_plaque_back', box([span + 0.17, 0.285, height + 0.17], [0, -offset, z]), 'painted_lattice');
  add(group, 'front_plaque_frame', box([span, 0.222, height], [0, -offset - 0.098, z]), 'gilt');
  add(group, 'front_plaque_inset', box([span - 0.232, 0.157, height - 0.216], [0, -offset - 0.187, z]), 'plaque_face');
  const studs = [-1, 1].flatMap(side => [-1, 1].map(up =>
    [side * (span / 2 - 0.267), -offset - 0.282, z + up * (height / 2 - 0.274)]));
  add(group, 'front_plaque_studs', `cyl(0.057, 0.077, axis=y, segs=12, at=${points(studs)})`, 'gilt');
  const letterHeight = height - 0.47;
  for (const [index, [character, components]] of Object.entries(plaqueCharacters).entries()) {
    const x = (index - 1) * span * 0.283;
    const letterWidth = Math.min(span * 0.257, letterHeight * [0.92, 0.98, 1.04][index]);
    for (const [part, contours] of components.entries()) {
      const relief = raisedLetter(contours, x, offset, z, letterWidth, letterHeight);
      add(`${group}/inscription`, `plaque_${character}_${part + 1}`, relief, 'plaque_script');
    }
  }
}

function addLanterns(add, width, depth) {
  const group = 'story_01/columns/lanterns';
  const positions = [-1, 1].flatMap(side => [-0.28, -0.132, 0.132, 0.28].map(x => [width * x, side * depth * 0.428]));
  const level = z => positions.map(([x, y]) => [x, y, z]);
  add(group, 'silk_lantern_globes', `sphere(0.56, segs=18, at=${points(level(6.83))})`, 'lantern_silk');
  add(group, 'lantern_cords', cylinder(0.023, 1.24, level(7.895)), 'bronze');
  add(group, 'lantern_tassels', cylinder(0.048, 0.63, level(5.954)), 'cinnabar');
  const capCenters = [...level(6.306), ...level(7.354)];
  add(group, 'lantern_brass_caps', cylinder(0.223, 0.114, capCenters), 'gilt');
  add(group, 'lantern_tassel_knots', cylinder(0.075, 0.099, level(5.992)), 'gilt');
}

export function buildYellowCraneScript({ width, depth }) {
  const lines = ['# Yellow Crane Tower, Wuhan', 'units("m")'];
  const add = (group, name, expression, material) => {
    const glazed = ['glazed_tile', 'glazed_roll', 'yellow_ridge'].includes(material);
    const metal = ['gilt', 'plaque_script', 'bronze'].includes(material);
    const roughness = glazed || metal ? 0.375 : 0.78;
    const emissive = material === 'lantern_silk' ? ', emissive=(0.86, 0.17, 0.04), emissive_strength=0.44' : '';
    lines.push(`${name} = ${expression} | mat("${material}", color=${point(palettes[material])}, roughness=${roughness}, metallic=${metal ? 0.36 : 0}${emissive}) | group("${group}")`);
  };
  addPodium(add, width, depth);
  for (const [index, story] of stories.entries()) {
    const name = `story_0${index + 1}`;
    const w = width * story.scale;
    const d = depth * story.scale;
    const top = index === stories.length - 1;
    addBalcony(add, name, w, d, story.floor, story.scale);
    addPavilion(add, name, w, d, story.floor, story.eave);
    addRoof(add, name, {
      w: w * 0.51,
      d: d * 0.51,
      innerW: top ? 0.23 : w * 0.30,
      innerD: top ? 0.23 : d * 0.30,
      eave: story.eave,
      rise: story.rise,
      kick: Math.min(w, d) * 0.054,
    });
  }
  addCrown(add);
  const top = stories.at(-1);
  addPlaque(add, width * top.scale, depth * top.scale);
  addLanterns(add, width, depth);
  return `${lines.join('\n')}\n`;
}
