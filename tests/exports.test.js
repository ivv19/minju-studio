import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { createWhiteModel } from '../src/exports.js';

const clay = { baseColorFactor: [0.82, 0.82, 0.82, 1], metallicFactor: 0, roughnessFactor: 0.9 };

function chunk(type, bytes, pad = 0) {
  const padded = Math.ceil(bytes.length / 4) * 4;
  const result = Buffer.alloc(8 + padded, pad);
  result.writeUInt32LE(padded);
  result.write(type, 4, 4, 'ascii');
  Buffer.from(bytes).copy(result, 8);
  return result;
}

function fixture(document, ...trailing) {
  const json = chunk('JSON', new TextEncoder().encode(JSON.stringify(document)), 0x20);
  const header = Buffer.alloc(12);
  header.write('glTF');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(header.length + json.length + trailing.reduce((total, bytes) => total + bytes.length, 0), 8);
  return Buffer.concat([header, json, ...trailing]);
}

function parseGlb(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const jsonEnd = 20 + view.getUint32(12, true);
  assert.equal(view.getUint32(8, true), bytes.length);
  assert.equal(jsonEnd % 4, 0);
  return {
    document: JSON.parse(new TextDecoder().decode(bytes.subarray(20, jsonEnd))),
    trailing: bytes.subarray(jsonEnd),
  };
}

test('recolors named GLB material slots and leaves transform and binary data intact', () => {
  const input = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0, 1] }],
    nodes: [{ name: 'Walls', mesh: 0, translation: [1, 2, 3] }, { name: 'Roof', mesh: 1, rotation: [0, 0, 0, 1] }],
    meshes: [
      { name: 'Wall pieces', primitives: [{ material: 0, indices: 0, attributes: { POSITION: 1, COLOR_0: 2, TEXCOORD_0: 3 } }] },
      { name: 'Roof pieces', primitives: [{ indices: 4, attributes: { POSITION: 5, NORMAL: 6, COLOR_0: 7 } }] },
    ],
    materials: [{
      name: 'Red brick',
      extras: { part: 'walls' },
      doubleSided: true,
      pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 0.5], baseColorTexture: { index: 0 } },
      extensions: { KHR_materials_transmission: { transmissionFactor: 1 } },
      alphaMode: 'BLEND',
    }],
    extensionsUsed: ['KHR_materials_transmission', 'KHR_mesh_quantization'],
    extensionsRequired: ['KHR_materials_transmission', 'KHR_mesh_quantization'],
  };
  const binary = chunk('BIN\0', [0x14, 0x10, 0xa3, 0x8b, 0x94]);
  const other = chunk('EXT\0', [0xd1, 0x60]);
  const original = fixture(input, binary, other);
  const stored = Buffer.concat([Buffer.from([1, 2, 3]), original, Buffer.from([4, 5])]);
  const offsetView = new DataView(stored.buffer, stored.byteOffset + 3, original.length);
  const { document, trailing } = parseGlb(createWhiteModel(offsetView));

  assert.deepEqual(document.scenes, input.scenes);
  assert.deepEqual(document.nodes, input.nodes);
  assert.equal(document.meshes[0].name, 'Wall pieces');
  assert.deepEqual(document.meshes[0].primitives[0], { material: 0, indices: 0, attributes: { POSITION: 1, TEXCOORD_0: 3 } });
  assert.deepEqual(document.meshes[1].primitives[0], { material: 1, indices: 4, attributes: { POSITION: 5, NORMAL: 6 } });
  assert.deepEqual(document.materials, [
    { name: 'Red brick', extras: { part: 'walls' }, doubleSided: true, pbrMetallicRoughness: clay },
    { name: 'White clay', pbrMetallicRoughness: clay },
  ]);
  assert.deepEqual(document.extensionsUsed, ['KHR_mesh_quantization']);
  assert.deepEqual(document.extensionsRequired, ['KHR_mesh_quantization']);
  assert.deepEqual(Buffer.from(trailing), Buffer.concat([binary, other]));
  assert.deepEqual(parseGlb(original).document, input);
});

test('accepts a multi-part GLB exported by the Sculta engine', async () => {
  const engine = await loadSculta();
  const session = engine.createSession();
  try {
    session.eval(`
      wall = box(2, 0.2, 2) | mat("brick", color=(0.6,0.3,0.1)) | group("walls")
      roof = box(2.3, 2.2, 0.3) | move(0,0,2) | mat("tile", color=(0.4,0.5,0.2)) | group("roofs")
    `, { strict: true });
    const before = parseGlb(session.exportSceneBytes());
    const output = createWhiteModel(session.exportSceneBytes().slice().buffer);
    const after = parseGlb(output);
    assert.ok(output instanceof Uint8Array);
    assert.equal(after.document.meshes.length, 2);
    assert.deepEqual(after.document.nodes, before.document.nodes);
    assert.deepEqual(after.document.meshes, before.document.meshes);
    assert.deepEqual(after.document.accessors, before.document.accessors);
    assert.deepEqual(after.trailing, before.trailing);
    assert.deepEqual(after.document.materials.map(material => material.name), before.document.materials.map(material => material.name));
    assert.ok(after.document.materials.every(material => material.pbrMetallicRoughness.roughnessFactor === clay.roughnessFactor));
  } finally {
    session.free();
  }
});

test('rejects invalid GLB input and truncated chunks', () => {
  assert.throws(() => createWhiteModel('data'), TypeError);
  assert.throws(() => createWhiteModel(Buffer.alloc(16)), RangeError);
  assert.throws(() => createWhiteModel(Buffer.alloc(24)), TypeError);

  const malformed = fixture({ asset: { version: '2.0' } }, Buffer.alloc(8));
  malformed.writeUInt32LE(4, malformed.length - 8);
  assert.throws(() => createWhiteModel(malformed), RangeError);
});
