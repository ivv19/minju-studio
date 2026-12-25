import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { buildPieceScript } from '../src/furnishings.js';
import { readGlb } from '../src/exports.js';

const footprints = {
  stall: [2.4, 1.35], tea: [1.9, 1.5], wall: [3.6, .35], well: [1.4, 1.25],
  drying: [2.4, .8], cart: [2, 1], grain: [1.5, .7], lantern: [.65, .65],
};

test('independent furnishings export upright and inside their placement footprints', async () => {
  const engine = await loadSculta();
  for (const [kind, [width, depth]] of Object.entries(footprints)) {
    const session = engine.createSession();
    try {
      session.eval(buildPieceScript(kind), { strict: true });
      const { document } = readGlb(session.exportSceneBytes('glb'));
      const roots = document.scenes[document.scene].nodes;
      assert.equal(roots.length, 1);
      const root = document.nodes[roots[0]];
      assert.equal(root.name, 'piece_' + kind);
      const parts = root.children.map(i => document.nodes[i]);
      assert.ok(parts.length >= 10);
      assert.equal(new Set(parts.map(part => part.name)).size, parts.length);
      let ground = Infinity;
      for (const part of parts) {
        const primitive = document.meshes[part.mesh].primitives[0];
        const { max, min } = document.accessors[primitive.attributes.POSITION];
        ground = Math.min(ground, min[1]);
        assert.ok(Math.max(-min[0], max[0]) <= width / 2 + .002, part.name);
        assert.ok(Math.max(-min[2], max[2]) <= depth / 2 + .002, part.name);
        assert.ok(document.materials[primitive.material].name);
      }
      assert.ok(Math.abs(ground) < 1e-4, kind);
    } finally {
      session.free();
    }
  }
});

test('piece selection only accepts catalog names', () => {
  for (const value of [null, 'constructor', 'toString', 'unknown', ['cart']]) {
    assert.throws(() => buildPieceScript(value), RangeError);
  }
});
