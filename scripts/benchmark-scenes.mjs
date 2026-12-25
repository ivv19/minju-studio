// node scripts/benchmark-scenes.mjs <output folder>
// Use a fresh server for a cold first sample. Subsequent calls share its caches.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { readGlb } from '../src/exports.js';
import { PIECES, furnishings } from '../src/layout.js';
import { serializeProject, parseProject } from '../src/project.js';
import { recipeSpec } from '../src/recipes.js';

if (!process.argv[2]) throw new Error('请指定模型输出目录。');
const out = resolve(process.argv[2]);
const endpoint = new URL('/api/build', process.env.MINJU_URL || 'http://127.0.0.1:5173');
const repeats = 5;
const report = {
  startedAt: new Date().toISOString(), node: process.version, repeats,
  units: 'ms', scope: 'POST /api/build, including body download. Server-Timing covers the build only.',
  scenes: {},
};
await mkdir(join(out, 'pieces'), { recursive: true });

async function download(payload) {
  const body = JSON.stringify(payload);
  const start = performance.now();
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) throw new Error(response.status + ' ' + await response.text());
  const bytes = Buffer.from(await response.arrayBuffer());
  const http = +(performance.now() - start).toFixed(1);
  const timing = response.headers.get('server-timing')?.match(/build;dur=([\d.]+)/);
  const server = timing ? Number(timing[1]) : null;
  assert.ok(bytes.length > 0);
  assert.equal(bytes.length, Number(response.headers.get('content-length')));
  return { bytes, ms: { http, server } };
}

async function save(relative, bytes) {
  await writeFile(join(out, relative), bytes);
  return { path: relative, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
}

function inspect(bytes, pieceKind) {
  const { document: gltf } = readGlb(bytes);
  const roots = gltf.scenes[gltf.scene].nodes.map(i => gltf.nodes[i].name);
  const meshes = gltf.nodes.filter(n => n.mesh !== undefined);
  assert.ok(meshes.length && meshes.every(n => n.name));
  assert.ok(gltf.images.length && gltf.images.every(i => Number.isInteger(i.bufferView)));
  assert.ok(gltf.meshes.some(m => m.primitives.some(p => p.attributes.TEXCOORD_0 !== undefined)));
  if (pieceKind) assert.deepEqual(roots, ['piece_' + pieceKind]);
  const triangles = meshes.reduce((sum, n) => sum + gltf.meshes[n.mesh].primitives.reduce(
    (n, p) => n + gltf.accessors[p.indices].count / 3, 0), 0);
  return {
    roots, meshObjects: meshes.length, distinctMeshes: new Set(meshes.map(n => n.mesh)).size,
    triangles, images: gltf.images.length,
  };
}

async function sample(payload, check) {
  const calls = [];
  for (let i = 0; i < repeats; i++) {
    const request = payload(i);
    const { bytes, ms } = await download(request);
    check(bytes, request);
    calls.push(ms);
  }
  const median = key => calls.map(c => c[key]).sort((a, b) => a - b)[Math.floor(repeats / 2)];
  return { http: median('http'), server: median('server'), calls };
}

async function run(key, spec, pieceKind = null) {
  const payload = { spec, pieceKind, format: 'glb' };
  const first = await download(payload);
  const glb = await save((pieceKind ? 'pieces/' : '') + key + '.glb', first.bytes);
  const scene = { glb, ...inspect(first.bytes, pieceKind), first: first.ms };
  report.scenes[key] = scene;
  if (pieceKind && pieceKind !== 'stall') return;
  scene.repeat = await sample(() => payload, bytes => {
    assert.ok(bytes.equals(first.bytes), '重复生成的 GLB 不一致');
  });
  if (!pieceKind) {
    const project = serializeProject(spec, 'material');
    assert.deepEqual(parseProject(project).spec, spec);
    scene.project = await save(key + '.minju.json', Buffer.from(project));
    scene.weather = await sample(i => ({
      ...payload, spec: { ...spec, weather: i % 2 ? 'clear' : 'rain', time: 'night' },
    }), (bytes, request) => {
      const { asset } = readGlb(bytes).document;
      assert.equal(asset.extras.weather, request.spec.weather);
      assert.equal(asset.extras.time, 'night');
    });
    scene.move = await sample(i => {
      const pieces = structuredClone(spec.pieces);
      pieces[0].x += (i + 1) * 0.05;
      return { ...payload, spec: { ...spec, pieces } };
    }, (bytes, request) => {
      const { kind, x } = request.spec.pieces[0];
      const parent = readGlb(bytes).document.nodes.find(n => n.name === 'prop_1_' + kind);
      assert.ok(Math.abs(parent.translation[0] - x) < 1e-5, '小件位置未更新');
    });
  }
  const obj = await download({ ...payload, format: 'obj' });
  scene.obj = await save(key + '.obj', obj.bytes);
  scene.exportObj = obj.ms;
  console.log(key, 'meshes', scene.meshObjects, 'first', scene.first.http, 'repeat', scene.repeat.http,
    'weather', scene.weather?.http, 'move', scene.move?.http, 'OBJ', scene.exportObj.http, 'ms');
}

for (const key of ['market', 'loess']) {
  const spec = recipeSpec(key);
  await run(key, { ...spec, pieces: furnishings(spec) });
}
for (const piece of Object.keys(PIECES)) await run(piece, recipeSpec('market'), piece);
await writeFile(join(out, 'benchmark.json'), JSON.stringify(report, null, 2) + '\n');
