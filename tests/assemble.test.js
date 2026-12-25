import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSculta } from 'sculta-3d';
import { assemble } from '../src/assemble.js';
import { readGlb, createWhiteModel } from '../src/exports.js';
import { finishBuilding } from '../src/surfaces.js';
import { DEFAULT_SPEC } from '../src/intent.js';

const stool = 'seat = box(2,1,1, at=(1,0,0.5)) | mat("wood", color=(0.5,0.3,0.2)) | group("tea/table")';
const arch = 'wall = box(1,3,5) | mat("wall_finish", color=(0.8,0.7,0.6)) | group("gate")';
const parts = [
  { script: stool, name: 'left', x: 3, y: 8, z: 2, angle: 90, scale: [2, 3, 4] },
  { script: arch, name: '', y: -5 },
  { script: stool, name: 'right', x: -9, scale: 2 },
];

test('assembly shares meshes without sharing nodes, keeps native unnamed roots and rebases materials and buffers', async () => {
  const engine = await loadSculta();
  let builds = 0;
  const tracked = { createSession() { builds++; return engine.createSession(); } };
  const raw = assemble(tracked, parts);
  assert.ok(Buffer.isBuffer(raw));
  assert.equal(builds, 2);
  assert.deepEqual(assemble(tracked, parts), raw);
  assert.equal(builds, 2);
  const { document: g, trailingChunks } = readGlb(raw);
  const roots = g.scenes[g.scene].nodes.map(index => g.nodes[index]);
  assert.deepEqual(roots.map(n => n.name), ['left', 'gate', 'right']);
  assert.deepEqual(roots[0].translation, [3, 2, -8]);
  assert.deepEqual(roots[0].scale, [2, 4, 3]);
  assert.equal(g.nodes.filter(n => n.name === 'seat').length, 2);
  assert.equal(new Set(g.nodes.filter(n => n.name === 'seat').map(n => n.mesh)).size, 1);
  const refs = g.nodes.flatMap(n => n.children ?? []).concat(g.scenes[0].nodes);
  assert.equal(new Set(refs).size, g.nodes.length);
  assert.equal(refs.length, g.nodes.length);
  assert.equal(trailingChunks.length, g.buffers[0].byteLength + 8);
  for (const view of g.bufferViews) {
    assert.equal(view.byteOffset % 4, 0);
    assert.ok(view.byteOffset + view.byteLength <= g.buffers[0].byteLength);
  }
  const wall = g.meshes[g.nodes.find(n => n.name === 'wall').mesh].primitives[0];
  assert.equal(g.materials[wall.material].name, 'wall_finish');
  assert.deepEqual(g.accessors[wall.attributes.POSITION].max, [.5, 2.5, 1.5]);
  const finished = finishBuilding(raw, DEFAULT_SPEC);
  assert.ok(readGlb(finished).document.images.length > 0);
  assert.deepEqual(readGlb(createWhiteModel(finished)).document.nodes, g.nodes);
});

test('OBJ flattens transforms in Y-up, prefixes subobjects and rebases all face indices', async () => {
  const raw = assemble(await loadSculta(), parts, 'obj');
  let start = 0, count = 0, active;
  const bounds = {};
  for (const line of raw.toString().trim().split('\n')) {
    const [type, ...values] = line.split(' ');
    if (type === 'o') {
      active = bounds[values[0]] = [[], [], []];
      start = count;
    } else if (type === 'v') {
      values.forEach((v, i) => active[i].push(Number(v)));
      count++;
    } else if (type === 'f') {
      for (const i of values.map(Number)) assert.ok(i > start && i <= count);
    }
  }
  const extents = object => object.map(axis => [Math.min(...axis), Math.max(...axis)]);
  assert.deepEqual(extents(bounds.left_seat), [[1.5, 4.5], [2, 6], [-12, -8]]);
  assert.deepEqual(extents(bounds.wall), [[-.5, .5], [-2.5, 2.5], [3.5, 6.5]]);
  assert.deepEqual(extents(bounds.right_seat), [[-9, -5], [0, 2], [-1, 1]]);
});

test('unpainted primitives can receive finishes, invalid transforms are rejected', async () => {
  const engine = await loadSculta();
  const part = { script: 'block = box(1,2,3)' };
  const scene = readGlb(finishBuilding(assemble(engine, [part]), DEFAULT_SPEC)).document;
  assert.equal(scene.materials[0].name, 'plain_stone');
  assert.throws(() => assemble(engine, [{ ...part, angle: NaN }]), /Invalid scene transform/);
  assert.throws(() => assemble(engine, [{ ...part, scale: [1, 0, 1] }]), /Invalid scene transform/);
});
