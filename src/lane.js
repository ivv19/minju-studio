import { buildLanePropsScript } from './lane-props.js';

export function buildStreetScript(spec, lots) {
  const { width, count } = spec.alley;
  const length = (spec.width + 1.1) * count + 2.4;
  const rows = Math.ceil(length / .48);
  const columns = Math.ceil(width / .89);
  const pitch = length / rows;
  const block = width / columns;
  const lines = [buildLanePropsScript(spec, lots)];
  const point = coords => '(' + coords.map(v => Number(v.toFixed(5))).join(',') + ')';
  function course(name, size, centers, tone, bevel = .008) {
    if (!centers.length) return;
    const shape = 'box(' + point(size).slice(1,-1) + ', at=[' + centers.map(point).join(',') + '])';
    const finish = 'mat("lane_stone_' + name + '", color=' + point([tone, tone + .02, tone + .022]) + ', roughness=0.86)';
    lines.push(name + ' = ' + shape + (bevel ? ' | bevel(all, ' + bevel + ')' : '') + ' | ' + finish + ' | group("lane_road")');
  }
  const slabs = [[], [], []];
  const ends = [];
  const verges = [];
  for (let row = 0; row < rows; row++) {
    const y = (row + .5) * pitch - length / 2;
    const offset = row % 2;
    for (let col = 0; col < columns - offset; col++) {
      slabs[(col + row + row * col) % 3].push([(col + .5 + offset * .5) * block - width / 2, y, -.05]);
    }
    for (const side of [-1, 1]) {
      if (offset) ends.push([side * (width / 2 - block / 4), y, -.05]);
      verges.push([side * (width / 2 + .526), y, -.05]);
    }
  }
  slabs.forEach((positions, i) => course('paving_' + i, [block - .007, pitch - .007, .10], positions, .45 + .035 * i));
  course('half_pavers', [block / 2 - .007, pitch - .007, .10], ends, .49);
  course('edge_pavers', [.842, pitch - .007, .10], verges, .44);
  course('drain_bed', [width + 1.9, length, .07], [[0, 0, -.135]], .19, 0);
  if (lots) {
    // Each recessed facade gets a paved forecourt and a short crossing over the
    // side drain. Leave the drainage channel exposed between doorways.
    for (const [index, lot] of lots.entries()) {
      const stride = spec.width + 1.1;
      const y = (lot.i - (count - 1) / 2) * stride;
      const inner = width / 2 + .95;
      const span = Math.abs(lot.front) - inner + (lot.type === 'pavilion' ? lot.size + .72 : .72);
      const rows = Math.ceil(stride / .653);
      const cols = Math.ceil(span / 1.13);
      const dx = span / cols;
      const dy = stride / rows;
      const slabs = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          slabs.push([lot.side * (inner + dx * (col + .5)), y + (row + .5 - rows / 2) * dy, -.05]);
        }
      }
      course('court_' + index, [dx - .007,dy - .007,.10], slabs, [.47,.435,.535,.48][index % 4]);
      course('court_base_' + index, [span,stride,.065], [[lot.side * (inner + span / 2),y,-.1325]],.26,0);
      course('drain_cover_' + index, [.102,.342,.061], [-1,0,1].map(i =>
        [lot.side * (width / 2 + .052), lot.doorY + i * .355, -.031]),.38,.004);
    }
  }
  return lines.join('\n') + '\n';
}
