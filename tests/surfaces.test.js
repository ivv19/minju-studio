import assert from 'node:assert/strict';
import test from 'node:test';
import { loadSculta } from 'sculta-3d';
import { buildScultaScript } from '../src/building.js';
import { createWhiteModel, readGlb } from '../src/exports.js';
import { DEFAULT_SPEC } from '../src/intent.js';
import { finishBuilding } from '../src/surfaces.js';

test('embedded finishes follow the wall height, weather and wear, including white export', async () => {
  const engine = await loadSculta();
  const session = engine.createSession();
  try {
    session.eval(buildScultaScript(DEFAULT_SPEC), { strict: true });
    const original = session.exportSceneBytes();
    const wallMaps = new Set();
    for (const age of ['new', 'aged', 'worn']) {
      const roughness = {};
      for (const weather of ['clear', 'rain']) {
        const bytes = finishBuilding(original, { ...DEFAULT_SPEC, age, weather });
        const { document, trailingChunks } = readGlb(bytes);
        const finish = document.materials.find(material => material.name === 'wall_finish');
        const paper = document.materials.find(material => material.name === 'shadowed_recess');
        assert.deepEqual(paper.emissiveTexture, paper.pbrMetallicRoughness.baseColorTexture);
        assert.equal(document.images[document.textures[paper.emissiveTexture.index].source].name, 'window_paper');
        const wallMap = finish.pbrMetallicRoughness.baseColorTexture;
        const wall = document.meshes.find(mesh => mesh.name === 'front_wall').primitives[0];
        assert.ok(finish.normalTexture && finish.occlusionTexture);
        if (weather === 'rain' || age !== 'new') {
          assert.equal(wallMap.texCoord, 1);
          const image = document.images[document.textures[wallMap.index].source];
          assert.equal(image.mimeType, 'image/jpeg');
          assert.equal(image.uri, undefined);
          wallMaps.add(image.name);
          const position = document.accessors[wall.attributes.POSITION];
          const normal = document.accessors[wall.attributes.NORMAL];
          const stains = document.accessors[wall.attributes.TEXCOORD_1];
          const posOffset = document.bufferViews[position.bufferView].byteOffset;
          const normalOffset = document.bufferViews[normal.bufferView].byteOffset;
          const uvOffset = document.bufferViews[stains.bufferView].byteOffset;
          const data = new DataView(trailingChunks.buffer, trailingChunks.byteOffset + 8);
          let facadeVertices = 0;
          for (let vertex = 0; vertex < position.count; vertex++) {
            if (Math.abs(data.getFloat32(normalOffset + 12 * vertex + 4, true)) > 0.5) continue;
            facadeVertices++;
            const height = data.getFloat32(posOffset + 12 * vertex + 4, true);
            const v = data.getFloat32(uvOffset + 8 * vertex + 4, true);
            assert.ok(Math.abs(v - (1 - height / 6.5)) < 1e-5);
          }
          assert.ok(facadeVertices > 0);
        }
        const tile = document.materials.find(material => material.name === 'tiles_cover_0');
        roughness[weather] = tile.pbrMetallicRoughness.roughnessFactor;
        const primitives = document.meshes.flatMap(mesh => mesh.primitives);
        assert.ok(primitives.some(p => p.attributes.COLOR_0 !== undefined));
        const white = readGlb(createWhiteModel(bytes)).document;
        assert.deepEqual(white.nodes, document.nodes);
        assert.equal(white.images, undefined);
        assert.equal(white.textures, undefined);
        assert.ok(white.meshes.every(mesh => mesh.primitives.every(p => !('COLOR_0' in p.attributes))));
      }
      assert.ok(roughness.rain < roughness.clear);
    }
    assert.equal(wallMaps.size, 5);
    const night = finishBuilding(original, { ...DEFAULT_SPEC, time: 'night', weather: 'rain' });
    const scene = readGlb(night).document;
    assert.equal(scene.asset.extras.time, 'night');
    assert.ok(scene.extensionsUsed.includes('KHR_materials_emissive_strength'));
    const pane = scene.materials.find(m => m.name === 'shadowed_recess');
    assert.ok(pane.extensions.KHR_materials_emissive_strength.emissiveStrength > 1);
    const clay = readGlb(createWhiteModel(night)).document;
    assert.ok(!clay.extensionsUsed?.includes('KHR_materials_emissive_strength'));
    assert.ok(clay.materials.every(m => !m.emissiveTexture && !m.emissiveFactor));
  } finally {
    session.free();
  }
});
