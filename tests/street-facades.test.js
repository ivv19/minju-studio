import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { readGlb } from '../src/exports.js';
import { furnishings, lots } from '../src/layout.js';
import { recipeSpec } from '../src/recipes.js';
import { buildScene } from '../src/scene.js';

test('coastal market opens at a well and puts the tea shop further down the lane', () => {
  for (const count of [2,3,5]) {
    const coast = recipeSpec('coast');
    coast.alley.count = count;
    const rows = lots(coast);
    assert.equal(rows[0].type, 'pavilion');
    assert.equal(rows[count + 1].type, 'teahouse');
    assert.equal(rows[count].type, 'house');
    const items = furnishings(coast);
    assert.ok(items.find(p => p.kind === 'well').y < items.find(p => p.kind === 'tea').y);
    assert.ok(items.every(p => Math.abs(p.x) >= coast.alley.width / 2));
  }
});

test('residential lots alternate entrances and respect custom facade options', () => {
  for (const preset of ['market', 'village', 'coast']) {
    const spec = recipeSpec(preset);
    const houses = lots(spec).filter(row => row.facade);
    assert.equal(new Set(houses.map(row => row.facade.door)).size, 3);
    assert.equal(new Set(houses.map(row => row.facade.windows)).size, 3);
    for (const row of lots({ ...spec, windows: 0, door: 'left' })) {
      if (row.facade) assert.deepEqual(row.facade, { windows: 0, door: 'left' });
    }
  }
});

test('the street exports aligned doorways, steps, lights, crossings and shared roofs', async () => {
  const spec = recipeSpec('village');
  const engine = await loadSculta();
  const { document: doc } = readGlb(buildScene(engine, spec));
  const nodes = doc.nodes;
  function members(n) {
    return [n, ...(n.children || []).flatMap(i => members(nodes[i]))];
  }
  function mid(node, axis) {
    const primitive = doc.meshes[node.mesh].primitives[0];
    const pos = doc.accessors[primitive.attributes.POSITION];
    return (pos.min[axis] + pos.max[axis]) * .5 + (node.translation?.[axis] ?? 0);
  }
  const near = (a, b) => assert.ok(Math.abs(a - b) < .0002, `${a} != ${b}`);
  const roofs = new Set();
  for (const [index, row] of lots(spec).entries()) {
    if (!row.facade) continue;
    const { side, i, y, doorY, scale } = row;
    const house = nodes.find(n => n.name === 'house_' + (side < 0 ? 'left_' : 'right_') + (i + 1));
    const parts = members(house);
    const local = name => parts.find(n => n.name === name);
    roofs.add(local('straight_ridge').mesh);
    assert.equal(parts.filter(n => n.name?.startsWith('window_recess_')).length, row.facade.windows);
    for (const name of ['lower_entry_step','stone_threshold','door_lintel']) {
      near(y - side * mid(local(name), 0) * scale[0], doorY);
    }
    const light = (side < 0 ? 'west_' : 'east_') + (i + 1) + '_lamp_arm';
    const sign = doorY === y ? side : Math.sign(y - doorY);
    near(-mid(nodes.find(n => n.name === light), 2), doorY + sign * (.65 + .34) * scale[0]);
    near(-mid(nodes.find(n => n.name === 'drain_cover_' + index), 2), doorY);
  }
  assert.equal(roofs.size, 1);
});
