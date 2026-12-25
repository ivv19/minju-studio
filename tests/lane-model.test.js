import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { Quaternion, Vector3 } from 'three';
import { createWhiteModel, readGlb } from '../src/exports.js';
import { DEFAULT_SPEC } from '../src/intent.js';
import { buildStreetScript } from '../src/lane.js';
import { buildLaneModel } from '../src/lane-model.js';
import { finishBuilding } from '../src/surfaces.js';

test('lane dwellings face the street, retain individual groups and share textured geometry', async () => {
  const engine = await loadSculta();
  const spec = { ...DEFAULT_SPEC, weather: 'rain', time: 'night', alley: { width: 1.5, count: 5 } };
  const raw = buildLaneModel(engine, spec, buildStreetScript(spec), 'glb');
  const bytes = finishBuilding(raw, spec);
  const { document: scene } = readGlb(bytes);
  const roots = scene.scenes[scene.scene].nodes.map(i => scene.nodes[i]);
  const houses = roots.filter(node => node.name.startsWith('house_'));
  assert.equal(houses.length, 10);
  assert.ok(roots.some(node => node.name === 'lane_props'));
  assert.ok(roots.some(node => node.name === 'lane_road'));
  const parents = scene.nodes.flatMap(node => node.children ?? []);
  assert.equal(new Set(parents).size, scene.nodes.length - roots.length);
  assert.equal(parents.length, new Set(parents).size);
  const walls = scene.nodes.filter(node => node.name === 'front_wall');
  assert.equal(walls.length, 10);
  assert.equal(new Set(walls.map(node => node.mesh)).size, 1);
  const wall = scene.meshes[walls[0].mesh].primitives[0];
  assert.equal(scene.materials[wall.material].name, 'wall_finish');
  assert.ok(scene.materials[wall.material].normalTexture);
  const z = scene.accessors[wall.attributes.POSITION].max[2];
  for (const house of houses) {
    const side = house.name.includes('left') ? -1 : 1;
    const front = new Vector3(0, 0, z).applyQuaternion(new Quaternion().fromArray(house.rotation))
      .add(new Vector3().fromArray(house.translation));
    assert.ok(Math.abs(front.x - side * (spec.alley.width / 2 + 0.95)) < 1e-5);
    assert.ok(Math.abs(front.z - (3 - Number(house.name.at(-1))) * (spec.width + 1.1)) < 1e-5);
    assert.ok(house.children.some(i => scene.nodes[i].name === 'walls'));
  }
  const white = readGlb(createWhiteModel(bytes)).document;
  assert.deepEqual(white.nodes, scene.nodes);
  assert.equal(white.images, undefined);
});

test('expanded OBJ places each facade in Y-up coordinates and indexes only its own vertices', async () => {
  const engine = await loadSculta();
  const spec = { ...DEFAULT_SPEC, region: 'minnan', width: 6.5, alley: { width: 6, count: 2 } };
  const bytes = buildLaneModel(engine, spec, buildStreetScript(spec), 'obj');
  let vertices = 0;
  let start = 0;
  let object;
  const walls = new Map();
  let roadTop = -Infinity;
  for (const line of bytes.toString().split('\n')) {
    if (line.startsWith('o ')) {
      object = line.slice(2);
      start = vertices;
      if (object.endsWith('_front_wall')) walls.set(object, []);
    } else if (line.startsWith('v ')) {
      vertices++;
      if (walls.has(object)) walls.get(object).push(line.split(' ').slice(1).map(Number));
      if (object.startsWith('paving_')) roadTop = Math.max(roadTop, Number(line.split(' ')[2]));
    } else if (line.startsWith('f ')) {
      for (const i of line.split(' ').slice(1).map(Number)) assert.ok(i > start && i <= vertices);
    }
  }
  assert.ok(Math.abs(roadTop) < 1e-5);
  assert.equal(walls.size, 4);
  for (const [name, points] of walls) {
    const side = name.includes('left') ? -1 : 1;
    const z = points.map(p => p[2]);
    assert.equal(Math.min(...points.map(p => p[0] * side)), 3.95);
    assert.ok(Math.abs((Math.min(...z) + Math.max(...z)) / 2 - (name.includes('_1_') ? 3.8 : -3.8)) < 1e-5);
  }
});
