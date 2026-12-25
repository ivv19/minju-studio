import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { readGlb } from '../src/exports.js';
import { buildYaodongScript } from '../src/yaodong.js';

test('cliff dwellings have separate arched chambers with recessed, lit fronts', async () => {
  const engine = await loadSculta();
  for (const [width, depth, count] of [[12, 6, 3], [16, 8, 3], [20, 6, 5], [24, 12, 5]]) {
    const session = engine.createSession();
    try {
      session.eval(buildYaodongScript({ width, depth }), { strict: true });
      const { document } = readGlb(session.exportSceneBytes());
      const nodes = document.nodes;
      const vaults = nodes.find(node => node.name === 'vaults');
      assert.equal(vaults.children.length, count);
      assert.ok(nodes.some(node => node.name === 'yd_west_flue'));
      assert.ok(nodes.some(node => node.name === 'yd_crest'));
      assert.ok(nodes.some(node => node.name === 'yd_drying_rail'));
      const mouths = nodes.filter(node => /^yd_.*_paper$/.test(node.name));
      assert.equal(mouths.length, count);
      for (const node of mouths) {
        const mesh = document.meshes[node.mesh];
        const primitive = mesh.primitives[0];
        const bounds = document.accessors[primitive.attributes.POSITION];
        assert.equal(document.materials[primitive.material].name, 'shadowed_recess');
        assert.ok(bounds.max[2] + (node.translation?.[2] || 0) < depth / 2 - .45);
      }
    } finally {
      session.free();
    }
  }
});
