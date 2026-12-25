import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SPEC, REGIONS } from '../src/intent.js';
import { parseProject, serializeProject } from '../src/project.js';

test('round trips the editable building and appearance', () => {
  const spec = { ...REGIONS.minnan.defaults, width: 7.5, windows: 4, door: 'right', weather: 'rain', time: 'night', age: 'worn' };
  const file = serializeProject(spec, 'white');
  assert.deepEqual(JSON.parse(file), { format: 'minju-project', version: 1, spec, appearance: 'white' });
  assert.deepEqual(parseProject(file), { spec, appearance: 'white' });
});

test('round trips a saved alley and preserves older single buildings', () => {
  const spec = { ...REGIONS.minnan.defaults, alley: { width: 2.5, count: 4 }, time: 'night', weather: 'rain' };
  assert.deepEqual(parseProject(serializeProject(spec, 'material')).spec, spec);
  assert.ok(!Object.hasOwn(parseProject(serializeProject(DEFAULT_SPEC, 'white')).spec, 'alley'));
  assert.throws(() => serializeProject({ ...spec, region: 'yellow-crane', width: 30, depth: 30 }, 'material'), /小巷/);
});

test('loads earlier v1 projects with the natural look and rejects unknown weather or weathering', () => {
  const legacy = JSON.parse(serializeProject(DEFAULT_SPEC, 'material'));
  delete legacy.spec.weather;
  delete legacy.spec.time;
  delete legacy.spec.age;
  assert.deepEqual(parseProject(JSON.stringify(legacy)), { spec: DEFAULT_SPEC, appearance: 'material' });
  for (const patch of [{ weather: 'snow' }, { age: ['aged'] }, { weather: null }, { age: 'broken' }, { time: 'dusk' }, { time: null }, { time: ['night'] }]) {
    const file = JSON.stringify({ ...legacy, spec: { ...legacy.spec, ...patch } });
    assert.throws(() => parseProject(file), RangeError);
  }
});

test('rejects unreadable files and unsupported project versions', () => {
  const project = JSON.parse(serializeProject(DEFAULT_SPEC, 'material'));
  assert.throws(() => parseProject('corrupted'), /无法读取/);
  assert.throws(() => parseProject(JSON.stringify(DEFAULT_SPEC)), /请选择/);
  assert.throws(() => parseProject(JSON.stringify({ ...project, version: 2 })), /无法打开/);
});

test('validates project fields before handing them to the builder', () => {
  const project = JSON.parse(serializeProject(DEFAULT_SPEC, 'material'));
  assert.throws(() => parseProject(JSON.stringify({ ...project, spec: null })), /缺少建筑参数/);
  assert.throws(() => parseProject(JSON.stringify({ ...project, appearance: 'textured' })), /模型外观无效/);
  assert.throws(() => parseProject(JSON.stringify({ ...project, spec: { ...project.spec, width: 100 } })), /宽度/);
});
