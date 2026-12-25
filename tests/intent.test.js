import assert from 'node:assert/strict';
import test from 'node:test';

import { checkPromptScope, DEFAULT_ALLEY, DEFAULT_SPEC, REGIONS, interpretLocal, isAlleyCommand, isSurfaceCommand, normalizeSpec } from '../src/intent.js';

test('understands a region, dimensional request, and separate entrance and window placements', () => {
  const answer = interpretLocal('做一栋七米宽、进深六点五米的闽南红砖民居，门靠右，两侧各一扇窗');
  assert.equal(answer.kind, 'update');
  assert.deepEqual(answer.spec, { ...DEFAULT_SPEC, region: 'minnan', width: 7, depth: 6.5, windows: 2, door: 'right' });
});

test('applies units and relative changes to the previous spec', () => {
  const current = { ...DEFAULT_SPEC, width: 6, door: 'right' };
  const answer = interpretLocal('再加宽五十厘米，纵深减半米，再少一扇窗，门的位置不动', current);
  assert.equal(answer.kind, 'update');
  assert.deepEqual(answer.spec, { ...current, width: 6.5, depth: 5.3, windows: 1 });
  assert.equal(current.width, 6);
});

test('treats a target dimension as absolute rather than as a delta', () => {
  const answer = interpretLocal('加宽到 ７ 米，大门还是居中，两侧各留一扇窗');
  assert.equal(answer.kind, 'update');
  assert.deepEqual(answer.spec, { ...DEFAULT_SPEC, width: 7 });
});

test('keeps omitted fields when switching architectural references', () => {
  const current = { ...DEFAULT_SPEC, width: 7, door: 'left', windows: 3 };
  const answer = interpretLocal('换成闽南红砖民居', current);
  assert.equal(answer.kind, 'update');
  assert.deepEqual(answer.spec, { ...current, region: 'minnan' });
});

test('supports no windows and the full discrete window range', () => {
  const removed = interpretLocal('去掉全部窗户');
  const restored = interpretLocal('两侧各开两扇窗', removed.spec);
  assert.equal(removed.kind, 'update');
  assert.equal(removed.spec.windows, 0);
  assert.equal(restored.kind, 'update');
  assert.equal(restored.spec.windows, 4);
});

test('clarifies unsupported, conflicting, ambiguous, or invalid requests', () => {
  for (const prompt of ['做一座四合院', '徽州或闽南都行', '宽度 7 米或 8 米', '宽度 7 米，宽度 8 米', '宽度 5~7 米', '宽度 13 米', '做得漂亮点', '窗户 2.5 扇']) {
    assert.equal(interpretLocal(prompt).kind, 'clarify', prompt);
  }
});

test('normalizes validated data without coercing or exposing unsupported keys', () => {
  assert.deepEqual(normalizeSpec({ ...DEFAULT_SPEC, extra: true }), DEFAULT_SPEC);
  assert.throws(() => normalizeSpec({ ...DEFAULT_SPEC, width: '7' }), RangeError);
  assert.throws(() => normalizeSpec({ ...DEFAULT_SPEC, region: '__proto__' }), RangeError);
  assert.throws(() => normalizeSpec({ ...DEFAULT_SPEC, windows: 3.5 }), RangeError);
});

const tower = REGIONS['yellow-crane'].defaults;

test('creates an alley from ordinary Chinese commands and resets tower dimensions', () => {
  for (const prompt of ['给我建一个小巷子', '帮我做条小巷', '造条街巷', '来个胡同', '巷子']) {
    assert.equal(isAlleyCommand(prompt), true);
    assert.deepEqual(interpretLocal(prompt).spec, { ...DEFAULT_SPEC, alley: DEFAULT_ALLEY });
    const night = { ...tower, weather: 'rain', time: 'night', age: 'worn' };
    const fromTower = interpretLocal(prompt, night);
    assert.deepEqual(fromTower.spec, { ...DEFAULT_SPEC, weather: 'rain', time: 'night', age: 'worn', alley: DEFAULT_ALLEY });
    assert.match(fromTower.message, /每侧 3 户/);
  }
  assert.equal(isAlleyCommand('做一栋徽州临巷民居'), false);
  assert.equal(isAlleyCommand('面宽增加四分之一'), false);
});

test('keeps street width separate from the dwelling width and reports immutable edits', () => {
  const first = interpretLocal('下雨的夜晚，建一条闽南小巷，巷宽两米半，每侧四栋，每户面宽 6 米');
  const original = { ...REGIONS.minnan.defaults, width: 6, weather: 'rain', time: 'night', alley: { width: 2.5, count: 4 } };
  assert.deepEqual(first.spec, original);
  const second = interpretLocal('再加宽半米，两边各加一户', first.spec);
  assert.equal(isAlleyCommand('再加宽半米', first.spec), true);
  assert.deepEqual(second.spec, { ...original, alley: { width: 3, count: 5 } });
  assert.match(second.message, /巷宽 3 米/);
  assert.deepEqual(first.spec, original);
  const reduced = interpretLocal('每侧减少一栋，巷道净宽改成 3.2 米，每栋宽 8 米', second.spec);
  assert.deepEqual(reduced.spec, { ...original, width: 8, alley: { width: 3.2, count: 4 } });
  const changed = interpretLocal('换成徽州，翻新外墙', reduced.spec);
  assert.deepEqual(changed.spec, { ...reduced.spec, region: 'huizhou', age: 'new' });
  const single = interpretLocal('回到单栋', changed.spec);
  assert.ok(!Object.hasOwn(single.spec, 'alley'));
  assert.equal(single.spec.width, 8);
  assert.match(single.message, /单栋/);
  assert.deepEqual(interpretLocal('换成黄鹤楼', changed.spec).spec, { ...tower, weather: 'rain', time: 'night', age: 'new' });
});

test('rejects impossible alley layouts and retains the single-building contract', () => {
  assert.ok(!Object.hasOwn(normalizeSpec(DEFAULT_SPEC), 'alley'));
  for (const alley of [null, [], true, { width: 2, count: 1 }, { width: 1, count: 2 }, { width: 6.2, count: 3 }, { width: 3, count: 2.5 }]) {
    assert.throws(() => normalizeSpec({ ...DEFAULT_SPEC, alley }));
  }
  assert.throws(() => normalizeSpec({ ...tower, alley: DEFAULT_ALLEY }), /小巷/);
  for (const prompt of ['黄鹤楼小巷', '街巷每侧六栋', '小巷每侧一户', '巷宽 7 米', '胡同宽一米', '给我做个商业街']) {
    assert.equal(interpretLocal(prompt).kind, 'clarify', prompt);
  }
  assert.deepEqual(interpretLocal('做一条1.5米宽的小巷，每边两户').spec.alley, { width: 1.5, count: 2 });
});

test('applies independent weather and patina edits while retaining dimensions across regions', () => {
  const house = interpretLocal('建一栋破旧的雨天徽州民居，宽 7 米，门靠左');
  assert.deepEqual(house.spec, { ...DEFAULT_SPEC, width: 7, door: 'left', weather: 'rain', age: 'worn' });
  const minnan = interpretLocal('改成闽南红砖老宅', house.spec);
  assert.deepEqual(minnan.spec, { ...house.spec, region: 'minnan' });
  const landmark = interpretLocal('建一座黄鹤楼', minnan.spec);
  assert.deepEqual(landmark.spec, { ...tower, weather: 'rain', age: 'worn' });
  const restored = interpretLocal('换成晴天，翻新外墙', landmark.spec);
  assert.deepEqual(restored.spec, { ...tower, weather: 'clear', age: 'new' });
  assert.deepEqual(interpretLocal('图里再加点细雨', restored.spec).spec, { ...restored.spec, weather: 'rain' });
});

test('recognizes explicit look changes without asking a geometry model to interpret them', () => {
  for (const prompt of ['把黄鹤楼改成雨天破旧', '屋瓦淋湿，墙体再破旧一点', '破旧简陋的材质，下雨天']) {
    assert.equal(isSurfaceCommand(prompt), true);
    const { spec } = interpretLocal(prompt);
    assert.equal(spec.weather, 'rain');
    assert.equal(spec.age, 'worn');
  }
  assert.equal(isSurfaceCommand('雨天，面宽再增加四分之一'), false);
  assert.equal(interpretLocal('不要下雨', { ...tower, weather: 'rain' }).spec.weather, 'clear');
  assert.equal(interpretLocal('从晴天改到雨天').spec.weather, 'rain');
  assert.match(checkPromptScope('晴天或雨天，面宽 8 米'), /天气/);
  assert.match(checkPromptScope('崭新或破旧'), /新旧/);
});

test('switches time independently of rain and ageing, including across building types', () => {
  const wet = { ...DEFAULT_SPEC, weather: 'rain', age: 'worn' };
  const night = { ...wet, time: 'night' };
  for (const prompt of ['夜景', '换到夜晚', '切换到深夜', '从白天改到夜景']) {
    assert.equal(isSurfaceCommand(prompt), true);
    assert.deepEqual(interpretLocal(prompt, wet).spec, night);
  }
  for (const prompt of ['白昼', '换成白天', '取消夜景']) {
    assert.deepEqual(interpretLocal(prompt, night).spec, wet);
  }
  assert.deepEqual(interpretLocal('改为晴天', night).spec, { ...night, weather: 'clear' });
  assert.deepEqual(interpretLocal('造一座雨夜破旧黄鹤楼').spec, { ...tower, weather: 'rain', age: 'worn', time: 'night' });
  const landmark = interpretLocal('改成黄鹤楼', night).spec;
  assert.deepEqual(interpretLocal('换成闽南', landmark).spec, { ...night, region: 'minnan' });
  assert.equal(isSurfaceCommand('雨夜，面宽增加一米'), false);
  assert.deepEqual(interpretLocal('雨夜，面宽增加一米，墙面斑驳').spec, { ...night, width: 6 });
  assert.match(checkPromptScope('从白天改成夜晚，再切到白天'), /时段/);
});

test('checks explicit unsupported requests before either interpretation path can apply a partial edit', () => {
  const cases = [
    ['改成北京四合院，正面留七米', DEFAULT_SPEC, /目前可以生成单栋/],
    ['徽州民居加宽两米，然后在里面加一个游泳池', DEFAULT_SPEC, /附属构件/],
    ['做一座武汉黄鹤楼，进深三十二米，再把五层增加到７层', DEFAULT_SPEC, /五层外观/],
    ['进深三十二米，入口挪到右边', tower, /门窗布局/],
    ['宽度改到八米，另外生成两座民居', DEFAULT_SPEC, /目前可以生成单栋/],
  ];

  for (const [prompt, spec, expected] of cases) {
    const message = checkPromptScope(prompt, spec);
    assert.match(message, expected, prompt);
    assert.deepEqual(interpretLocal(prompt, spec), { kind: 'clarify', message });
  }
});

test('leaves conversational descriptions for the model and resolves the target style before checking scope', () => {
  assert.equal(checkPromptScope('正脸给足七米，大门放到我右手这一头。'), null);
  assert.equal(checkPromptScope('让这房子沿着街面多占一米半，不改变其他参数。'), null);
  assert.equal(checkPromptScope('在北京做一栋一层的徽州民居'), null);
  assert.equal(checkPromptScope('生成一座五層的武漢黃鶴樓'), null);
  assert.equal(checkPromptScope('改成一层的闽南红砖民居，门放左侧', tower), null);
});

test('asks for a concrete size in rules mode before an unsupported ratio edit changes the facade', () => {
  for (const prompt of ['面宽增加四分之一，门挪到右边', '进深改成现在的1.2倍，减少一扇窗', '加宽25%，门靠左']) {
    assert.equal(checkPromptScope(prompt), null);
    const result = interpretLocal(prompt);
    assert.equal(result.kind, 'clarify');
    assert.match(result.message, /明确的尺寸/);
  }
});

test('switches from a residence to a landmark with its own defaults and dimensions', () => {
  const residence = { ...DEFAULT_SPEC, width: 8, depth: 9, windows: 4, door: 'left' };
  const selected = interpretLocal('做一座武汉黄鹤楼', residence);
  assert.equal(selected.kind, 'update');
  assert.deepEqual(selected.spec, tower);
  assert.doesNotMatch(selected.message, /入户门|窗户/);

  const customized = interpretLocal('生成一座五层的武漢黃鶴樓，宽三十二米，进深二十八米', residence);
  assert.equal(customized.kind, 'update');
  assert.deepEqual(customized.spec, { ...tower, width: 32, depth: 28 });

  const changed = interpretLocal('再加宽两米，进深减少半米', customized.spec);
  assert.equal(changed.kind, 'update');
  assert.deepEqual(changed.spec, { ...tower, width: 34, depth: 27.5 });
});

test('returns from a landmark to residence defaults and applies relative edits after switching', () => {
  const result = interpretLocal('改成徽州民居，再加宽两米，门靠右', { ...tower, width: 34, depth: 32 });
  assert.equal(result.kind, 'update');
  assert.deepEqual(result.spec, { ...DEFAULT_SPEC, width: 7, door: 'right' });
});

test('validates landmark size and keeps its facade fixed', () => {
  assert.deepEqual(normalizeSpec({ ...tower, width: 24, depth: 36 }), { ...tower, width: 24, depth: 36 });
  assert.throws(() => normalizeSpec({ ...tower, width: 23.9 }), /24 到 36/);
  assert.throws(() => normalizeSpec({ ...tower, door: 'right' }), /门窗布局/);
  for (const prompt of ['做三层黄鹤楼', '把窗改为三扇', '宽度 31 米，门放左边', '黄鹤楼宽 40 米', '生成两座黄鹤楼']) {
    assert.equal(interpretLocal(prompt, tower).kind, 'clarify', prompt);
  }
});
