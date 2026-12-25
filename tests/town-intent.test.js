import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SPEC, normalizeSpec, interpretLocal } from '../src/intent.js';
import { RECIPES } from '../src/layout.js';
import { planIntent } from '../src/planner.js';
import { recipeSpec } from '../src/recipes.js';
import { parseProject, serializeProject } from '../src/project.js';
import { planWithDeepSeek } from '../src/deepseek.js';

function update(prompt, current) {
  const result = interpretLocal(prompt, current);
  assert.equal(result.kind, 'update', prompt + ' ' + result.message);
  return result.spec;
}

test('all six recipes expand in place, preserve style, and return to the original scene', () => {
  for (const key of Object.keys(RECIPES)) {
    const center = recipeSpec(key);
    assert.ok(!Object.hasOwn(center,'town'));
    const next = update('建个有山有水的小镇', center);
    assert.deepEqual(next,{...center,town:'river'});
    const legend = update('换成瑰丽的山海经风格', next);
    assert.deepEqual(legend,{...center,town:'legend'});
    for (const recipe of Object.keys(RECIPES)) assert.equal(recipeSpec(recipe,legend).town,'legend');
    for (const single of ['tower','huizhou','minnan','pavilion','teahouse','yaodong']) {
      assert.ok(!Object.hasOwn(recipeSpec(single,legend),'town'));
    }
    assert.deepEqual(update('只留局部',legend),center);
    assert.deepEqual(update('回到局部',legend),center);
    assert.deepEqual(update('切回普通山水',legend),next);
    assert.deepEqual(update('自然山水',legend),next);
    const custom = update('给小镇加一盏灯笼，换成雨夜', legend);
    assert.equal(custom.town,'legend');
    assert.equal(custom.weather,'rain');
    assert.equal(custom.time,'night');
    assert.equal(custom.pieces.at(-1).kind,'lantern');
    assert.equal(update('删除灯笼',custom).town,'legend');
    assert.deepEqual(parseProject(serializeProject(custom,'white')),{spec:custom,appearance:'white'});
  }
});

test('town commands choose named centers or start from the market', () => {
  for (const prompt of ['山海经','瑰丽','仙境','青绿山水']) {
    assert.deepEqual(update(prompt),{...recipeSpec('market'),town:'legend'});
  }
  const starting = recipeSpec('tower');
  assert.deepEqual(update('建个有山有水的小镇',starting),{...recipeSpec('market'),town:'river'});
  const coast = update('建一座闽南小镇',recipeSpec('loess'));
  assert.deepEqual(coast,{...recipeSpec('coast'),town:'river'});
  assert.deepEqual(update('建一个徽州小镇',coast),{...recipeSpec('market'),town:'river'});
  assert.deepEqual(update('建一个陕北窑洞小镇',coast),{...recipeSpec('loess'),town:'river'});
  assert.deepEqual(update('回到单栋',coast),recipeSpec('minnan'));
  assert.deepEqual(update('切换黄鹤楼',coast),starting);
  assert.deepEqual(update('一栋徽州民居',coast),DEFAULT_SPEC);
  for (const town of [null,true,'foo','local',{},[]]) assert.throws(()=>normalizeSpec({...coast,town}));
  assert.throws(()=>normalizeSpec({...starting,town:'river'}));
  assert.throws(()=>normalizeSpec({...DEFAULT_SPEC,town:'legend'}));
});

const reply = patch => Response.json({
  choices: [{finish_reason:'stop',message:{content:JSON.stringify({kind:'plan',patch})}}],
});

test('DeepSeek handles town presets and the local override without sending geometry', async () => {
  const current = {...recipeSpec('village'),town:'river'};
  const remote = async (patch, prompt = '去景色绚烂的地方', base = current) => planIntent('AI：'+prompt,base,{
    env:{ DEEPSEEK_API_KEY:'test' },
    request:async (_,options)=>{
      const payload = JSON.parse(options.body);
      const state = JSON.parse(payload.messages.at(-1).content).current;
      assert.equal(state.town,base.town);
      assert.ok(!state.meshes);
      return reply(patch);
    },
  });
  const result = await remote({recipe:'coast',town:'legend'});
  assert.equal(result.mode,'deepseek');
  assert.deepEqual(result.spec,{...recipeSpec('coast'),town:'legend'});
  assert.deepEqual((await remote({town:'local'})).spec,recipeSpec('village'));
  assert.deepEqual((await remote({town:'legend'},'想看看梦中风景',DEFAULT_SPEC)).spec,{...recipeSpec('market'),town:'legend'});
  assert.equal((await remote({town:'river'},'换成山海经')).spec.town,'legend');
  for (const patch of [{town:'wild'},{town:'river',recipe:'tower'},{town:'legend',recipe:'minnan'}]) {
    await assert.rejects(planWithDeepSeek('换个地方',current,'test',async()=>reply(patch)));
    assert.equal((await remote(patch,'瑰丽')).mode,'local');
  }
});
