import { readFileSync } from 'node:fs';
import { packGlb, readGlb } from './exports.js';

const maps = new Map();

function sourceMap(key) {
  if (!maps.has(key)) {
    maps.set(key, readFileSync(new URL('../assets/materials/' + key + '.jpg', import.meta.url)));
  }
  return maps.get(key);
}

function surfaceFor(name, spec) {
  if (name.startsWith('town_terrain')) return 'terrain';
  if (name.startsWith('town_nature')) return 'nature';
  if (/^(fabric_|produce_|ceramic_|water_well)/.test(name)) return 'accent';
  if (name.startsWith('green_leaf')) return 'leaf';
  if (/lantern_silk|recess|window_paper/.test(name)) return 'light';
  if (/brass|gilt|bronze|plaque_script/.test(name)) return 'metal';
  if (/tiles?|glazed|terracotta|ridge/.test(name)) return 'tile';
  if (name === 'wall_finish') return spec.region === 'huizhou' ? 'lime' : 'brick';
  if (/brick/.test(name)) return 'brick';
  if (/stone|granite|ashlar/.test(name)) return 'stone';
  return 'wood';
}

// Ratio between the mean linear albedo of a scan and the authored material.
const surfaces = {
  terrain: { span: 11 },
  lime:  { scan: 'grey_plaster',    gain: 1.0, span: 2.4375, relief: 0.7, dry: 1.0, wet: 0.74 },
  brick: { scan: 'grey_plaster_02', gain: 2.4, span: 1.65, relief: 0.72, dry: 1.0, wet: 0.53 },
  wood:  { scan: 'rough_wood',      gain: 4.1, span: 1.6, relief: 0.47, dry: 0.91, wet: 0.53 },
  tile:  { scan: 'grey_plaster',    gain: 2.75, span: 1.1, relief: 0.34, dry: 0.79, wet: 0.32 },
  stone: { scan: 'rock_face_03',    gain: 3.2, span: 1.6, relief: 0.48, dry: 1.0, wet: 0.45 },
};

function masonryColor(kind, original, spec) {
  const [r, g, b] = original;
  // Balance the warm sandstone scan against the grey granite of the plinth.
  if (kind === 'stone') return [r * 0.62, g * 0.95, b * 1.57];
  if (kind === 'brick') return [r * 0.78, g * 1.29, b * 1.95];
  if (kind === 'tile' && spec.region === 'minnan') return [r * 0.80, g * 1.12, b * 1.42];
  return [r, g, b];
}

function dressMaterial(material, spec, texture) {
  const { name, pbrMetallicRoughness: pbr } = material;
  const kind = surfaceFor(name, spec);
  const wet = spec.weather === 'rain';
  const night = spec.time === 'night';
  const worn = spec.age === 'worn';
  const newFinish = spec.age === 'new';
  if (kind === 'nature' || kind === 'terrain') {
    if (kind === 'terrain') {
      pbr.roughnessFactor = wet ? .63 : .95;
      material.normalTexture = { ...texture('rock_face_03', 'nor_gl'), scale: .65 };
      material.occlusionTexture = { ...texture('rock_face_03', 'arm'), strength: .47 };
    }
    if (name === 'town_nature_water') {
      pbr.roughnessFactor = .54;
      pbr.metallicFactor = .24;
    }
    if (name === 'town_nature_gold') material.emissiveFactor = night ? [1,.43,.08] : [.4,.18,.035];
    if (name === 'town_nature_tree_bloom' && night) material.emissiveFactor = [.18,.042,.025];
    if (name === 'town_nature_falls') material.emissiveFactor = night ? [.09,.23,.3] : [.32,.45,.45];
    return kind;
  }
  if (kind === 'accent') {
    if (name === 'water_well') pbr.roughnessFactor = .12;
    else if (wet) pbr.roughnessFactor *= .75;
    return kind;
  }
  if (kind === 'leaf') {
    pbr.roughnessFactor = wet ? .45 : .81;
    return kind;
  }
  if (kind === 'light') {
    const lamp = name === 'lantern_silk';
    pbr.baseColorFactor = lamp ? [0.8, 0.065, 0.015, 1] : [0.32, 0.105, 0.018, 1];
    material.emissiveFactor = lamp || wet ? [1, 0.38, 0.095] : [0.38, 0.165, 0.055];
    if (lamp && spec.alley) material.emissiveFactor = [.6, .064, .012];
    if (night) {
      material.emissiveFactor = lamp ? [1, .125, .018] : [1, .345, .078];
      const intensity = lamp ? (spec.alley ? 1.63 : 3.9) : 2.35;
      material.extensions = { ...material.extensions, KHR_materials_emissive_strength: { emissiveStrength: intensity } };
    }
    if (!lamp) {
      pbr.baseColorTexture = texture('window', 'paper');
      material.emissiveTexture = texture('window', 'paper');
      return 'paper';
    }
    return kind;
  }
  if (kind === 'metal') {
    pbr.metallicFactor = worn ? 0.56 : 0.83;
    pbr.roughnessFactor = wet ? 0.21 : worn ? 0.58 : 0.34;
    if (name === 'plaque_script') material.emissiveFactor = night ? [1, .64, .17] : [0.36, 0.19, 0.025];
    if (name === 'gilt' && night) material.emissiveFactor = [.77, .31, .053];
    return kind;
  }
  const surface = surfaces[kind];
  const original = pbr.baseColorFactor;
  const gain = surface.gain * (wet ? 0.74 : 1) * (worn ? 0.83 : 1);
  const color = masonryColor(kind, original, spec).map(channel => Math.min(1, channel * gain));
  const scan = kind === 'lime' && worn ? 'damaged_plaster' : surface.scan;
  const glazed = kind === 'tile' && spec.region === 'yellow-crane';
  if (night && glazed) {
    material.emissiveFactor = name === 'yellow_ridge' ? [.95, .37, .06] : [.084, .02, .003];
  }
  if (kind === 'lime') {
    pbr.baseColorFactor = [0.94, 0.94, 0.92, 1];
    if (wet || !newFinish) {
      pbr.baseColorTexture = { ...texture('lime_' + spec.age, spec.weather), texCoord: 1 };
    }
  } else if (glazed) {
    const hue = masonryColor(kind, original, spec);
    const patina = (wet ? 0.80 : 1) * (worn ? 0.73 : 1);
    pbr.baseColorFactor = [
      hue[0] * 0.77 * patina,
      hue[1] * 0.98 * patina,
      (hue[2] * 1.32 + 0.012) * patina,
      1,
    ];
  } else if (newFinish) {
    const clean = masonryColor(kind, original, spec);
    pbr.baseColorFactor = [...clean.map(channel => Math.min(1, channel * (wet ? 0.76 : 1))), 1];
  } else {
    // Desaturate the timber as its lacquer weathers.
    if (worn && kind === 'wood') {
      const gray = color.reduce((sum, v) => sum + v, 0) / 3;
      for (let i = 0; i < 3; i++) color[i] = color[i] * 0.50 + gray * 0.5;
    }
    pbr.baseColorFactor = [...color, 1];
    pbr.baseColorTexture = texture(scan, 'diff');
  }
  pbr.metallicFactor = 0;
  pbr.roughnessFactor = Math.min(1, (wet ? surface.wet : surface.dry) * (glazed && !night ? 0.7 : 1) * (worn ? 1.15 : 1));
  pbr.metallicRoughnessTexture = texture(scan, 'arm');
  material.occlusionTexture = { ...texture(scan, 'arm'), strength: newFinish ? 0.23 : 0.77 };
  material.normalTexture = { ...texture(scan, 'nor_gl'), scale: surface.relief * (newFinish ? 0.35 : worn ? 1.25 : 1) };
  return kind;
}

// Sculta emits tightly packed, Y-up float32 positions and crease-split normals.
// Use physical repeat distances so a wider facade adds detail instead of stretching it.
function bindSurface(primitive, kind, document, binary, addView, spec) {
  const position = document.accessors[primitive.attributes.POSITION];
  const normal = document.accessors[primitive.attributes.NORMAL];
  const count = position.count;
  const span = (surfaces[kind]?.span ?? 1) * (spec.region === 'yellow-crane' ? 2.35 : 1);
  const paperAxis = position.max[0] - position.min[0] > position.max[2] - position.min[2] ? 0 : 2;
  const horizontalWood = kind === 'wood' && position.max[1] - position.min[1] <
    Math.max(position.max[0] - position.min[0], position.max[2] - position.min[2]);
  function readAttribute(attribute) {
    const view = document.bufferViews[attribute.bufferView];
    if (attribute.componentType !== 5126 || attribute.type !== 'VEC3' || (view.byteStride && view.byteStride !== 12)) {
      throw new Error('Unexpected Sculta vertex format');
    }
    const offset = binary.byteOffset + (view.byteOffset || 0) + (attribute.byteOffset || 0);
    return new Float32Array(binary.buffer, offset, count * 3);
  }
  const positions = readAttribute(position);
  const normals = readAttribute(normal);
  const uv = new Float32Array(count * 2);
  const lime = kind === 'lime' && (spec.age !== 'new' || spec.weather === 'rain');
  const stain = lime ? new Float32Array(count * 2) : null;
  const shadeWall = spec.region !== 'yellow-crane' && ['brick', 'stone'].includes(kind);
  const colors = shadeWall ? new Uint8Array(count * 4) : null;
  const wet = spec.weather === 'rain';
  const weathering = spec.age === 'new' ? 0.2 : spec.age === 'worn' ? 1 : 0.62;
  for (let vertex = 0; vertex < count; vertex++) {
    const i = 3 * vertex;
    if (kind === 'paper') {
      // One pool of light per pane, aligned to the long horizontal edge.
      uv[2 * vertex] = (positions[i + paperAxis] - position.min[paperAxis]) / (position.max[paperAxis] - position.min[paperAxis]);
      uv[2 * vertex + 1] = (position.max[1] - positions[i + 1]) / (position.max[1] - position.min[1]);
      continue;
    }
    const nx = Math.abs(normals[i]);
    const ny = Math.abs(normals[i + 1]);
    const nz = Math.abs(normals[i + 2]);
    const horizontalFace = ny > Math.max(nx, nz);
    const x = horizontalFace || nz >= nx ? positions[i] : positions[i + 2];
    const y = horizontalFace ? positions[i + 2] : -positions[i + 1];
    uv[2 * vertex] = (horizontalWood ? y : x) / span + 0.31;
    uv[2 * vertex + 1] = (horizontalWood ? x : y) / span + 0.17;
    if (stain) {
      // Absolute height anchors capillary rise to the skirting. The worn scan
      // repeats four times across this 9.75 m field, aligned with the normals.
      stain[2 * vertex] = x / 9.75 + 0.5;
      stain[2 * vertex + 1] = 1 + y / 6.5;
      uv[2 * vertex] = x / span + 119 / 384;
      uv[2 * vertex + 1] = y / span + 260 / 384;
    }
    if (colors) {
      const height = positions[i + 1];
      const ground = Math.max(0, 1 - height / 1.35);
      const eave = Math.max(0, 1 - Math.abs(3.52 - height) / 0.6);
      const damp = ground * (wet ? 0.48 : 0.24) * (0.55 + weathering);
      const shade = 1 - eave * (wet ? 0.22 : 0.13);
      colors[4 * vertex] = 255 * shade * (1 - damp);
      colors[4 * vertex + 1] = 255 * shade * (1 - damp * 0.83);
      colors[4 * vertex + 2] = 255 * shade * (1 - damp * 0.97);
      colors[4 * vertex + 3] = 255;
    }
  }
  function attribute(data, format) {
    const bufferView = addView(Buffer.from(data.buffer), 34962);
    return document.accessors.push({ bufferView, count, ...format }) - 1;
  }
  const uvFormat = { componentType: 5126, type: 'VEC2' };
  primitive.attributes.TEXCOORD_0 = attribute(uv, uvFormat);
  if (stain) primitive.attributes.TEXCOORD_1 = attribute(stain, uvFormat);
  if (colors) primitive.attributes.COLOR_0 = attribute(colors, { componentType: 5121, normalized: true, type: 'VEC4' });
}

export function finishBuilding(bytes, spec) {
  const { document, trailingChunks } = readGlb(bytes);
  const binary = trailingChunks.subarray(8);
  const parts = [binary];
  let offset = binary.length;
  function addView(data, target) {
    const index = document.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, target }) - 1;
    parts.push(data);
    offset += data.length;
    const padding = (4 - offset % 4) % 4;
    if (padding) parts.push(Buffer.alloc(padding));
    offset += padding;
    return index;
  }
  const imageIds = new Map();
  function texture(scan, property) {
    const key = scan + '_' + property;
    if (!imageIds.has(key)) imageIds.set(key, imageIds.size);
    return { index: imageIds.get(key) };
  }
  const kinds = document.materials.map(material => dressMaterial(material, spec, texture));
  for (const mesh of document.meshes) {
    for (const primitive of mesh.primitives) {
      const kind = kinds[primitive.material];
      if (surfaces[kind] || kind === 'paper') bindSurface(primitive, kind, document, binary, addView, spec);
    }
  }
  document.images = Array.from(imageIds.keys(), name => ({
    name, mimeType: 'image/jpeg', bufferView: addView(sourceMap(name)),
  }));
  document.textures = document.images.map(({ name }, source) => ({ name, source }));
  document.asset.generator = (document.asset.generator || 'Sculta') + ' + Minju PBR';
  document.asset.extras = { ...document.asset.extras, weather: spec.weather, age: spec.age };
  if (spec.time === 'night') {
    document.asset.extras.time = 'night';
    if (document.materials.some(m => m.extensions?.KHR_materials_emissive_strength)) {
      document.extensionsUsed = [...new Set([...(document.extensionsUsed || []), 'KHR_materials_emissive_strength'])];
    }
  }
  document.buffers[0].byteLength = offset;
  const header = Buffer.alloc(8);
  header.writeUInt32LE(offset);
  header.writeUInt32LE(0x004e4942, 4);
  return packGlb(document, Buffer.concat([header, ...parts]));
}
