import { assemble } from './assemble.js';
import { buildScultaScript } from './building.js';
import { buildPieceScript } from './furnishings.js';
import { buildStreetScript } from './lane.js';
import { furnishings, lots } from './layout.js';
import { buildPavilionScript } from './pavilion.js';
import { finishBuilding } from './surfaces.js';
import { buildTeahouseScript } from './teahouse.js';
import { buildYaodongScript } from './yaodong.js';
import { buildYellowCraneScript } from './yellow-crane.js';
import { townParts } from './town.js';

const builders = {
  huizhou: buildScultaScript,
  minnan: buildScultaScript,
  'yellow-crane': buildYellowCraneScript,
  pavilion: buildPavilionScript,
  teahouse: buildTeahouseScript,
  yaodong: buildYaodongScript,
};

function street(spec) {
  const rows = lots(spec);
  const houses = new Map();
  const roof = buildScultaScript(spec, 'roof');
  function house(facade) {
    const key = facade.door + facade.windows;
    if (!houses.has(key)) houses.set(key, [buildScultaScript({ ...spec, ...facade }, 'body'), roof]);
    return houses.get(key);
  }
  const parts = [{ script: buildStreetScript(spec, rows) }];
  for (const row of rows) {
    const { x, y, scale, angle, side, i, type, size } = row;
    const name = type + (side < 0 ? '_left_' : '_right_') + (i + 1);
    const script = type === 'house' ? house(row.facade) : type === 'pavilion' ?
      buildPavilionScript({ width: size, depth: size }) : buildTeahouseScript(spec);
    parts.push({ script, name, x, y, scale, angle });
    if (type === 'pavilion') {
      // Reuse the same pierced panel as the loose asset but fit it to the garden.
      const span = spec.width + 1.08;
      const count = Math.max(1, Math.round(span / 3.6));
      const step = span / count;
      const center = (i - (spec.alley.count - 1) / 2) * (spec.width + 1.1);
      for (let j = 0; j < count; j++) {
        parts.push({
          script: buildPieceScript('wall'), name: 'garden_wall_' + (j + 1),
          angle, x: row.front + side * (size + .36),
          y: center + step * (j + .5 - count / 2), scale: [step / 3.6, 1, 1],
        });
      }
    }
  }
  return parts;
}

function sceneParts(spec) {
  const parts = spec.alley ? street(spec) : [{ script: builders[spec.region](spec) }];
  if (spec.town) parts.push(...townParts(spec));
  for (const [index, {kind, x, y, angle}] of furnishings(spec).entries()) {
    parts.push({ name: 'prop_' + (index + 1) + '_' + kind, script: buildPieceScript(kind), x, y, angle });
  }
  return parts;
}

// Keep the same local axes in single downloads as in the editable instance hierarchy.
export function buildScene(engine, spec, format = 'glb', pieceKind = null) {
  const parts = pieceKind === null ? sceneParts(spec) : [{ script: buildPieceScript(pieceKind) }];
  const bytes = assemble(engine, parts, format);
  if (format === 'obj') return bytes;
  const result = finishBuilding(bytes, spec);
  return Buffer.from(result.buffer, result.byteOffset, result.byteLength);
}
