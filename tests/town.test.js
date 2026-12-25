import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { readGlb, createWhiteModel } from '../src/exports.js';
import { RECIPES } from '../src/layout.js';
import { recipeSpec } from '../src/recipes.js';
import { townPlan } from '../src/town-layout.js';
import { townParts } from '../src/town.js';
import { buildScene } from '../src/scene.js';

test('all six towns have distinct rivers, connected crossings and exportable terrain', () => {
  const shapes = new Set();
  for (const id of Object.keys(RECIPES)) {
    const spec = {...recipeSpec(id), town:'river'};
    const { north,south,key } = townPlan(spec);
    assert.equal(key,id);
    shapes.add(north(25)-south(25));
    const parts = townParts(spec);
    const find = tag => parts.filter(p=>p.name.startsWith('town_'+tag+'_'));
    assert.ok(find('house').length>=10);
    assert.ok(find('tree').length>50);
    assert.ok(find('bridge').length);
    assert.ok(find('pier').length);
    assert.ok(find('skiff').length);
    const river = find('terrain_river')[0].script.geometry;
    river.computeBoundingBox();
    assert.equal(river.boundingBox.max.x-river.boundingBox.min.x,228);
    for (const b of find('bridge')) {
      assert.ok(b.y + b.scale[1]*10 >= north(b.x));
      assert.ok(b.y - b.scale[1]*10 <= south(b.x));
    }
    assert.ok(!find('sky_pavilion').length);
  }
  assert.equal(shapes.size,6);
});

test('legend terrain, river, props and shared geometry survive export, white and reassembly',async()=>{
  const engine = await loadSculta();
  const spec = {...recipeSpec('garden'),town:'legend'};
  const bytes = buildScene(engine,spec);
  const doc = readGlb(bytes).document;
  const roots = doc.scenes[0].nodes.map(i=>doc.nodes[i].name);
  assert.ok(roots.includes('town_sky_pavilion_1'));
  assert.ok(roots.includes('town_terrain_isle_1_fall_0_1'));
  assert.ok(roots.includes('prop_1_wall'));
  assert.ok(roots.includes('town_terrain_river_1'));
  assert.ok(doc.nodes.filter(n=>n.mesh!==undefined).length > doc.meshes.length);
  assert.ok(doc.meshes.some(m=>m.name==='river' && m.primitives[0].attributes.COLOR_0!==undefined));
  const clay = readGlb(createWhiteModel(bytes)).document;
  assert.deepEqual(clay.nodes,doc.nodes);
  assert.ok(!clay.images && clay.meshes.every(m=>m.primitives.every(p=>p.attributes.COLOR_0===undefined)));
  townParts({...recipeSpec('loess'),town:'river'});
  townParts({...recipeSpec('market'),town:'river'});
  assert.ok(bytes.equals(buildScene(engine,spec)));
});
