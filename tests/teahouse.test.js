import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { readGlb } from '../src/exports.js';
import { buildTeahouseScript } from '../src/teahouse.js';

test('tea shop, hanging sign and gallery stay separate for all facade sizes', async () => {
  const engine = await loadSculta();
  for (const [width, depth, bays] of [[4, 4, 3], [6, 5.8, 3], [8.8, 6, 5], [12, 10, 5]]) {
    const session = engine.createSession();
    try {
      session.eval(buildTeahouseScript({ width, depth }), { strict: true });
      const { document } = readGlb(session.exportSceneBytes());
      const roots = document.scenes[document.scene].nodes.map(i => document.nodes[i].name);
      assert.deepEqual(roots, ['teahouse']);
      const nodes = document.nodes;
      assert.equal(nodes.filter(n => /^tea_upper_\d+_paper$/.test(n.name)).length, bays);
      assert.equal(nodes.filter(n => n.name.startsWith('tea_tea_brush_')).length, 5);
      for (const name of ['tea_counter', 'tea_gallery_handrail', 'tea_front_pantiles', 'tea_rear_pantiles']) {
        assert.ok(nodes.some(node => node.name === name && node.mesh !== undefined));
      }
      const top = nodes.find(node => node.name === 'tea_tile_ridge');
      const accessor = document.meshes[top.mesh].primitives[0].attributes.POSITION;
      const peak = document.accessors[accessor].max[1] + (top.translation?.[1] || 0);
      assert.ok(peak >= 7.5 && peak < 8.1);
    } finally {
      session.free();
    }
  }
});
