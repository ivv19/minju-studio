import { createHash } from 'node:crypto';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { packGlb, readGlb } from './exports.js';

const limit = 48 * 1024 * 1024;
const cache = new Map();
let used = 0;

function geometry(engine, key, script) {
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return readGlb(cached);
  }
  const session = engine.createSession();
  try {
    session.eval(script, { strict: true });
    const bytes = Buffer.from(session.exportSceneBytes('glb'));
    const result = readGlb(bytes);
    if (bytes.length <= limit) {
      while (used + bytes.length > limit) {
        const oldest = cache.keys().next().value;
        used -= cache.get(oldest).length;
        cache.delete(oldest);
      }
      cache.set(key, bytes);
      used += bytes.length;
    }
    return result;
  } finally {
    session.free();
  }
}

function transform({ x = 0, y = 0, z = 0, angle = 0, scale = 1 }) {
  const [sx, sy, sz] = Array.isArray(scale) ? scale : [scale, scale, scale];
  if (![x, y, z, angle, sx, sy, sz].every(Number.isFinite) || !(sx && sy && sz)) {
    throw new RangeError('Invalid scene transform');
  }
  // Sculta uses Z-up. Its glTF output maps (x, y, z) to (x, z, -y).
  const half = angle * Math.PI / 360;
  return { translation: [x, z, -y], rotation: [0, Math.sin(half), 0, Math.cos(half)], scale: [sx, sz, sy] };
}

function matrix(node) {
  if (node.matrix) return new Matrix4().fromArray(node.matrix);
  return new Matrix4().compose(
    new Vector3(...(node.translation ?? [0, 0, 0])),
    new Quaternion(...(node.rotation ?? [0, 0, 0, 1])),
    new Vector3(...(node.scale ?? [1, 1, 1])),
  );
}

// Each source is a static, untextured Sculta GLB. Surface maps are added once
// after composition. Reuse meshes across copies, but clone every node tree.
function mergeSource(scene, chunks, source, materialIds) {
  const { document: doc, trailingChunks } = source;
  const viewBase = scene.bufferViews.length;
  const accessorBase = scene.accessors.length;
  const meshBase = scene.meshes.length;
  const byteBase = scene.buffers[0].byteLength;
  const binary = trailingChunks.subarray(8);
  if (doc.buffers.length !== 1 || binary.length % 4 || binary.length < doc.buffers[0].byteLength ||
      doc.textures || doc.skins || doc.animations) throw new Error('Unsupported Sculta source');
  scene.asset ??= doc.asset;
  chunks.push(binary);
  scene.buffers[0].byteLength += binary.length;
  for (const key of ['extensionsUsed', 'extensionsRequired']) {
    if (doc[key]) scene[key] = [...new Set([...(scene[key] || []), ...doc[key]])];
  }
  for (const view of doc.bufferViews) {
    view.byteOffset = byteBase + (view.byteOffset || 0);
    scene.bufferViews.push(view);
  }
  for (const accessor of doc.accessors) {
    if (accessor.sparse || accessor.bufferView === undefined) throw new Error('Unsupported Sculta accessor');
    accessor.bufferView += viewBase;
    scene.accessors.push(accessor);
  }
  function materialIndex(mat) {
    const key = JSON.stringify(mat);
    if (!materialIds.has(key)) materialIds.set(key, scene.materials.push(mat) - 1);
    return materialIds.get(key);
  }
  const materials = (doc.materials ?? []).map(materialIndex);
  for (const mesh of doc.meshes) {
    for (const primitive of mesh.primitives) {
      primitive.material = materials[primitive.material] ?? materialIndex({
        name: 'plain_stone', pbrMetallicRoughness: { baseColorFactor: [.55, .55, .55, 1], metallicFactor: 0 },
      });
      if (primitive.indices !== undefined) primitive.indices += accessorBase;
      for (const field of Object.keys(primitive.attributes)) primitive.attributes[field] += accessorBase;
    }
    scene.meshes.push(mesh);
  }
  return { nodes: doc.nodes, roots: doc.scenes[doc.scene ?? 0].nodes, meshBase };
}

function cloneNodes(scene, source) {
  const base = scene.nodes.length;
  for (const node of source.nodes) {
    const copy = { ...node };
    if (copy.children) copy.children = copy.children.map(i => i + base);
    if (copy.mesh !== undefined) copy.mesh += source.meshBase;
    scene.nodes.push(copy);
  }
  return source.roots.map(i => i + base);
}

// Indexed landscape meshes already use glTF's Y-up frame. Keep their
// vertex colours and source indices intact for white models and OBJ.
function addLandscape(scene, chunks, { geometry, material, name }) {
  const attributes = {};
  function buffer(array, target, type, count, bounds) {
    const bytes = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const bufferView = scene.bufferViews.push({
      buffer: 0, byteOffset: scene.buffers[0].byteLength, byteLength: bytes.length, target,
    }) - 1;
    chunks.push(bytes);
    scene.buffers[0].byteLength += bytes.length;
    return scene.accessors.push({ bufferView, count, type, componentType: type === 'SCALAR' ? 5125 : 5126, ...bounds }) - 1;
  }
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  for (const key of ['position', 'normal', 'color']) {
    const attr = geometry.getAttribute(key);
    if (!attr) continue;
    if (attr.itemSize !== 3 || !(attr.array instanceof Float32Array)) throw new TypeError('Expected RGB/XYZ float data');
    const bounds = key === 'position' ? { min: min.toArray(), max: max.toArray() } : {};
    attributes[key === 'color' ? 'COLOR_0' : key.toUpperCase()] = buffer(attr.array, 34962, 'VEC3', attr.count, bounds);
  }
  const indices = buffer(new Uint32Array(geometry.index.array), 34963, 'SCALAR', geometry.index.count);
  const mat = scene.materials.push({
    name: material, doubleSided: true,
    pbrMetallicRoughness: { baseColorFactor: [1,1,1,1], roughnessFactor: .92, metallicFactor: 0 },
  }) - 1;
  const mesh = scene.meshes.push({ name, primitives: [{ attributes, mode: 4, indices, material: mat }] }) - 1;
  return { nodes: [{ name, mesh: 0 }], roots: [0], meshBase: mesh };
}

function place(scene, children, part) {
  const placement = transform(part);
  if (part.name) {
    const index = scene.nodes.push({ name: part.name, children, ...placement }) - 1;
    scene.scenes[0].nodes.push(index);
  } else {
    for (const index of children) {
      const root = scene.nodes[index];
      root.matrix = matrix(placement).multiply(matrix(root)).toArray();
      delete root.translation;
      delete root.rotation;
      delete root.scale;
      scene.scenes[0].nodes.push(index);
    }
  }
  return children;
}

function exportObj(scene, bytes, objects) {
  const chunks = [];
  let count = 0;
  const point = new Vector3();
  function array(index, components) {
    const accessor = scene.accessors[index];
    const view = scene.bufferViews[accessor.bufferView];
    const Type = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[accessor.componentType];
    if (!Type || (view.byteStride && view.byteStride !== components * Type.BYTES_PER_ELEMENT)) {
      throw new Error('Unexpected Sculta attribute format');
    }
    return new Type(bytes.buffer, bytes.byteOffset + view.byteOffset + (accessor.byteOffset ?? 0), accessor.count * components);
  }
  function visit(index, parent, prefix) {
    const node = scene.nodes[index];
    const world = parent.clone().multiply(matrix(node));
    for (const child of node.children ?? []) visit(child, world, prefix);
    if (node.mesh === undefined) return;
    const lines = ['o ' + prefix + node.name];
    const flip = world.determinant() < 0;
    for (const primitive of scene.meshes[node.mesh].primitives) {
      if (primitive.mode !== 4) throw new Error('Expected Sculta triangles');
      const positions = array(primitive.attributes.POSITION, 3);
      const indices = array(primitive.indices, 1);
      // glTF splits vertices at hard edges. Weld matching positions within
      // each component because this OBJ contains geometry without normals.
      const ids = new Map();
      const remap = [];
      for (let i = 0; i < positions.length; i += 3) {
        point.fromArray(positions, i).applyMatrix4(world);
        const key = point.x.toFixed(6) + ' ' + point.y.toFixed(6) + ' ' + point.z.toFixed(6);
        if (!ids.has(key)) {
          ids.set(key, ++count);
          lines.push('v ' + key);
        }
        remap.push(ids.get(key));
      }
      for (let i = 0; i < indices.length; i += 3) {
        const a = remap[indices[i]], b = remap[indices[i + 1]], c = remap[indices[i + 2]];
        lines.push('f ' + a + ' ' + (flip ? c : b) + ' ' + (flip ? b : c));
      }
    }
    chunks.push(Buffer.from(lines.join('\n') + '\n'));
  }
  for (const { children, part } of objects) {
    const placement = part.name ? matrix(transform(part)) : new Matrix4();
    for (const index of children) visit(index, placement, part.name ? part.name + '_' : '');
  }
  return Buffer.concat(chunks);
}

export function assemble(engine, parts, format = 'glb') {
  if (!parts.length || !['glb', 'obj'].includes(format)) throw new RangeError('Invalid scene request');
  const scene = {
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [],
    accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
  };
  const sources = new Map(), materialIds = new Map(), chunks = [], objects = [];
  function instantiate(script) {
    if (script.geometry) {
      if (!sources.has(script)) sources.set(script, addLandscape(scene, chunks, script));
      return cloneNodes(scene, sources.get(script));
    }
    const key = createHash('sha256').update(script).digest('hex');
    if (!sources.has(key)) {
      const source = geometry(engine, key, script);
      sources.set(key, mergeSource(scene, chunks, source, materialIds));
    }
    return cloneNodes(scene, sources.get(key));
  }
  for (const part of parts) {
    // Shared roof and distinct fronts belong to the same editable building.
    const children = Array.isArray(part.script) ? part.script.flatMap(instantiate) : instantiate(part.script);
    place(scene, children, part);
    if (format === 'obj') objects.push({ children, part });
  }
  if (format === 'obj') return exportObj(scene, Buffer.concat(chunks), objects);
  const header = Buffer.alloc(8);
  header.writeUInt32LE(scene.buffers[0].byteLength);
  header.writeUInt32LE(0x004e4942, 4);
  return Buffer.from(packGlb(scene, Buffer.concat([header, ...chunks])));
}
