const WALL_BASE = 0.42;
const WALL_TOP = 3.5;
const WALL_THICKNESS = 0.24;

const PALETTES = {
  huizhou: {
    wall: [0.92, 0.91, 0.87],
    tile: [0.24, 0.26, 0.275],
    tileAccent: [0.32, 0.335, 0.35],
    ridge: [0.205, 0.225, 0.24],
    timber: [0.30, 0.195, 0.145],
    door: [0.395, 0.24, 0.155],
    stone: [0.475, 0.48, 0.46],
    trim: [0.56, 0.55, 0.515],
  },
  minnan: {
    wall: [0.62, 0.30, 0.20],
    tile: [0.49, 0.22, 0.14],
    tileAccent: [0.64, 0.32, 0.20],
    ridge: [0.70, 0.35, 0.19],
    timber: [0.40, 0.17, 0.12],
    door: [0.52, 0.19, 0.13],
    stone: [0.55, 0.51, 0.45],
    trim: [0.76, 0.63, 0.49],
  },
};

function number(value) {
  return Number(value.toFixed(4));
}

function point(values) {
  return `(${values.map(number).join(", ")})`;
}

function points(values) {
  return `[${values.map(point).join(", ")}]`;
}

function box(size, placement) {
  const location = Array.isArray(placement[0]) ? points(placement) : point(placement);
  return `box(${size.map(number).join(", ")}, at=${location})`;
}

function tint(color, offset) {
  return color.map(channel => channel + offset);
}

function repeated(expression, count, translation) {
  return count > 1 ? `${expression} | array(${count}, ${point(translation)})` : expression;
}

function roundEnds(radius, length, axis, placements) {
  return `cyl(${number(radius)}, ${number(length)}, segs=12, axis=${axis}, at=${points(placements)})`;
}

function edgeBreak(expression, radius) {
  return `${expression} | bevel(all, ${number(radius)})`;
}

function extrude(profile, start, end, holes = []) {
  const rings = holes.length ? `, holes=[${holes.map(points).join(", ")}]` : "";
  return `extrude2d(${points(profile)}, ${number(start)}, ${number(end)}${rings})`;
}

function sweep(path, radius, endScale = 1) {
  const profile = Array.from({ length: 6 }, (_, index) => {
    const angle = index * Math.PI / 3;
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  });
  return `sweep(${points(profile)}, ${points(path)}, scale_end=${endScale})`;
}

function facadeOpenings({ width, door, windows }) {
  const doorWidth = Math.min(1.34, width * 0.26);
  const doorX = { center: 0, left: -width * 0.23, right: width * 0.23 }[door];
  const doorTop = WALL_BASE + 2.12;
  const leftJamb = doorX - doorWidth / 2;
  const rightJamb = doorX + doorWidth / 2;
  const margin = 0.32;
  const pier = 0.22;
  const ranges = [
    [-width / 2 + margin, leftJamb - pier],
    [rightJamb + pier, width / 2 - margin],
  ];
  const lengths = ranges.map(([left, right]) => right - left);
  const leftCount = Math.round(windows * lengths[0] / (lengths[0] + lengths[1]));
  const counts = [leftCount, windows - leftCount];
  const windowOpenings = ranges.flatMap(([left, right], side) => {
    const count = counts[side];
    const pitch = (right - left) / Math.max(count, 1);
    return Array.from({ length: count }, (_, index) => ({
      x: left + pitch * (index + 0.5),
      width: Math.min(0.92, pitch * 0.67),
      bottom: 1.35,
      top: 2.52,
    }));
  });
  return { doorX, doorWidth, leftJamb, rightJamb, doorTop, windowOpenings };
}

function addFoundation(add, width, depth, { doorX, doorWidth }, color) {
  add("foundation", "stone_plinth", edgeBreak(box([width + 0.38, depth + 0.38, 0.12], [0, 0, 0.06]), 0.018), "base_stone", color);
  add("foundation", "stone_upper_course", box([width + 0.18, depth + 0.18, 0.30], [0, 0, 0.27]), "dressed_stone", tint(color, 0.035));
  add("foundation", "lower_entry_step", edgeBreak(box([doorWidth + 0.66, 0.39, 0.14], [doorX, -depth / 2 - 0.67, 0.07]), 0.016), "base_stone", color);
  add("foundation", "upper_entry_step", edgeBreak(box([doorWidth + 0.53, 0.37, 0.28], [doorX, -depth / 2 - 0.36, 0.14]), 0.015), "dressed_stone", tint(color, 0.035));
  add("foundation", "stone_threshold", edgeBreak(box([doorWidth + 0.31, 0.38, 0.30], [doorX, -depth / 2 - 0.12, 0.27]), 0.012), "stone_threshold", tint(color, 0.08));
}

function addBuildingSkirting(add, width, depth, { leftJamb, rightJamb }, palette, minnan) {
  // Stagger the masonry joints and trim the end stones to meet each doorway.
  const skirtHeight = minnan ? 0.48 : 0.41;
  const group = "walls/skirting";
  for (let course = 0; course < 3; course++) {
    const basal = course === 0;
    const lip = basal ? 0.12 : 0.048;
    const height = basal ? 0.30 : skirtHeight / 2;
    const z = basal ? 0.27 : WALL_BASE + (course - 0.5) * height;
    const stoneSize = [0.77, 0.59, 0.69][course];
    const faces = [
      ["front_left", -width / 2 - lip, leftJamb - 0.10],
      ["front_right", rightJamb + 0.10, width / 2 + lip],
      ["back", -width / 2 - lip, width / 2 + lip],
      ["sides", -depth / 2 - lip + 0.052, depth / 2 + lip - 0.052],
    ];
    for (const [name, begin, end] of faces) {
      const count = Math.max(1, Math.round((end - begin) / stoneSize));
      const spacing = (end - begin) / count;
      const side = name === "sides";
      for (let shade = 0; shade < Math.min(count, 2); shade++) {
        const colorIndex = (shade + course) % 3;
        const placements = [];
        for (let index = shade; index < count; index += 2) {
          const along = begin + (index + 0.5) * spacing;
          const outward = lip - 0.032 + ((index * 17 + course) % 5) * 0.0015;
          if (side) {
            for (const sign of [-1, 1]) placements.push([sign * (width / 2 + outward), along, z]);
          } else {
            placements.push([along, (name === "back" ? 1 : -1) * (depth / 2 + outward), z]);
          }
        }
        const stone = side ? [0.064, spacing - 0.009, height - 0.007] : [spacing - 0.009, 0.064, height - 0.007];
        add(group, `${name}_course_${course + 1}_tone_${shade}`, edgeBreak(box(stone, placements), 0.007),
          `stone_ashlar_${colorIndex}`, tint(palette.stone, [-0.015, 0.07, 0.025][colorIndex]));
      }
    }
  }
  const capZ = WALL_BASE + skirtHeight + 0.022;
  const trim = tint(palette.stone, 0.09);
  const runs = [[-width / 2, leftJamb - 0.10], [rightJamb + 0.10, width / 2]];
  for (const [id, [start, end]] of runs.entries()) {
    const center = [(start + end) / 2, -depth / 2 - 0.033, capZ];
    add(group, `front_drip_moulding_${id}`, edgeBreak(box([end - start, 0.082, 0.052], center), 0.009), "stone_moulding", trim);
  }
  const sideCaps = [-1, 1].map(sign => [sign * (width / 2 + 0.033), 0, capZ]);
  add(group, "side_drip_mouldings", edgeBreak(box([0.082, depth + 0.148, 0.052], sideCaps), 0.009), "stone_moulding", trim);
  add(group, "rear_drip_moulding", edgeBreak(box([width, 0.082, 0.052], [0, depth / 2 + 0.033, capZ]), 0.009), "stone_moulding", trim);
}

function addDoorDetail(add, doorX, doorWidth, doorTop, faceY, palette, minnan) {
  const group = "openings/door";
  const leaf = doorWidth / 2;
  const leafCenters = [doorX - leaf / 2, doorX + leaf / 2];
  const leafHeight = doorTop - WALL_BASE;
  const inner = leaf - 0.135;
  const raised = tint(palette.door, 0.046);
  const shadow = tint(palette.door, -0.065);
  const stiles = leafCenters.flatMap(x => [-1, 1].map(side => [x + side * (leaf / 2 - 0.049), faceY + 0.037, WALL_BASE + leafHeight / 2]));
  add(group, "door_frame_stiles", edgeBreak(box([0.073, 0.046, leafHeight - 0.04], stiles), 0.007), "timber_raised", raised);
  const rails = [0.08, 0.54, 1.49, leafHeight - 0.08];
  const crosspieces = rails.flatMap(z => leafCenters.map(x => [x, faceY + 0.036, WALL_BASE + z]));
  add(group, "door_leaf_crossbars", edgeBreak(box([inner, 0.047, 0.089], crosspieces), 0.008), "timber_raised", raised);
  for (let panel = 0; panel < rails.length - 1; panel++) {
    const z = WALL_BASE + (rails[panel] + rails[panel + 1]) / 2;
    const h = rails[panel + 1] - rails[panel] - 0.132;
    const centers = leafCenters.map(x => [x, faceY + 0.045, z]);
    add(group, `door_raised_panel_${panel}`, edgeBreak(box([inner - 0.045, 0.037, h], centers), 0.013), "painted_door_timber", palette.door);
    const details = leafCenters.flatMap(x => [-1, 1].map(side => [x + side * (inner / 2 - 0.019), faceY + 0.034, z]));
    add(group, `door_panel_bead_${panel}`, box([0.012, 0.021, h + 0.018], details), "timber_shadow", shadow);
  }

  const pullRadius = Math.min(0.067, leaf * 0.115);
  const pullX = doorWidth * 0.093;
  const pulls = [-1, 1].map(sign => [doorX + sign * pullX, faceY + 0.006, 1.505]);
  add(group, "door_knocker_plates", roundEnds(pullRadius + 0.021, 0.026, "y", pulls), "aged_brass", [0.62, 0.46, 0.23], 0.72);
  const pins = pulls.map(([x, y, z]) => [x, y - 0.025, z]);
  add(group, "door_knocker_pins", roundEnds(0.025, 0.054, "y", pins), "brass_highlights", [0.79, 0.60, 0.32], 0.74);
  const attachment = point([doorX - pullX, faceY - 0.042, 1.505 - pullRadius]);
  const handle = `torus(${number(pullRadius)}, 0.011) | rot(90,0,0) | move${attachment}`;
  add(group, "brass_pulls", repeated(handle, 2, [2 * pullX, 0, 0]), "brass_highlights", [0.79, 0.60, 0.32], 0.74);
  const bosses = rails.flatMap(z => leafCenters.flatMap(x => [-1, 1].map(side => [x + side * (leaf / 2 - 0.048), faceY + 0.009, WALL_BASE + z])));
  add(group, "bronze_door_studs", roundEnds(0.018, 0.019, "y", bosses), "aged_brass", [0.62, 0.46, 0.23], 0.72);

  const hood = "openings/door/hood";
  const width = doorWidth + 0.40;
  const trim = minnan ? [0.77, 0.65, 0.47] : [0.47, 0.50, 0.51];
  const ornament = minnan ? [0.42, 0.14, 0.095] : [0.335, 0.36, 0.375];
  const z = doorTop + 0.24;
  const plaque = [doorX, faceY - 0.105, z];
  add(hood, "door_hood_frieze", edgeBreak(box([width - 0.06, 0.187, 0.214], plaque), 0.012), "stone_frieze", trim);
  add(hood, "door_hood_shadow_line", box([width - 0.11, 0.026, 0.143], [doorX, faceY - 0.19, z]), "brick_carved_band", ornament);
  const medallions = 7;
  const medallionCentres = Array.from({ length: medallions }, (_, index) => [
    doorX + (index - 3) * ((width - 0.35) / 6), faceY - 0.21, z,
  ]);
  const lozenge = [[-0.091, 0], [0, -0.058], [0.091, 0], [0, 0.058]];
  const first = medallionCentres[0];
  const relief = `${extrude(lozenge, 0, 0.023)} | rot(90, 0, 0) | move(${number(first[0])}, ${number(first[1] + 0.009)}, ${number(z)})`;
  add(hood, "carved_lozenges", repeated(relief, medallions, [(width - 0.35) / 6, 0, 0]), "stone_frieze", trim);
  add(hood, "hood_roundels", roundEnds(0.032, 0.015, "y", medallionCentres.map(([x, y, h]) => [x, y - 0.015, h])), "brick_carved_band", ornament);
  const jambs = [-1, 1].map(sign => [doorX + sign * (leaf + 0.03), faceY - 0.127, doorTop + 0.055]);
  add(hood, "hood_lintel_ends", edgeBreak(box([0.155, 0.155, 0.108], jambs), 0.014), "stone_frieze", trim);
  add(hood, "hood_architrave", edgeBreak(box([width + 0.034, 0.298, 0.066], [doorX, faceY - 0.14, z + 0.13]), 0.01), "stone_frieze", trim);
  add(hood, "projecting_door_cornice", edgeBreak(box([width + 0.19, 0.37, 0.051], [doorX, faceY - 0.17, z + 0.18]), 0.008), "ridge_tiles", palette.ridge);
  const count = Math.ceil((width + 0.11) / 0.127);
  const pitch = (width + 0.11) / count;
  const hoodTiles = Array.from({ length: count }, (_, index) => [doorX + pitch * (index + 0.5 - count / 2), faceY - 0.185, z + 0.208]);
  add(hood, "door_hood_roll_tiles", roundEnds(0.048, 0.39, "y", hoodTiles), "tiles_1", palette.tileAccent);
  add(hood, "door_hood_roof_coping", edgeBreak(box([width + 0.14, 0.104, 0.07], [doorX, faceY - 0.034, z + 0.25]), 0.012), "ridge_tiles", palette.ridge);
}

function addWindow(add, id, { x, width: span, bottom, top }, faceY, palette, minnan) {
  const group = `openings/window_${id}`;
  const z = (bottom + top) / 2;
  const h = top - bottom;
  const upright = minnan ? 0.042 : 0.038;
  const wood = tint(palette.timber, 0.075);
  const panel = minnan ? [0.34, 0.25, 0.195] : [0.325, 0.315, 0.267];
  add(group, `window_recess_${id}`, box([span - 0.005, 0.044, h], [x, faceY + 0.122, z]), "shadowed_recess", panel);
  add(group, `window_sill_${id}`, edgeBreak(box([span + 0.166, 0.235, 0.091], [x, faceY - 0.058, bottom - 0.026]), 0.014), "cast_stone_trim", palette.trim);
  add(group, `window_header_${id}`, edgeBreak(box([span + 0.146, 0.16, 0.075], [x, faceY - 0.03, top + 0.044]), 0.009), "cast_stone_trim", palette.trim);
  const jambs = [-1, 1].map(side => [x + side * span / 2, faceY - 0.012, z]);
  add(group, `window_jambs_${id}`, edgeBreak(box([0.058, 0.117, h], jambs), 0.007), "dark_timber", palette.timber);
  const bands = [bottom + 0.049, bottom + 0.26, top - 0.26, top - 0.037].map(height => [x, faceY - 0.014, height]);
  add(group, `horizontal_lattice_${id}`, box([span - 0.047, 0.084, upright], bands), "dark_timber", palette.timber);
  const cells = Math.max(2, Math.round((span - 0.058) / 0.166));
  const pitch = (span - 0.058) / cells;
  const innerLeft = x - span / 2 + 0.029;
  const verticals = Array.from({ length: cells - 1 }, (_, index) => [innerLeft + pitch * (index + 1), faceY + 0.005, z]);
  add(group, `vertical_lattice_${id}`, box([0.019, 0.064, h - 0.087], verticals), "timber_lattice", wood);
  const core = Array.from({ length: cells }, (_, index) => [innerLeft + (index + 0.5) * pitch, faceY + 0.008, z]);
  add(group, `window_muntins_${id}`, box([0.013, 0.04, h - 0.52], core), "timber_lattice", wood);
  const scrollRows = [bottom + 0.155, top - 0.147];
  const outerX = pitch * 0.48;
  const innerX = Math.max(0.012, outerX - 0.016);
  const outer = [[-outerX, 0], [0, -0.088], [outerX, 0], [0, 0.088]];
  const inner = [[-innerX, 0], [0, 0.063], [innerX, 0], [0, -0.063]];
  for (const [row, mid] of scrollRows.entries()) {
    const shape = `${extrude(outer, 0, 0.031, [inner])} | rot(90,0,0) | move(${number(innerLeft + pitch * 0.5)}, ${number(faceY + 0.002)}, ${number(mid)})`;
    add(group, `window_tracery_${id}_${row}`, repeated(shape, cells, [pitch, 0, 0]), "timber_lattice", wood);
  }
  const crosspieces = [-1, 1].map(side => [x, faceY - 0.021, z + side * 0.15]);
  add(group, `window_cross_rails_${id}`, box([span - 0.052, 0.052, 0.018], crosspieces), "timber_lattice", wood);
}

function addFront(add, width, depth, opening, palette, minnan) {
  const { doorX, doorWidth, leftJamb, rightJamb, doorTop, windowOpenings } = opening;
  const faceY = -depth / 2;
  const frontProfile = [
    [-width / 2, WALL_BASE], [leftJamb, WALL_BASE], [leftJamb, doorTop],
    [rightJamb, doorTop], [rightJamb, WALL_BASE], [width / 2, WALL_BASE],
    [width / 2, WALL_TOP], [-width / 2, WALL_TOP],
  ];
  const holes = windowOpenings.map(({ x, width: span, bottom, top }) => [
    [x - span / 2, bottom], [x - span / 2, top],
    [x + span / 2, top], [x + span / 2, bottom],
  ]);
  const frontWall = extrude(frontProfile, -faceY - WALL_THICKNESS, -faceY, holes);
  add("walls", "front_wall", `${frontWall} | rot(90, 0, 0)`, "wall_finish", palette.wall);
  add("walls", "rear_wall", box([width, WALL_THICKNESS, WALL_TOP - WALL_BASE], [0, -faceY - WALL_THICKNESS / 2, (WALL_BASE + WALL_TOP) / 2]), "wall_finish", palette.wall);

  const casingY = faceY - 0.035;
  const doorHeight = doorTop - WALL_BASE;
  add("openings/door", "door_jambs", box([0.12, 0.14, doorHeight + 0.04], [
    [leftJamb - 0.025, casingY, WALL_BASE + doorHeight / 2],
    [rightJamb + 0.025, casingY, WALL_BASE + doorHeight / 2],
  ]), "cast_stone_trim", palette.trim);
  add("openings/door", "door_lintel", box([doorWidth + 0.28, 0.19, 0.13], [doorX, casingY - 0.015, doorTop + 0.065]), "cast_stone_trim", palette.trim);
  add("openings/door", "dressed_jamb_blocks", box([0.20, 0.19, 0.24], [
    [leftJamb - 0.025, casingY - 0.005, WALL_BASE + 0.12],
    [rightJamb + 0.025, casingY - 0.005, WALL_BASE + 0.12],
  ]), "dressed_stone", palette.stone.map(channel => channel + 0.035));
  add("openings/door", "recessed_door_leaves", box([doorWidth / 2 - 0.016, 0.085, doorHeight - 0.04], [
    [doorX - doorWidth / 4, faceY + 0.095, WALL_BASE + doorHeight / 2],
    [doorX + doorWidth / 4, faceY + 0.095, WALL_BASE + doorHeight / 2],
  ]), "painted_door_timber", palette.door);
  addDoorDetail(add, doorX, doorWidth, doorTop, faceY, palette, minnan);
  for (const [index, window] of windowOpenings.entries()) {
    addWindow(add, index + 1, window, faceY, palette, minnan);
  }
}

function roofSection(depth, minnan) {
  const eave = WALL_TOP + (minnan ? 0.16 : 0.10);
  const overhang = minnan ? 0.60 : 0.39;
  const half = depth / 2 + overhang;
  const rise = depth * (minnan ? 0.19 : 0.18) + 0.38;
  const height = y => eave + rise * (1 - Math.min(Math.abs(y) / half, 1)) ** (minnan ? 1.47 : 1.16);
  return { eave, half, rise, height };
}

function addRoofTiles(add, label, direction, length, roof, palette, minnan) {
  const { half, height, eave } = roof;
  const group = "roof/tiles";
  const rows = Math.ceil(half / (minnan ? 0.235 : 0.204));
  const columns = Math.ceil(length / (minnan ? 0.185 : 0.164));
  const spacing = half / rows;
  const pitch = length / columns;
  const first = (pitch - length) / 2;

  // Sawtooth cross-sections put a real lip under each overlapping row of pan tiles.
  for (let row = 0; row < rows; row++) {
    const a = row * spacing;
    const b = a + spacing + 0.025;
    const profile = [
      [direction * a, height(a) + 0.002],
      [direction * b, height(b) + 0.034],
      [direction * b, height(b) + 0.008],
      [direction * a, height(a) - 0.025],
    ];
    const id = row % 5 === 0 ? 1 : 0;
    const color = id ? tint(palette.tile, 0.023) : palette.tile;
    const course = extrude(profile, -length / 2, length / 2);
    add(group, `${label}_pan_row_${row + 1}`, `${course} | rot(90, 0, 90)`, `tiles_pan_${id}`, color);
  }

  const radius = pitch * 0.295;
  // One solid sweep per cover course follows all the tile lips without doubling the surface.
  const path = [[first, 0, height(0) + 0.035]];
  for (let row = 1; row <= rows; row++) {
    const y = row * spacing;
    path.push([first, direction * (y - 0.028), height(y - 0.028) + 0.053]);
    path.push([first, direction * y, height(y) + 0.037]);
  }
  path.push([first, direction * (half + 0.035), eave + 0.038]);
  for (let tone = 0; tone < 3; tone++) {
    const count = Math.ceil((columns - tone) / 3);
    const expression = sweep(path.map(([x, y, z]) => [x + pitch * tone, y, z]), radius);
    add(group, `${label}_cover_tiles_${tone}`, repeated(expression, count, [pitch * 3, 0, 0]),
      `tiles_cover_${tone}`, tint(palette.tileAccent, [0.006, -0.019, -0.038][tone]));
  }
  const disks = Array.from({ length: columns }, (_, index) => [first + index * pitch, direction * (half + 0.038), eave + 0.024]);
  const seals = disks.map(([x, y, z]) => [x, y + direction * 0.016, z]);
  add(group, `${label}_eave_tile_ends`, roundEnds(radius + 0.003, 0.023, "y", disks), "ridge_tiles", palette.ridge);
  add(group, `${label}_tile_end_roundels`, roundEnds(radius * 0.68, 0.018, "y", seals), "tiles_1", palette.tileAccent);
}

function addEaveBrackets(add, label, direction, width, depth, palette, minnan) {
  const faceY = direction * depth / 2;
  const group = "roof/carpentry";
  const n = Math.max(3, Math.ceil((width - 0.55) / 1.15));
  const span = (width - 0.58) / n;
  const positions = Array.from({ length: n + 1 }, (_, index) => -width / 2 + 0.29 + index * span);
  const plates = positions.map(x => [x, faceY + direction * 0.071, WALL_TOP - 0.233]);
  const brackets = positions.map(x => [x, faceY + direction * 0.143, WALL_TOP - 0.135]);
  const arms = positions.map(x => [x, faceY + direction * 0.149, WALL_TOP - 0.085]);
  add(group, `${label}_bracket_stools`, edgeBreak(box([0.128, 0.19, 0.235], plates), 0.01), "dark_timber", palette.timber);
  add(group, `${label}_bracket_crosspieces`, edgeBreak(box([0.352, 0.13, 0.108], brackets), 0.011), "timber_lattice", tint(palette.timber, 0.075));
  add(group, `${label}_bracket_arms`, box([0.102, 0.32, 0.094], arms), "dark_timber", palette.timber);
  const battenY = faceY + direction * 0.077;
  add(group, `${label}_head_beam`, box([width - 0.29, 0.128, 0.13], [0, battenY, WALL_TOP - 0.12]), "dark_timber", palette.timber);
  if (minnan) {
    const trim = [0.225, 0.355, 0.335];
    add(group, `${label}_painted_architrave`, box([width - 0.26, 0.045, 0.068], [0, battenY + direction * 0.059, WALL_TOP - 0.152]), "timber_painted", trim);
    const pins = brackets.map(([x, y, z]) => [x, y + direction * 0.068, z]);
    add(group, `${label}_painted_roses`, roundEnds(0.033, 0.021, "y", pins), "ridge_ochre", [0.83, 0.58, 0.30]);
  }
}

function addRoof(add, width, depth, palette, minnan, roof) {
  const { eave, half, rise, height } = roof;
  const overhang = minnan ? 0.43 : 0.12;
  const length = width + overhang * 2;
  const resolution = 9;
  const roofWidth = length / 2;

  for (const [label, direction] of [["front", -1], ["rear", 1]]) {
    const ys = Array.from({ length: resolution }, (_, index) => direction * half * index / (resolution - 1));
    const top = ys.map(y => [y, height(y)]);
    const underside = ys.map(y => [y, height(y) - 0.12]).reverse();
    const slab = extrude([...top, ...underside], -roofWidth, roofWidth);
    add("roof", `${label}_roof_plane`, `${slab} | rot(90, 0, 90)`, "roof_terracotta", palette.tile);

    addRoofTiles(add, label, direction, length, roof, palette, minnan);
    addEaveBrackets(add, label, direction, width, depth, palette, minnan);

    const bandCount = Math.max(6, Math.floor(length / 0.39));
    const rafters = Array.from({ length: bandCount }, (_, index) => [
      -roofWidth + length * (index + 0.5) / bandCount, direction * (half - 0.11), eave - 0.17,
    ]);
    add("roof", `${label}_fascia`, box([length, 0.12, 0.145], [0, direction * (half - 0.044), eave - 0.08]), "dark_timber", palette.timber);
    add("roof", `${label}_rafter_tails`, box([0.075, 0.30, 0.10], rafters), "dark_timber", palette.timber);
  }

  const ridgeZ = eave + rise + 0.105;
  if (!minnan) {
    add("roof/ridge", "straight_ridge", sweep([[-roofWidth, 0, ridgeZ], [roofWidth, 0, ridgeZ]], 0.102), "ridge_tiles", palette.ridge);
    add("roof/ridge", "ridge_top_course", sweep([[-roofWidth, 0, ridgeZ + 0.08], [roofWidth, 0, ridgeZ + 0.08]], 0.043), "tiles_1", palette.tileAccent);
    return;
  }

  const ridgeShoulder = roofWidth - 0.62;
  const ridgePath = [
    [-roofWidth - 0.10, 0, ridgeZ + 0.38], [-roofWidth + 0.13, 0, ridgeZ + 0.20],
    [-ridgeShoulder, 0, ridgeZ + 0.037], [-ridgeShoulder + 0.6, 0, ridgeZ],
    [ridgeShoulder - 0.6, 0, ridgeZ], [ridgeShoulder, 0, ridgeZ + 0.037],
    [roofWidth - 0.13, 0, ridgeZ + 0.20], [roofWidth + 0.10, 0, ridgeZ + 0.38],
  ];
  add("roof/ridge", "curved_ridge_body", sweep(ridgePath, 0.105), "ridge_tiles", palette.ridge);
  add("roof/ridge", "ridge_ochre_inlay", sweep(ridgePath.map(([x, y, z]) => [x, y, z + 0.095]), 0.033), "ridge_ochre", [0.83, 0.58, 0.30]);

  for (const [name, side] of [["left", -1], ["right", 1]]) {
    for (const [fork, y] of [["front", -1], ["rear", 1]]) {
      const path = [
        [side * (roofWidth - 0.19), 0, ridgeZ + 0.18],
        [side * (roofWidth + 0.04), y * 0.08, ridgeZ + 0.30],
        [side * (roofWidth + 0.22), y * 0.21, ridgeZ + 0.51],
        [side * (roofWidth + 0.25), y * 0.37, ridgeZ + 0.72],
        [side * (roofWidth + 0.20), y * 0.48, ridgeZ + 0.84],
      ];
      add("roof/ridge", `${name}_${fork}_swallowtail`, sweep(path, 0.088, 0.18), "ridge_tiles", palette.ridge);
      add("roof/ridge", `${name}_${fork}_ochre_inlay`, sweep(path.map(([x, railY, z]) => [x, railY, z + 0.046]), 0.030, 0.16), "ridge_ochre", [0.83, 0.58, 0.30]);
    }
  }
}

function addGables(add, width, depth, palette, minnan, roof) {
  const sideThickness = minnan ? WALL_THICKNESS : 0.27;
  const halfDepth = depth / 2 - WALL_THICKNESS;
  let profile;

  if (minnan) {
    const top = Array.from({ length: 13 }, (_, index) => {
      const y = -halfDepth + halfDepth * index / 6;
      return [y, roof.height(y) - 0.08];
    });
    profile = [[-halfDepth, WALL_BASE], [halfDepth, WALL_BASE], ...top.reverse()];
  } else {
    const outer = roof.half + 0.15;
    const ledges = [outer, outer * 0.68, outer * 0.39, outer * 0.11];
    const edges = [...ledges.map(y => -y), ...ledges.toReversed()];
    const top = edges.slice(0, -1).flatMap((y, index) => {
      const end = edges[index + 1];
      const nearestRidge = y <= 0 && end >= 0 ? 0 : Math.min(Math.abs(y), Math.abs(end));
      const height = roof.height(nearestRidge) + 0.31;
      const placements = [-1, 1].map(side => [side * (width / 2 - sideThickness / 2), (y + end) / 2, height + 0.028]);
      const group = "walls/horsehead_wall_caps";
      const run = end - y;
      add(group, `step_cap_${index + 1}`, edgeBreak(box([0.425, run + 0.078, 0.063], placements), 0.009), "ridge_tiles", palette.ridge);
      const returns = placements.map(([x, center]) => [x, center, height - 0.029]);
      add(group, `step_cap_bed_${index + 1}`, box([0.359, run + 0.039, 0.064], returns), "stone_frieze", [0.47, 0.50, 0.51]);
      const tileCount = Math.max(2, Math.round(run / 0.14));
      const tiles = placements.flatMap(([x]) => Array.from({ length: tileCount }, (_, tile) => [
        x, y + run * (tile + 0.5) / tileCount, height + 0.061,
      ]));
      add(group, `step_drip_tile_${index + 1}`, roundEnds(0.036, 0.463, "x", tiles), "tiles_1", palette.tileAccent);
      const centerCap = index === 3;
      const direction = index < 3 ? -1 : 1;
      const endPoints = centerCap ? [y, end] : [direction < 0 ? y : end];
      const ornaments = placements.flatMap(([x]) => endPoints.map(edge => [x, edge, height + 0.119]));
      add(group, `step_finial_${index + 1}`, edgeBreak(box([0.27, 0.134, 0.136], ornaments), 0.018), "ridge_tiles", palette.ridge);
      const tops = ornaments.map(([x, edge, z]) => [x, edge + Math.sign(edge) * 0.018, z + 0.078]);
      add(group, `step_finial_coping_${index + 1}`, edgeBreak(box([0.312, 0.179, 0.043], tops), 0.008), "tiles_1", palette.tileAccent);
      return [[y, height], [end, height]];
    });
    profile = [[-halfDepth, WALL_BASE], [halfDepth, WALL_BASE], [halfDepth, WALL_TOP - 0.065], [outer, WALL_TOP - 0.065], ...top.reverse(), [-outer, WALL_TOP - 0.065], [-halfDepth, WALL_TOP - 0.065]];
  }

  for (const [name, sign] of [["left", -1], ["right", 1]]) {
    const side = sign * width / 2;
    const inner = sign * (width / 2 - sideThickness);
    const wall = extrude(profile, Math.min(side, inner), Math.max(side, inner));
    add("walls", `${name}_${minnan ? "gable" : "horsehead_wall"}`, `${wall} | rot(90, 0, 90)`, "wall_finish", palette.wall);
    const group = `walls/${name}_gable_ornaments`;
    const z = roof.eave + roof.rise * 0.415;
    const inset = sign * (width / 2 + 0.018);
    const radius = Math.min(0.32, roof.rise * 0.223);
    const trim = minnan ? palette.trim : palette.stone;
    add(group, `${name}_gable_vent`, roundEnds(radius, 0.039, "x", [[inset, 0, z]]), "ridge_tiles", palette.ridge);
    const surround = `torus(${number(radius)}, 0.037) | rot(0, 90, 0) | move(${number(inset + sign * 0.022)}, 0, ${number(z)})`;
    add(group, `${name}_vent_surround`, surround, "stone_window_surround", trim);
    for (let bar = 0; bar < 3; bar++) {
      const along = radius * bar * 0.32;
      const barHeight = 2 * Math.sqrt(radius ** 2 - along ** 2);
      const positions = (bar === 0 ? [0] : [-along, along]).map(y => [inset + sign * 0.038, y, z]);
      add(group, `${name}_vent_lattice_${bar}`, box([0.042, 0.021, barHeight], positions), "stone_window_surround", trim);
    }
    const rails = [-1, 1].map(direction => [inset + sign * 0.045, 0, z + radius * 0.30 * direction]);
    add(group, `${name}_vent_rails`, box([0.035, radius * 1.9, 0.027], rails), "stone_window_surround", trim);
    if (minnan) {
      const moulding = [[-0.105, 0.046], [-0.074, 0.112], [0.074, 0.112], [0.105, 0.046], [0.089, -0.081], [-0.089, -0.081]];
      const path = Array.from({ length: 17 }, (_, i) => {
        const y = (i / 8 - 1) * (roof.half - 0.01);
        return [side + sign * 0.385, y, roof.height(y) + 0.033];
      });
      add(group, `${name}_barge_coping`, `sweep(${points(moulding)}, ${points(path)})`, "ridge_tiles", palette.ridge);
      add(group, `${name}_barge_beading`, sweep(path.map(([x, y, h]) => [x + sign * 0.085, y, h + 0.038]), 0.026),
        "ridge_ochre", [0.83, 0.58, 0.30]);
      const horizontal = [side + sign * 0.047, 0, WALL_TOP - 0.05];
      add(group, `${name}_gable_string_course`, box([0.09, depth + 0.055, 0.105], horizontal), "stone_window_surround", trim);
    }
  }
}

function addBrickwork(add, width, depth, openings) {
  const brickWidth = 0.34;
  const brickHeight = 0.115;
  const xStep = brickWidth + 0.024;
  const zStep = brickHeight + 0.022;
  const colors = [[0.74, 0.38, 0.24], [0.69, 0.33, 0.22], [0.78, 0.43, 0.28]];
  const forbidden = [
    { x: openings.doorX, width: openings.doorWidth + 0.19, bottom: WALL_BASE, top: openings.doorTop + 0.12 },
    ...openings.windowOpenings.map(window => ({ ...window, width: window.width + 0.13, bottom: window.bottom - 0.09 })),
  ];
  const walls = ["front", "rear", "left", "right"].map(name => ({
    name,
    colors: colors.map(() => []),
  }));
  const [front, rear, left, right] = walls;
  const stoneCentres = [];
  for (let row = 0, z = WALL_BASE + 0.58; z < WALL_TOP - 0.16; row += 1, z += zStep) {
    const start = -width / 2 + 0.22 + (row % 2) * xStep / 2;
    for (let column = 0, x = start; x < width / 2 - 0.19; column += 1, x += xStep) {
      const overlaps = forbidden.some(opening =>
        Math.abs(x - opening.x) < (opening.width + brickWidth) / 2 &&
        z + brickHeight / 2 > opening.bottom && z - brickHeight / 2 < opening.top,
      );
      const tone = (row * row * 7 + column * 5 + row * column) % colors.length;
      if (!overlaps) front.colors[tone].push([x, -depth / 2 - 0.008, z]);
      rear.colors[tone].push([x, depth / 2 + 0.008, z]);
    }
    const sideStart = -depth / 2 + 0.22 + (row % 2) * xStep / 2;
    for (let column = 0, y = sideStart; y < depth / 2 - 0.19; column += 1, y += xStep) {
      // Reproducible irregular bond stones, concentrated toward the foot of the walls.
      const bondOffset = (column * 67 + row * 31 + row * column * 7 + column * column) % 53;
      const pair = bondOffset < (row < 8 ? 4 : 2) && y + xStep < depth / 2 - 0.19;
      for (const sign of [-1, 1]) {
        if (pair) {
          stoneCentres.push([sign * (width / 2 + 0.008), y + xStep / 2, z]);
        } else {
          const tone = (row * 11 + column * column + row * column) % colors.length;
          const side = sign === -1 ? left : right;
          side.colors[tone].push([sign * (width / 2 + 0.008), y, z]);
        }
      }
      if (pair) {
        column++;
        y += xStep;
      }
    }
  }
  for (const wall of walls) {
    const face = wall === front || wall === rear;
    const size = face ? [brickWidth, 0.032, brickHeight] : [0.032, brickWidth, brickHeight];
    for (const [index, centers] of wall.colors.entries()) {
      if (centers.length) add("walls/brickwork", `${wall.name}_bricks_${index + 1}`, box(size, centers), `brick_${index + 1}`, colors[index]);
    }
  }
  if (stoneCentres.length) {
    const stone = box([0.056, brickWidth + xStep, brickHeight + 0.006], stoneCentres);
    add("walls/brickwork", "granite_bond_stones", edgeBreak(stone, 0.009), "stone_bond", [0.66, 0.615, 0.54]);
  }
}

export function buildScultaScript(spec, section = "all") {
  const { region, width, depth } = spec;
  const palette = PALETTES[region];
  const minnan = region === "minnan";
  const roof = roofSection(depth, minnan);
  const opening = facadeOpenings(spec);
  const lines = ["# Regional dwelling study", 'units("m")'];
  const add = (group, name, expression, material, color, metallic = 0) => {
    lines.push(`${name} = ${expression} | mat("${material}", color=${point(color)}, roughness=0.81, metallic=${metallic}) | group("${group}")`);
  };

  if (section !== "roof") {
    addFoundation(add, width, depth, opening, palette.stone);
    addFront(add, width, depth, opening, palette, minnan);
    addGables(add, width, depth, palette, minnan, roof);
    addBuildingSkirting(add, width, depth, opening, palette, minnan);
    if (minnan) addBrickwork(add, width, depth, opening);
  }
  if (section !== "body") addRoof(add, width, depth, palette, minnan, roof);

  return `${lines.join("\n")}\n`;
}
