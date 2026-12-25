import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_SPEC, REGIONS } from '../src/intent.js';
import { furnishings } from '../src/layout.js';
import { planIntent, plannerMode } from '../src/planner.js';
import { recipeSpec } from '../src/recipes.js';

const configured = { DEEPSEEK_API_KEY: 'fake', OPENAI_API_KEY: 'other' };
const fakePlan = patch => Response.json({
  choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ kind: 'plan', patch }) } }],
  usage: { prompt_tokens: 555, completion_tokens: 42 },
});

async function local(prompt, current = DEFAULT_SPEC) {
  let calls = 0;
  const result = await planIntent(prompt, current, { env: configured, request: async () => { calls++; } });
  assert.equal(calls, 0, prompt);
  assert.equal(result.mode, 'local');
  return result;
}

test('uses preset layouts offline and edits a market without losing its layout', async () => {
  for (const [prompt, key] of [
    ['给我建一个小巷子', 'village'], ['建一条带茶楼和凉亭的徽州小巷', 'market'],
    ['生成徽州市集', 'market'], ['做一条闽南街市', 'coast'], ['来个闽南集市', 'coast'],
    ['陕北窑洞院落', 'loess'], ['做一个两层茶楼', 'tea'], ['江南茶亭', 'garden'],
    ['做一座凉亭', 'garden'], ['黄鹤楼', 'tower'],
  ]) assert.deepEqual((await local(prompt)).spec, recipeSpec(key), prompt);
  const market = (await local('雨夜闽南街市，巷宽 4 米，每侧四户')).spec;
  const updated = (await local('再加宽半米，每侧增加一户', market)).spec;
  assert.deepEqual(updated, { ...recipeSpec('coast'), time: 'night', weather: 'rain', alley: { width: 4.5, count: 5, market: true } });
  const quiet = (await local('换成普通小巷', updated)).spec;
  assert.deepEqual(quiet.alley, { width: 4.5, count: 5 });
  assert.deepEqual((await local('回到单栋', quiet)).spec, { ...REGIONS.minnan.defaults, time: 'night', weather: 'rain' });
  assert.equal((await local('换成夜市', quiet)).spec.time, 'night');
});

test('places, moves, rotates and removes individual props while keeping other edits', async () => {
  const added = (await local('加两座石井、一段花窗院墙和一张茶桌')).spec;
  assert.deepEqual(added.pieces.map(p => p.kind), ['well', 'well', 'wall', 'tea']);
  const { x, y } = added.pieces.at(-1);
  const moved = (await local('把茶桌向右移动半米，茶桌往后挪一点，茶桌顺时针旋转 90 度', added)).spec;
  assert.deepEqual(moved.pieces.at(-1), { kind: 'tea', x: x + .5, y: y + .5, angle: -90 });
  assert.deepEqual(moved.pieces.slice(0, 3), added.pieces.slice(0, 3));
  assert.equal(added.pieces.at(-1).x, x);
  assert.equal(moved.width, DEFAULT_SPEC.width);
  const reduced = (await local('去掉一口井和茶桌，天气改成雨天', moved)).spec;
  assert.deepEqual(reduced.pieces.map(p => p.kind), ['well', 'wall']);
  assert.equal(reduced.weather, 'rain');
  const yard = (await local('做窑洞院落，带晒粮架、木推车和茶桌', reduced)).spec;
  assert.deepEqual(yard, recipeSpec('loess', reduced));
  const cleared = (await local('清空小件', yard)).spec;
  assert.deepEqual(cleared.pieces, []);
  assert.deepEqual((await local('恢复默认摆设', cleared)).spec, yard);
  assert.equal((await local('墙体再破旧一点', yard)).spec.pieces, undefined);
});

test('rejects invalid and contradictory edits locally without partially updating a scene', async () => {
  for (const prompt of [
    '不要加茶桌', '凉亭门靠左', '茶楼加两扇窗', '茶亭面宽9米', '陕北窑洞，宽八米',
    '做一条黄鹤楼小巷', '巷子每侧十户', '右边加茶桌', '雨夜，移除木车',
    '放25盏灯笼', 'AI：宽8米，宽9米', '建一座故宫',
  ]) assert.equal((await local(prompt)).kind, 'clarify', prompt);
});

test('selects one provider and never exposes keys in the intent response', async () => {
  const env = { ...configured, DEEPSEEK_MODEL: 'mock-model' };
  assert.equal(await plannerMode({ env }), 'deepseek');
  assert.equal(await plannerMode({ env: { OPENAI_API_KEY: 'fake' } }), 'ai');
  assert.equal(await plannerMode({ env: { MINJU_OLLAMA_MODEL: 'off' } }), 'local');
  const tags = async () => Response.json({ models: [{ name: 'demo' }] });
  assert.equal(await plannerMode({ env: { MINJU_OLLAMA_MODEL: 'demo' }, request: tags }), 'ollama');
  const requests = [];
  const result = await planIntent('来一处适合山间歇脚的建筑', DEFAULT_SPEC, {
    env, request: async (url, options) => {
      requests.push({ url, ...JSON.parse(options.body) });
      return fakePlan({ recipe: 'garden', add: ['tea'], depth: 5 });
    },
  });
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://api.deepseek.com/chat/completions');
  assert.equal(requests[0].model, 'mock-model');
  assert.equal(result.mode, 'deepseek');
  assert.equal(result.spec.region, 'pavilion');
  assert.equal(result.spec.depth, 5);
  assert.equal(result.spec.pieces.length, furnishings(recipeSpec('garden')).length + 1);
  assert.equal(result.spec.pieces.at(-1).kind, 'tea');
  assert.equal(result.usage.completion_tokens, 42);
  assert.ok(!JSON.stringify(result).includes('fake'));
});

test('preserves customized pieces and dimensions in DeepSeek follow-ups', async () => {
  const current = (await local('徽州市集，每侧 4 户，每户面宽 8 米，加一盏灯笼')).spec;
  const result = await planIntent('AI：只把巷宽改到 3.5 米', current, {
    env: configured, request: async () => fakePlan({ recipe: 'market', alleyWidth: 3.5 }),
  });
  assert.deepEqual(result.spec, { ...current, alley: { ...current.alley, width: 3.5 } });
});

test('falls back once after timeout, HTTP failure or invalid plans without another provider', async () => {
  for (const request of [
    async () => { throw new DOMException('timeout', 'TimeoutError'); },
    async () => new Response(null, { status: 429 }),
    async () => fakePlan({ recipe: 'garden', width: 10 }),
  ]) {
    let calls = 0;
    const options = { env: configured, request: async () => { calls++; return request(); } };
    const fallback = await planIntent('AI：建一座雨夜茶楼', DEFAULT_SPEC, options);
    assert.equal(calls, 1);
    assert.equal(fallback.mode, 'local');
    assert.deepEqual(fallback.spec, { ...recipeSpec('tea'), weather: 'rain', time: 'night' });
    assert.match(fallback.message, /已改用本地解析/);
    const unknown = await planIntent('希望这里热闹些', fallback.spec, options);
    assert.equal(unknown.kind, 'clarify');
    assert.equal(calls, 2);
  }
});

test('routes unresolved dimension requests to OpenAI or local Ollama', async () => {
  const content = JSON.stringify({ kind: 'update', patch: { width: 6.2 } });
  for (const [mode, env] of [['ai', { OPENAI_API_KEY: 'fake' }], ['ollama', { MINJU_OLLAMA_MODEL: 'demo' }]]) {
    const result = await planIntent('面宽增加四分之一', DEFAULT_SPEC, {
      env, request: async url => {
        if (url.endsWith('/tags')) return Response.json({ models: [{ name: 'demo' }] });
        return mode === 'ai'
          ? Response.json({ output: [{ content: [{ type: 'output_text', text: content }] }] })
          : Response.json({ message: { content } });
      },
    });
    assert.equal(result.mode, mode);
    assert.deepEqual(result.spec, { ...DEFAULT_SPEC, width: 6.25 });
  }
});
