import { DEFAULT_ALLEY, DEFAULT_SPEC, REGIONS, normalizeSpec } from './intent.js';
import { RECIPES } from './layout.js';

// Only preset selection rebuilds the entire layout. Ordinary edits retain
// hand-placed props and the rest of the user's scene.
export const RECIPE_REGIONS = Object.freeze({
  market: 'huizhou', coast: 'minnan', village: 'huizhou',
  loess: 'yaodong', garden: 'pavilion', tea: 'teahouse',
  tower: 'yellow-crane', huizhou: 'huizhou', minnan: 'minnan',
  yaodong: 'yaodong', pavilion: 'pavilion', teahouse: 'teahouse', 'yellow-crane': 'yellow-crane',
});

export function recipeSpec(key, current = DEFAULT_SPEC) {
  if (typeof key !== 'string' || !Object.hasOwn(RECIPE_REGIONS, key)) throw new RangeError('请选择已有的场景方案。');
  const { weather, time, age } = current;
  const next = { ...REGIONS[RECIPE_REGIONS[key]].defaults, weather, time, age };
  if (Object.hasOwn(RECIPES, key) && current.town !== undefined) next.town = current.town;
  if (key === 'village') next.alley = { ...DEFAULT_ALLEY };
  if (key === 'market' || key === 'coast') next.alley = { ...DEFAULT_ALLEY, market: true };
  return normalizeSpec(next);
}
