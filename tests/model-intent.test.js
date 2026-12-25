import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SPEC, REGIONS } from '../src/intent.js';
import { findOllamaModel, interpretWithModel, interpretWithOllama } from '../src/model-intent.js';

function provider(patch) {
  return async (url, request) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    const body = JSON.parse(request.body);
    assert.equal(body.store, false);
    assert.equal(body.text.format.strict, true);
    assert.ok(body.text.format.schema.properties.patch.properties.region.enum.includes('yellow-crane'));
    assert.deepEqual(body.text.format.schema.properties.patch.properties.time.enum, ['day', 'night', null]);
    return Response.json({ output: [{ content: [{ type: 'output_text', text: JSON.stringify({ kind: 'update', patch }) }] }] });
  };
}

test('applies only the model patch to the current building', async () => {
  const result = await interpretWithModel('去掉窗户，面宽 7 米', DEFAULT_SPEC, 'test', provider({ width: 7, windows: 0 }));
  assert.deepEqual(result.spec, { ...DEFAULT_SPEC, width: 7, windows: 0 });
});

test('merges explicit surface changes with geometry, preserving the style on later edits', async () => {
  const result = await interpretWithModel('破旧的雨天民居，宽度增加一半', DEFAULT_SPEC, 'test', provider({ width: 7.5, weather: 'clear', age: 'new' }));
  assert.deepEqual(result.spec, { ...DEFAULT_SPEC, width: 7.5, weather: 'rain', age: 'worn' });
  const moved = await interpretWithModel('入口靠右', result.spec, 'test', provider({ door: 'right', weather: null, age: null }));
  assert.deepEqual(moved.spec, { ...result.spec, door: 'right' });
  const invalid = await interpretWithModel('今天的天气', result.spec, 'test', provider({ weather: 'snow' }));
  assert.equal(invalid.kind, 'clarify');
});

test('checks dimension arithmetic during a follow-up edit on a weathered model', async () => {
  const current = { ...REGIONS.minnan.defaults, width: 7, weather: 'rain', age: 'worn' };
  const result = await interpretWithModel('在现有面宽基础上增加四分之一，进深减少10%，门挪到右边。', current, 'test', provider({ width: 8.5, depth: 5, door: 'right' }));
  assert.deepEqual(result.spec, { ...current, width: 8.75, depth: 5.22, door: 'right' });
});

test('keeps time independent from weather and honors explicit rainy nights in AI updates', async () => {
  const result = await interpretWithModel('雨夜的闽南古厝，面宽 8 米', DEFAULT_SPEC, 'test', provider({ region: 'minnan', width: 8, time: 'day' }));
  assert.deepEqual(result.spec, { ...REGIONS.minnan.defaults, width: 8, weather: 'rain', time: 'night' });
  const revised = await interpretWithModel('切回白天，进深 6 米', result.spec, 'test', provider({ depth: 6, weather: 'clear', age: 'new' }));
  assert.deepEqual(revised.spec, { ...result.spec, depth: 6, time: 'day' });
  const invalid = await interpretWithModel('换个时间', result.spec, 'test', provider({ time: 'noon' }));
  assert.equal(invalid.kind, 'clarify');
});

test('routes explicit alley commands deterministically and retains the lane in model-driven facade edits', async () => {
  const unreachable = () => assert.fail('explicit layouts are handled locally');
  const result = await interpretWithOllama('给我建一个小巷子，巷宽4米，每侧2户', DEFAULT_SPEC, 'qwen2.5:7b', unreachable);
  assert.deepEqual(result.spec.alley, { width: 4, count: 2 });
  const moved = await interpretWithModel('大门挪到右手边', result.spec, 'test', provider({ door: 'right' }));
  assert.deepEqual(moved.spec, { ...result.spec, door: 'right' });
  const single = await interpretWithModel('换回单栋', moved.spec, 'test', unreachable);
  assert.deepEqual(single.spec, { ...DEFAULT_SPEC, door: 'right' });
});

test('uses landmark dimensions on region change and rejects invalid edits', async () => {
  const result = await interpretWithModel('武汉黄鹤楼，宽 32 米', DEFAULT_SPEC, 'test', provider({ region: 'yellow-crane', width: 32 }));
  assert.deepEqual(result.spec, { ...REGIONS['yellow-crane'].defaults, width: 32 });
  for (const patch of [{ width: 70 }, { door: 'right' }]) {
    const invalid = await interpretWithModel('改单', result.spec, 'test', provider(patch));
    assert.equal(invalid.kind, 'clarify');
    assert.ok(invalid.message);
  }
});

test('finds only an available local language model and respects opt-out', async () => {
  const tags = async url => {
    assert.equal(url, 'http://127.0.0.1:11434/api/tags');
    return Response.json({ models: [{ name: 'qwen2.5:7b' }, { name: 'bge-m3:latest' }] });
  };
  assert.equal(await findOllamaModel('', tags), 'qwen2.5:7b');
  assert.equal(await findOllamaModel('missing', tags), null);
  assert.equal(await findOllamaModel('off', () => assert.fail('should not contact Ollama')), null);
  assert.equal(await findOllamaModel('', () => { throw Error('offline'); }), null);
});

test('validates compact Ollama responses with the same building constraints', async () => {
  const request = (kind, patch) => async (url, { body, headers }) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/chat');
    assert.equal(headers.Authorization, undefined);
    const payload = JSON.parse(body);
    assert.equal(payload.model, 'qwen2.5:7b');
    assert.deepEqual(payload.format.required, ['kind', 'patch']);
    assert.deepEqual(payload.format.properties.patch.properties.time.enum, ['day', 'night', null]);
    assert.deepEqual(JSON.parse(payload.messages.at(-1).content).current, DEFAULT_SPEC);
    return Response.json({ message: { content: JSON.stringify({ kind, patch }) } });
  };
  const result = await interpretWithOllama('面宽增加四分之一', DEFAULT_SPEC, 'qwen2.5:7b', request('update', { width: 6.25 }));
  assert.deepEqual(result.spec, { ...DEFAULT_SPEC, width: 6.25 });
  for (const [kind, patch] of [['clarify', {}], ['update', { width: 100 }]]) {
    const invalid = await interpretWithOllama('不支持的修改', DEFAULT_SPEC, 'qwen2.5:7b', request(kind, patch));
    assert.equal(invalid.kind, 'clarify');
  }
});
