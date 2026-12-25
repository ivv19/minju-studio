// "Cha" brush outlines from Ma Shan Zheng (SIL OFL 1.1, see plaque-OFL.txt).
const teaGlyph = [
  [[82,-266],[78,-270],[80,-276],[93,-289],[99,-301],[106,-311],[122,-326],[140,-349],[160,-379],[172,-394],[189,-404],[210,-409],[227,-408],[242,-401],[252,-391],[256,-380],[255,-354],[244,-323],[234,-304],[222,-289],[210,-280],[174,-265],[143,-257],[116,-255],[93,-261]],
  [[-253,-232],[-270,-243],[-282,-258],[-286,-273],[-288,-280],[-293,-291],[-301,-306],[-310,-326],[-312,-342],[-307,-360],[-295,-384],[-290,-393],[-285,-405],[-278,-416],[-271,-421],[-261,-422],[-245,-419],[-224,-411],[-212,-400],[-209,-385],[-207,-373],[-197,-349],[-195,-337],[-194,-326],[-191,-321],[-188,-317],[-182,-308],[-175,-294],[-163,-271],[-152,-253],[-147,-245],[-139,-229],[-136,-219],[-139,-216],[-145,-218],[-157,-225],[-193,-249],[-205,-255],[-212,-257],[-216,-252],[-221,-242],[-227,-231],[-236,-228]],
  [[-70,3],[-76,-7],[-80,-18],[-83,-35],[-85,-58],[-88,-95],[-130,-108],[-167,-121],[-197,-134],[-219,-143],[-234,-149],[-244,-156],[-246,-164],[-239,-173],[-225,-182],[-201,-192],[-175,-193],[-149,-186],[-125,-175],[-108,-168],[-97,-165],[-92,-164],[-91,-170],[-90,-186],[-90,-212],[-91,-249],[-91,-286],[-92,-315],[-94,-337],[-95,-351],[-97,-366],[-100,-375],[-106,-379],[-118,-383],[-131,-390],[-135,-398],[-132,-408],[-120,-421],[-108,-436],[-102,-452],[-98,-465],[-91,-477],[-82,-485],[-73,-487],[-66,-490],[-56,-495],[-51,-499],[-47,-500],[-46,-498],[-45,-494],[-44,-486],[-40,-482],[-34,-474],[-27,-459],[-21,-442],[-19,-427],[-17,-404],[-13,-371],[-10,-339],[-7,-300],[-5,-255],[-2,-204],[2,-142],[16,-140],[42,-135],[60,-133],[73,-133],[79,-136],[86,-139],[100,-138],[134,-131],[144,-125],[146,-118],[133,-105],[131,-100],[129,-93],[122,-84],[107,-75],[82,-70],[55,-67],[35,-68],[24,-72],[19,-75],[11,-76],[2,-73],[-3,-63],[-9,-37],[-17,-16],[-26,1],[-35,9],[-47,15],[-57,18],[-62,18],[-64,17],[-67,12]],
  [[-244,434],[-244,419],[-243,406],[-239,387],[-232,363],[-222,333],[-219,322],[-220,318],[-224,316],[-233,311],[-249,303],[-268,291],[-282,282],[-290,275],[-296,262],[-296,243],[-294,237],[-287,230],[-275,222],[-255,214],[-240,211],[-228,213],[-217,221],[-204,231],[-195,231],[-188,220],[-180,207],[-167,194],[-155,185],[-146,184],[-138,188],[-134,193],[-131,204],[-129,225],[-129,249],[-131,270],[-135,287],[-143,310],[-153,339],[-158,356],[-160,374],[-165,398],[-179,418],[-202,434],[-217,441],[-227,444],[-240,442]],
  [[80,491],[77,480],[73,465],[65,426],[54,394],[46,377],[35,355],[20,327],[2,293],[-14,266],[-27,245],[-37,232],[-48,218],[-58,235],[-64,244],[-68,249],[-74,251],[-85,252],[-94,251],[-100,250],[-102,247],[-103,241],[-109,219],[-124,192],[-147,160],[-195,97],[-242,34],[-287,-21],[-319,-56],[-357,-96],[-431,-170],[-456,-194],[-475,-214],[-489,-228],[-497,-237],[-500,-241],[-492,-243],[-479,-239],[-459,-231],[-433,-217],[-401,-198],[-364,-174],[-315,-140],[-280,-115],[-252,-92],[-207,-52],[-188,-33],[-175,-12],[-165,4],[-151,23],[-132,44],[-104,78],[-82,111],[-71,128],[-63,139],[-57,142],[-52,140],[-44,132],[-33,119],[-19,101],[20,54],[40,28],[58,9],[78,-13],[112,-48],[128,-62],[148,-78],[167,-92],[176,-101],[187,-111],[204,-123],[228,-138],[258,-156],[288,-172],[312,-184],[329,-191],[339,-193],[345,-192],[356,-187],[371,-180],[401,-167],[440,-155],[465,-149],[483,-144],[493,-141],[498,-136],[500,-129],[499,-122],[495,-116],[484,-110],[465,-103],[439,-94],[405,-85],[386,-78],[373,-74],[366,-71],[346,-61],[325,-50],[296,-36],[257,-16],[223,2],[196,18],[159,44],[120,77],[82,110],[38,144],[17,160],[0,171],[-11,178],[-18,180],[-22,182],[-23,187],[-23,192],[-20,193],[-16,195],[-8,200],[4,209],[27,226],[53,245],[69,256],[79,265],[84,272],[89,280],[98,283],[109,279],[121,269],[133,260],[142,255],[151,256],[165,262],[184,265],[210,264],[234,262],[248,264],[270,267],[277,268],[280,271],[282,277],[284,290],[284,307],[280,319],[274,327],[272,335],[269,346],[258,354],[240,359],[215,363],[196,363],[185,362],[181,360],[178,355],[167,352],[153,350],[144,347],[138,348],[137,351],[137,356],[142,374],[152,400],[159,424],[160,439],[154,452],[139,470],[127,483],[123,490],[122,493],[116,494],[111,495],[110,497],[108,499],[104,500],[92,499],[84,496]],
];

const colors = {
  stone_sill: [.565, .545, .523],
  stone_drum: [.39, .392, .384],
  wood_walnut: [.288, .162, .089],
  wood_column: [.395, .19, .106],
  wood_rail: [.58, .274, .133],
  wood_teak: [.475, .279, .142],
  wood_door: [.407, .138, .09],
  wood_ink: [.105, .133, .112],
  aged_brass: [.78, .567, .274],
  plaque_script: [1, .81, .376],
  wall_finish: [.89, .846, .75],
  shadowed_recess: [.76, .53, .26],
  tiles_ink: [.22, .24, .235],
  tiles_ridge: [.346, .357, .328],
  green_leaf_celadon: [.715, .838, .725],
  green_leaf_indigo: [.091, .201, .264],
  green_leaf_canvas: [.94, .813, .567],
  green_leaf_tassel: [.711, .105, .049],
};
const n = x => Number(x.toFixed(5));
const seq = (count, fn) => Array.from({ length: count }, (_, i) => fn(i));
const sides = [-1, 1];
const tuple = values => '(' + values.map(n).join(',') + ')';
const points = values => '[' + values.map(tuple).join(',') + ']';
const box = (a, b, c, centers, bevel) =>
  `box(${n(a)},${n(b)},${n(c)}, at=${Array.isArray(centers[0]) ? points(centers) : tuple(centers)})` +
  (bevel ? ` | bevel(all,${n(bevel)})` : '');
const cyl = (r, h, at, axis = 'z') =>
  `cyl(${n(r)},${n(h)}, axis=${axis}, segs=12, at=${points(at)})`;
const tube = (path, r) => `tube(${points(path)}, r=${n(r)}, segs=8)`;

function roof(add, width, depth) {
  const span = width / 2 + .36;
  const eave = 6.11;
  const top = eave + 1.28 + .025 * depth;
  const runs = Math.ceil(span * 2 / .162);
  const slope = seq(11, i => i / 10);
  const across = seq(runs * 2 + 1, i => i / runs - 1);
  for (const side of sides) {
    const name = side < 0 ? 'front' : 'rear';
    const part = (label, shape, material) => add('roof/' + name, name + '_' + label, shape, material);
    function point(x, t, rise = 0) {
      const corner = x ** 8 * (1 - t) ** 2;
      const length = depth / 2 + (side < 0 ? .945 : .527);
      return [x * span, side * (length * (1 - t) + .073 * corner),
        eave + (top - eave) * t ** 1.56 + .326 * corner + rise];
    }
    const shell = slope.map(t => points(across.map((x, i) => point(x, t, i % 2 ? .043 : 0))));
    part('pantiles', `sheet([${shell}], t=.077) | flat()`, 'tiles_ink');
    const ends = across.filter((_, i) => i % 2).map(x => point(x, 0, .01));
    part('tile_ends', cyl(.05, .143, ends, 'y'), 'tiles_ridge');
    part('fascia', tube(across.map(x => point(x, 0, -.084)), .065), 'wood_column');
    const ties = ends.filter((_, i) => i % 2 === 0).map(([x, y, z]) => [x, y - side * .403, z - .105]);
    part('rafters', box(.079, .816, .076, ties), 'wood_teak');
    for (const sign of sides) {
      const label = sign < 0 ? 'west' : 'east';
      const curve = slope.map(t => point(sign, t, .076));
      const [x, y, z] = curve[0];
      part(label + '_verge', tube([[x, y + .162 * side, z + .181], [x, y + .126 * side, z + .06], ...curve], .082), 'tiles_ridge');
      part(label + '_bargeboard', tube(slope.map(t => point(sign, t, -.081)), .094), 'wood_walnut');
    }
  }
  const ridge = seq(31, i => {
    const x = i / 15 - 1;
    return [x * (span + .055), 0, top + .102 + .154 * x ** 10];
  });
  add('roof', 'tile_ridge', tube(ridge, .119), 'tiles_ridge');
  for (const side of sides) {
    const end = side * (span + .055);
    const curl = [[end, 0, top + .25], [end + .059 * side, 0, top + .298], [end + .072 * side, 0, top + .49]];
    add('roof', side < 0 ? 'west_finial' : 'east_finial', tube(curl, .075), 'tiles_ink');
  }
}

function shop(add, front, cols, pitch) {
  const counterWidth = (pitch - .244);
  const mid = cols[0] + pitch / 2;
  const y = front + .315;
  const part = (name, shape, color) => add('shop', name, shape, color);
  part('counter', box(counterWidth, .467, .819, [mid, y, .685], .02), 'wood_column');
  part('counter_edge', box(counterWidth + .115, .573, .11, [mid, y, 1.128], .018), 'wood_teak');
  part('counter_trim', box(counterWidth, .048, .057, [.368, .988].map(z => [mid, y - .233, z])), 'aged_brass');
  const count = Math.max(2, Math.ceil(counterWidth / .525));
  const jars = seq(count, i => [mid + ((i + .5) / count - .5) * counterWidth, y, 1.304]);
  part('tea_tins', cyl(.098, .268, jars), 'green_leaf_celadon');
  part('tin_lids', cyl(.081, .039, jars.map(([x, y]) => [x, y, 1.449])), 'wood_teak');
  part('tin_bands', cyl(.102, .026, jars), 'aged_brass');
  for (const [index, u] of cols.slice(1, -1).entries()) {
    const cx = u + pitch / 2;
    const back = front + .767;
    const bay = pitch - .145;
    const group = 'shop/bay_' + (index + 2);
    const insert = (name, shape, color) => add(group, 'shop_' + index + '_' + name, shape, color);
    if (index === 0) {
      insert('door', box(bay / 2 - .013, .126, 2.33, sides.map(s => [cx + s * bay / 4, back, 1.435]), .011), 'wood_door');
      insert('handles', cyl(.049, .053, sides.map(s => [cx + s * .082, back - .144, 1.089]), 'y'), 'aged_brass');
    }
    insert('lower_panel', box(bay / 2 - .103, .122, .689, sides.map(s => [cx + s * bay / 4, back - .052, .711]), .012), 'wood_teak');
    insert('pane', box(bay - .115, .086, 1.282, [cx, back - .056, 1.836]), 'shadowed_recess');
    const bars = seq(7, i => [cx + bay * (i - 3) / 8, back - .153, 1.836]);
    insert('bars', box(.05, .074, 1.356, bars), 'wood_walnut');
    insert('rails', box(bay - .093, .099, .063, [1.2,1.492,2.19,2.473].map(z => [cx, back - .145, z])), 'wood_teak');
  }
  const brackets = cols.flatMap(x => [2.86, 5.823].map(z => [x, front - .269, z]));
  part('brackets', box(.14, .794, .127, brackets, .007), 'wood_column');
  part('stepped_braces', box(.254, .52, .123, brackets.map(([x,y,z]) => [x, y + .123, z - .116])), 'wood_teak');
  part('brass_tips', box(.133, .029, .112, brackets.map(([x, y, z]) => [x, y - .398, z])), 'aged_brass');
  const awning = seq(13, i => {
    const u = i / 12;
    return points(seq(19, j => {
      const t = j / 18;
      return [mid + (t - .5) * (pitch - .112), front + .08 - u * .862,
        2.797 - .346 * u - .067 * Math.sin(Math.PI * u) - .031 * Math.sin(Math.PI * t)];
    }));
  });
  part('indigo_awning', `sheet([${awning}], t=.022)`, 'green_leaf_indigo');
  part('awning_edge', box(pitch - .112, .038, .054, [mid, front - .773, 2.421]), 'green_leaf_canvas');
  const tabs = seq(7, i => [mid + (pitch - .112) * (i - 3) / 7, front - .773, 2.318]);
  part('awning_fringe', box((pitch - .112) / 7 - .012, .031, .159, tabs, .008), 'green_leaf_indigo');
  part('awning_support', cyl(.032, .84, sides.map(s => [mid + s * (pitch - .138) / 2, front - .373, 2.417]), 'y'), 'wood_walnut');
}

function upperFloor(add, width, front, cols, pitch) {
  const group = 'gallery';
  const y = front - .533;
  const part = (name, shape, material) => add(group, name, shape, material);
  part('gallery_deck', box(width + .335, .905, .145, [0, front - .256, 3.118], .013), 'wood_column');
  part('gallery_band', box(width + .334, .041, .035, [0, front - .705, 3.124]), 'aged_brass');
  const pillars = cols.map(x => [x, y, 4.605]);
  part('gallery_columns', cyl(.084, 2.92, pillars), 'wood_column');
  part('gallery_capitals', cyl(.112, .14, cols.map(x => [x, y, 5.786])), 'aged_brass');
  part('gallery_handrail', box(width + .106, .124, .09, [0, y, 4.04], .013), 'wood_rail');
  part('gallery_base', box(width + .106, .105, .084, [0, y, 3.36], .011), 'wood_rail');
  const balusters = cols.slice(0, -1).flatMap(x => seq(5, i => [x + (i + 1) * pitch / 6, y, 3.699]));
  part('balusters', box(.061, .068, .66, balusters), 'wood_rail');
  part('baluster_knots', box(.091, .09, .1, balusters, .011), 'aged_brass');
  part('gallery_header', box(width + .412, .187, .192, [0, y, 5.93]), 'wood_teak');
  for (const [i, x] of cols.slice(0, -1).entries()) {
    const cx = x + pitch / 2;
    const pane = pitch - .207;
    const insert = (name, shape, material) => add('gallery/lattice', 'upper_' + i + '_' + name, shape, material);
    insert('casing', box(pane + .127, .141, 1.853, [cx, front + .129, 4.68], .008), 'wood_walnut');
    insert('paper', box(pane, .063, 1.72, [cx, front + .048, 4.68]), 'shadowed_recess');
    const uprights = seq(7, j => [cx + (j - 3) * pane / 8, front, 4.68]);
    insert('bars', box(.038, .087, 1.742, uprights), 'wood_teak');
    insert('frame', box(pane + .044, .089, .055, [3.82,4.26,5.135,5.54].map(z => [cx, front - .011, z])), 'wood_column');
    for (const sign of sides) {
      const diamond = [[0, .339], [.184, 0], [0, -.339], [-.184, 0], [0, .339]];
      const span = Math.min(pane, 1.84);
      const path = diamond.map(([dx, dz]) => [cx + sign * .25 * pane + dx * span, front - .04, 4.688 + dz]);
      insert(sign < 0 ? 'left_fret' : 'right_fret', tube(path, .028), 'wood_rail');
    }
    const fretwork = seq(5, j => {
      const u = cx + (j - 2) * pitch / 5.5;
      return [u, y, 5.65];
    });
    insert('eave_fret', box(.062, .082, .364, fretwork), 'wood_rail');
  }
  part('gallery_trim', box(width, .078, .055, [0,y,5.576]), 'wood_rail');
}

function signage(add, front, x) {
  const group = 'shop/banner';
  const y = front - .82;
  const z = 2.162;
  add(group, 'sign_beam', box(.076, .924, .076, [x, front - .462, 2.872]), 'wood_teak');
  add(group, 'sign_crossbar', cyl(.033,.575,[[x, y, 2.862]], 'x'), 'aged_brass');
  add(group, 'suspension', box(.029, .039, .25, sides.map(sign => [x + sign * .227, y, 2.707])), 'aged_brass');
  add(group, 'banner_top', cyl(.03, .836, [[x, y, 2.588]], 'x'), 'aged_brass');
  add(group, 'banner_back', box(.692,.039,.848,[x, y, z],.009), 'green_leaf_canvas');
  add(group, 'banner_face', box(.636,.032,.78,[x, y - .017, z]), 'green_leaf_indigo');
  for (const [index, outline] of teaGlyph.entries()) {
    const path = outline.map(([u, v]) => [x + .00052 * u, z + .00057 * v]);
    const stroke = `extrude2d(${points(path)},${n(-y + .031)},${n(-y + .051)}) | rot(90,0,0)`;
    add(group, 'tea_brush_' + index, stroke, 'plaque_script');
  }
  add(group, 'banner_bottom', cyl(.03, .758, [[x,y,1.738]], 'x'), 'aged_brass');
  add(group, 'banner_tassels', cyl(.024,.142,sides.map(sign => [x + sign * .312, y, 1.659])), 'green_leaf_tassel');
}

function sideWindows(add, width, depth) {
  const span = Math.min(1.73, depth * .275);
  const faces = sides.flatMap(side => [-.055, .316].map(t => [side, t * depth]));
  const at = (offset, z, dy = [0]) => faces.flatMap(([side, y]) =>
    dy.map(delta => [(width / 2 + offset) * side, y + delta, z]));
  const window = (name, shape, material) => add('frame/side_windows', name, shape, material);
  window('window_frames', box(.086,span + .135,1.752, at(.036,4.685)), 'wood_walnut');
  for (const [index, [side, y]] of faces.entries()) {
    window('window_paper_' + index, box(.065,span,1.6, [(width/2 + .063) * side, y, 4.685]), 'shadowed_recess');
  }
  const uprights = seq(7, i => (i - 3) * span / 8);
  window('window_mullions', box(.053,.034,1.607, at(.108,4.685,uprights)), 'wood_column');
  window('window_rails', box(.061,span + .02,.042, [4.097,4.241,5.129,5.273].flatMap(z => at(.107,z))), 'wood_teak');
  window('window_sills', box(.214,span + .2,.098, at(.051,3.823), .01), 'wood_walnut');
  const rear = depth / 2;
  const rearWidth = Math.min(width / 3, 2.32);
  const rearPosts = sides.flatMap(side => [0,1].map(i => [side * (width / 2 - .15 - i * .184 * width), rear, 3.143]));
  window('back_posts', box(.157,.184,5.84,rearPosts), 'wood_column');
  window('back_rails', box(width,.158,.176,[.362,3.068,5.93].map(z => [0,rear,z])), 'wood_teak');
  window('back_panel', box(rearWidth + .137,.103,1.385,[0,rear + .039,4.685]), 'wood_walnut');
  window('back_pane', box(rearWidth,.064,1.252,[0,rear + .086,4.685]), 'shadowed_recess');
  window('back_bars', box(.043,.063,1.25,seq(9, i => [(i - 4) * rearWidth / 10, rear + .128, 4.685])), 'wood_teak');
  window('back_sills', box(rearWidth + .167,.143,.071,[4.088,5.28].map(z => [0,rear + .123,z])), 'wood_column');
}

export function buildTeahouseScript({ width, depth }) {
  const lines = ['units("m")'];
  const add = (group, label, shape, material) => {
    const finish = `mat("${material}", color=${tuple(colors[material])}, roughness=.787)`;
    lines.push(`tea_${label} = ${shape} | ${finish} | group("teahouse/${group}")`);
  };
  const count = width > 8.75 ? 5 : 3;
  const pitch = (width - .323) / count;
  const cols = seq(count + 1, i => (i - count / 2) * pitch);
  const front = -depth / 2;
  add('foundation', 'plinth', box(width + .22, depth + .388, .274, [0, -.089, .137], .018), 'stone_drum');
  add('foundation', 'step', box(width * .75, .447, .148, [0, front - .48, .074], .013), 'stone_sill');
  add('frame', 'lower_shell', box(width,depth - .842,2.788,[0,.421,1.67]), 'wood_walnut');
  add('frame', 'upper_shell', box(width,depth - .17,2.959,[0,.085,4.59]), 'wall_finish');
  const posts = cols.map(x => [x, front, 1.703]);
  add('frame', 'shop_columns', cyl(.105,2.842, posts), 'wood_column');
  add('frame', 'column_bases', cyl(.161,.246, cols.map(x => [x, front, .388])), 'stone_sill');
  add('frame', 'column_collars', cyl(.129,.077, cols.map(x => [x, front, .517])), 'aged_brass');
  const pillars = sides.flatMap(sign => [-.25, .14, .49].map(t => [sign * width / 2, depth * t, 3.143]));
  add('frame', 'side_posts', box(.167,.162,5.819,pillars), 'wood_column');
  const bands = sides.flatMap(sign => [.363,3.074,5.93].map(z => [sign * width / 2, 0, z]));
  add('frame', 'side_rails', box(.141,depth,.174,bands), 'wood_teak');
  const profile = [[-depth/2,5.999],[depth/2,5.999],[depth/2,6.14],[0,7.373 + depth * .025],[-depth/2,6.14]];
  add('frame', 'attic', `extrude2d(${points(profile)},${n(-width/2)},${n(width/2)}) | rot(90,0,90)`, 'wood_walnut');
  sideWindows(add, width, depth);
  shop(add, front, cols, pitch);
  upperFloor(add, width, front, cols, pitch);
  signage(add, front, cols.at(-2) + .057);
  roof(add, width, depth);
  return lines.join('\n') + '\n';
}
