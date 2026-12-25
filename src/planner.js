import { planWithDeepSeek } from './deepseek.js';
import { DEFAULT_SPEC, describeChange, interpretLocal, isAlleyCommand, normalizeSpec, readSurfaceRequest, readTownRequest, supportsTown, verifyDimensionRatios } from './intent.js';
import { addPiece, RECIPES } from './layout.js';
import { findOllamaModel, interpretWithModel, interpretWithOllama } from './model-intent.js';
import { recipeSpec } from './recipes.js';

async function provider({ env = process.env, request = fetch } = {}) {
  if (env.DEEPSEEK_API_KEY?.trim()) return { mode: 'deepseek', key: env.DEEPSEEK_API_KEY.trim() };
  if (env.OPENAI_API_KEY?.trim()) return { mode: 'ai', key: env.OPENAI_API_KEY.trim() };
  const model = await findOllamaModel(env.MINJU_OLLAMA_MODEL ?? '', request);
  return model ? { mode: 'ollama', model } : { mode: 'local' };
}

export async function plannerMode(options) {
  return (await provider(options)).mode;
}

function applyPlan(prompt, current, result) {
  if (result.kind === 'clarify') return result;
  const { recipe, count, alleyWidth, add = [], town: suggestedTown, ...edits } = result.patch;
  const town = readTownRequest(prompt, current) ?? suggestedTown;
  const needsCenter = town && town !== 'local' && !supportsTown(current);
  const target = recipe ? recipeSpec(recipe, current) : needsCenter ? recipeSpec('market', current) : current;
  // Repeating a recipe name during a follow-up should not erase handmade edits.
  const sameLayout = target.region === current.region && !!target.alley === !!current.alley &&
    !!target.alley?.market === !!current.alley?.market;
  const base = sameLayout ? current : target;
  let spec = { ...base, ...verifyDimensionRatios(prompt, base, edits) };
  if (town === 'local' || (recipe && !Object.hasOwn(RECIPES, recipe))) delete spec.town;
  else if (town) spec.town = town;
  if (base.alley) spec.alley = { ...base.alley, count: count ?? base.alley.count, width: alleyWidth ?? base.alley.width };
  const surface = readSurfaceRequest(prompt);
  for (const [key, value] of Object.entries(surface)) if (value !== undefined) spec[key] = value;
  spec = normalizeSpec(spec);
  for (const kind of add) spec = addPiece(spec, kind);
  return { kind: 'update', spec, message: describeChange(current, spec), usage: result.usage };
}

export async function planIntent(prompt, current = DEFAULT_SPEC, options = {}) {
  if (typeof prompt !== 'string' || prompt.length > 500) {
    return { mode: 'local', kind: 'clarify', message: '请输入 1 到 500 字的创作指令。' };
  }
  const instruction = prompt.replace(/^\s*ai\s*[:：]\s*/i, '');
  const force = instruction !== prompt;
  const local = interpretLocal(instruction, current, message => ({ kind: 'clarify', message, unresolved: true }));
  const { unresolved, ...answer } = local;
  const fallback = { mode: 'local', ...answer };
  // Deterministic edits and invalid parameters never need a provider or a model lookup.
  if (!unresolved && !(force && local.kind === 'update')) return fallback;
  const { mode, key, model } = await provider(options);
  if (mode === 'local') return fallback;
  const request = options.request ?? fetch;
  const base = normalizeSpec(current);
  try {
    if (mode === 'deepseek') {
      const plan = await planWithDeepSeek(instruction, base, key, request, options.env?.DEEPSEEK_MODEL);
      return { mode, ...applyPlan(instruction, base, plan) };
    }
    if (readTownRequest(instruction) || isAlleyCommand(instruction, base)) return fallback;
    const intent = mode === 'ollama'
      ? await interpretWithOllama(instruction, base, model, request)
      : await interpretWithModel(instruction, base, key, request);
    return { mode, ...intent };
  } catch (error) {
    const reason = error?.name === 'TimeoutError' ? '规划超时' : '规划未完成';
    return { ...fallback, message: reason + '，已改用本地解析。' + fallback.message };
  }
}
