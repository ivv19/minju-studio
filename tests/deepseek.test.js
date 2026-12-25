import assert from 'node:assert/strict';
import test from 'node:test';
import { planWithDeepSeek } from '../src/deepseek.js';
import { DEFAULT_SPEC } from '../src/intent.js';

const fixture = {
  ...DEFAULT_SPEC, alley: { width: 3, count: 3 }, pieces: [{ kind: 'well', x: 2, z: 6 }],
};
const requestFor = (content, finish_reason = 'stop') => async () => Response.json({
  choices: [{ finish_reason, message: { content } }],
  usage: { prompt_tokens: 780, completion_tokens: 63, prompt_cache_hit_tokens: 490, prompt_cache_miss_tokens: 290 },
});
const reply = patch => requestFor(JSON.stringify({ kind: 'plan', patch }));

test('DeepSeek sends one concise structured request with no history or mesh payload', async () => {
  const patch = { recipe: 'coast', count: 4, alleyWidth: 3.2, weather: 'rain', time: 'night', add: ['tea', 'well'] };
  let calls = 0;
  const prompt = '换成雨夜的闽南市集，巷宽3.2米，每侧4户，加茶桌和井';
  const result = await planWithDeepSeek(prompt, { ...fixture, history: ['private'] }, 'fake', async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.deepseek.com/chat/completions');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, 'Bearer fake');
    const body = JSON.parse(options.body);
    assert.equal(body.model, process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-flash');
    assert.equal(body.thinking.type, 'disabled');
    assert.equal(body.response_format.type, 'json_object');
    assert.equal(body.max_tokens, 192);
    assert.equal(body.messages.length, 2);
    assert.match(body.messages[0].content, /json/i);
    assert.deepEqual(JSON.parse(body.messages[1].content), { current: { ...fixture, pieces: ['well'] }, prompt });
    return reply(patch)();
  });
  assert.equal(calls, 1);
  assert.equal(result.kind, 'plan');
  assert.deepEqual(result.patch, patch);
  assert.equal(result.usage.prompt_tokens, 780);
  assert.equal(result.usage.completion_tokens, 63);
});

test('DeepSeek checks building limits and allows follow-up edits', async () => {
  for (const patch of [
    { recipe: 'loess', width: 16, depth: 8, add: ['grain'] },
    { recipe: 'tower', width: 30, depth: 36 },
    { recipe: 'tea', width: 12, depth: 10 },
    { recipe: 'garden', width: 8, depth: 4 },
    { count: 5, alleyWidth: 1.5 },
    { door: 'left', windows: 0, width: 4, depth: 10 },
  ]) {
    assert.deepEqual((await planWithDeepSeek('调整尺寸', fixture, 'fake', reply(patch))).patch, patch);
  }
  const clarification = { kind: 'clarify', message: '想用哪种屋顶？' };
  assert.deepEqual(await planWithDeepSeek('屋顶改一下', fixture, 'fake', requestFor(JSON.stringify(clarification))), clarification);
});

test('DeepSeek sees the active street layout and default props without coordinates', async () => {
  const current = { ...DEFAULT_SPEC, alley: { count: 3, width: 3, market: true } };
  await planWithDeepSeek('这条街再宽半米', current, 'fake', async (_, options) => {
    const body = JSON.parse(options.body);
    const state = JSON.parse(body.messages.at(-1).content).current;
    assert.deepEqual(state.alley, current.alley);
    assert.ok(state.pieces.includes('stall'));
    assert.ok(state.pieces.every(piece => typeof piece === 'string'));
    assert.match(body.messages[0].content, /临街茶楼.*江南茶亭/);
    return reply({ alleyWidth: 3.5 })();
  });
});

test('DeepSeek rejects unsupported structures, unrecognized fields and partial or malformed responses', async () => {
  for (const patch of [
    {}, { recipe: 'towers' }, { recipe: 'tower', windows: 1 }, { recipe: 'loess', count: 3 },
    { recipe: 'yaodong', width: 10 }, { recipe: 'market', width: 14 }, { depth: '7' }, { count: 2.5 },
    { weather: 'fog' }, { add: ['castle'] }, { add: ['tea', 'wall', 'well', 'cart', 'stall'] },
    { recipe: 'coast', script: 'box()' }, { windows: -1 }, { add: [] },
    { recipe: 'garden', width: 9 }, { recipe: 'pavilion', depth: 9 },
    { recipe: 'tea', door: 'left' }, { recipe: 'teahouse', windows: 1 }, { recipe: 'tea', count: 3 },
  ]) {
    await assert.rejects(planWithDeepSeek('规划街巷', fixture, 'fake', reply(patch)));
  }
  for (const request of [
    requestFor('     '), requestFor('bad json'), requestFor('{}'),
    requestFor('{"kind":"plan","patch":{"weather":"clear"}}', 'length'),
    requestFor('{"kind":"plan","patch":{"__proto__":{}}}'),
  ]) {
    await assert.rejects(planWithDeepSeek('规划街巷', fixture, 'fake', request));
  }
});

test('DeepSeek skips missing keys, does not retry 429, and limits upstream wait to 7 s', async t => {
  let calls = 0;
  const request = async () => {
    calls++;
    return new Response(null, { status: 429 });
  };
  await assert.rejects(planWithDeepSeek('加茶桌', fixture, ' ', request), /Missing/);
  assert.equal(calls, 0);
  await assert.rejects(planWithDeepSeek('加茶桌', fixture, 'fake', request), /429/);
  assert.equal(calls, 1);
  const schedule = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (callback, ms) => {
    assert.equal(ms, 7000);
    return schedule(callback, 0);
  });
  let signal;
  await assert.rejects(planWithDeepSeek('加茶桌', fixture, 'fake', async (_, options) => {
    signal = options.signal;
    return { ok: true, json: () => new Promise(() => {}) };
  }), { name: 'TimeoutError' });
  assert.equal(signal.aborted, true);
});
