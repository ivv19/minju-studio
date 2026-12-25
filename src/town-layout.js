// Ground coordinates in metres. Positive y runs inland from the riverside.
export const townNames = {
  market: '徽州桥市', coast: '闽南帆港', loess: '黄土河湾',
  village: '溪谷里巷', garden: '桃溪湖亭', tea: '临江茶埠',
};

export function townKey(spec) {
  if (spec.region === 'minnan') return 'coast';
  if (spec.region === 'yaodong') return 'loess';
  if (spec.region === 'pavilion') return 'garden';
  if (spec.region === 'teahouse') return 'tea';
  return spec.alley?.market ? 'market' : 'village';
}

const profiles = {
  // River width, bend, primary crossing, landmark x, landform seed, camera angle.
  market:  [19,  5,   0,  26, 35, -.32],
  coast:   [36, -8, -23, -33, 72,  .26],
  loess:   [15, 11,  17, -31, 49, -.23],
  village: [12, -7,   0, -26, 13,  .42],
  garden:  [31, 10,  18, -30, 21,  .24],
  tea:     [22, -5, -12,  24, 65, -.44],
};

export function townPlan(spec) {
  const key = townKey(spec);
  const [width, bend, bridge, tower, seed, angle] = profiles[key];
  const street = spec.alley;
  const deep = street ? (spec.width + 1.1) * street.count / 2 : spec.depth / 2;
  const margin = street ? street.width / 2 + spec.depth + 4.8 : spec.width / 2 + 3;
  const shore = deep + (street ? 5 : key === 'garden' ? 3 : 7);
  const north = x => -shore + bend * Math.sin(x / 22) * Math.min(1, (x / 29) ** 2) - 1.4 * (1 - Math.cos(x / 8));
  const south = x => north(x) - width * (1 + .23 * Math.sin(x / 14));
  return { key, north, south, bridge, tower, seed, angle, shore, width, deep, margin,
    legend: spec.town === 'legend', dry: key === 'loess', sea: key === 'coast' };
}
