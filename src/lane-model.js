import { buildScultaScript } from './building.js';
import { createPortableObj, packGlb, readGlb } from './exports.js';

function exportScene(engine, script, format) {
  const session = engine.createSession();
  try {
    session.eval(script, { strict: true });
    return session.exportSceneBytes(format);
  } finally {
    session.free();
  }
}

function housePlacements({ alley, width, depth }) {
  const houses = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < alley.count; i++) {
      houses.push({
        name: `house_${side < 0 ? 'left' : 'right'}_${i + 1}`,
        side,
        x: side * (alley.width / 2 + 0.95 + depth / 2),
        y: (i - (alley.count - 1) / 2) * (width + 1.1),
      });
    }
  }
  return houses;
}

function instanceGlb(engine, house, street, placements) {
  // Wrap every original group so Sculta can build a single shared mesh and material table.
  const template = house.replaceAll('group("', 'group("lane_template/');
  const bytes = exportScene(engine, template + street, 'glb');
  const { document, trailingChunks } = readGlb(bytes);
  const { nodes } = document;
  const roots = document.scenes[document.scene].nodes;
  const source = roots.find(i => nodes[i].name === 'lane_template');
  if (source === undefined) throw new Error('Missing Sculta dwelling group');

  // glTF trees may share meshes but each child node must have just one parent.
  function copyTree(index) {
    const node = { ...nodes[index] };
    if (node.children) node.children = node.children.map(copyTree);
    return nodes.push(node) - 1;
  }
  for (const [index, { name, side, x, y }] of placements.entries()) {
    const root = index === 0 ? source : copyTree(source);
    if (index !== 0) roots.push(root);
    Object.assign(nodes[root], {
      name,
      translation: [x, 0, -y],
      rotation: [0, -side * Math.SQRT1_2, 0, Math.SQRT1_2],
    });
  }
  return packGlb(document, trailingChunks);
}

function expandObj(engine, house, street, placements) {
  const ground = Buffer.from(createPortableObj(exportScene(engine, street, 'obj')));
  const parts = [ground];
  let vertexOffset = ground.toString().match(/^v /gm)?.length ?? 0;
  const source = Buffer.from(exportScene(engine, house, 'obj')).toString();
  // Sculta 0.4 OBJ uses polygon faces with positive vertex indices, no vt or vn.
  const records = source.trim().split('\n').filter(line => line && !line.startsWith('#')).map(line => {
    const [type, ...fields] = line.split(' ');
    if (type === 'o') return { type, name: fields.join(' ') };
    const values = fields.map(Number);
    if (!['v', 'f'].includes(type) || !values.every(Number.isFinite)) {
      throw new Error('Unexpected Sculta OBJ record');
    }
    return { type, values };
  });
  const vertexCount = records.filter(record => record.type === 'v').length;
  for (const { name, side, x, y } of placements) {
    const lines = records.map(record => {
      if (record.type === 'o') return `o ${name}_${record.name}`;
      if (record.type === 'f') return 'f ' + record.values.map(i => i + vertexOffset).join(' ');
      // Rotate the front towards the lane, then convert Sculta (X,Y,Z) to (X,Z,-Y).
      const [vx, vy, vz] = record.values;
      return `v ${(x + side * vy).toFixed(6)} ${vz.toFixed(6)} ${(side * vx - y).toFixed(6)}`;
    });
    parts.push(Buffer.from(lines.join('\n') + '\n'));
    vertexOffset += vertexCount;
  }
  return Buffer.concat(parts);
}

export function buildLaneModel(engine, spec, streetScript, format = 'glb') {
  const house = buildScultaScript(spec);
  const placements = housePlacements(spec);
  if (format === 'obj') return expandObj(engine, house, streetScript, placements);
  if (format === 'glb') return instanceGlb(engine, house, streetScript, placements);
  throw new Error('Unsupported lane export format');
}
