import { furnishings, PIECES, validatePieces } from './layout.js';
import { numberPattern, unitsPattern, readNumber, readMeters } from './measure.js';
import { splitPieceCommands, editPieces } from './piece-intent.js';

export const WEATHER_LABELS = Object.freeze({ clear: '晴天', rain: '雨天' });
export const TIME_LABELS = Object.freeze({ day: '白天', night: '夜晚' });
export const AGE_LABELS = Object.freeze({ new: '崭新', aged: '微旧', worn: '破旧' });
const defaultSurface = Object.freeze({ weather: 'clear', time: 'day', age: 'aged' });
const baseDimensions = Object.freeze({ width: 5, depth: 5.8, windows: 2, door: 'center', ...defaultSurface });

export const REGIONS = Object.freeze({
  huizhou: Object.freeze({
    name: '徽州民居',
    shortLabel: '徽州',
    label: '安徽 · 徽州',
    description: '以宏村民居为参考，采用白墙、灰瓦与阶梯状马头墙。',
    sourceTitle: '宏村的徽派民居',
    sourceUrl: 'https://jtj.huainan.gov.cn/ggfw/wwzb/551749787.html',
    defaults: Object.freeze({ region: 'huizhou', ...baseDimensions }),
  }),
  minnan: Object.freeze({
    name: '闽南红砖民居',
    shortLabel: '闽南',
    label: '福建 · 闽南',
    description: '以晋江五店市的红砖建筑为参考，采用红砖立面和两端上翘的燕尾脊。',
    sourceTitle: '晋江五店市的闽南传统建筑',
    sourceUrl: 'https://zjt.fujian.gov.cn/hygl/lsfm/202603/t20260309_7107601.htm',
    defaults: Object.freeze({ region: 'minnan', ...baseDimensions }),
  }),
  yaodong: Object.freeze({
    name: '陕北窑洞', shortLabel: '窑洞', label: '陕西 · 陕北',
    description: '靠崖窑洞与石砌拱券', sourceTitle: '陕北 · 靠崖窑',
    defaults: Object.freeze({ region: 'yaodong', ...baseDimensions, width: 16, depth: 8 }),
  }),
  teahouse: Object.freeze({
    name: '临街茶楼', shortLabel: '茶楼', label: '街市 · 茶楼',
    description: '两层木楼与临街茶铺', sourceTitle: '木构 · 二层',
    defaults: Object.freeze({ region: 'teahouse', ...baseDimensions, width: 6, depth: 6 }),
  }),
  pavilion: Object.freeze({
    name: '江南茶亭', shortLabel: '茶亭', label: '江南 · 茶亭',
    description: '四面开敞的木亭，带坐凳、格栅和檐灯。', sourceTitle: '木构 · 四角亭',
    defaults: Object.freeze({ region: 'pavilion', ...baseDimensions, width: 6, depth: 6 }),
  }),
  'yellow-crane': Object.freeze({
    name: '武汉黄鹤楼',
    shortLabel: '黄鹤楼',
    label: '湖北 · 武汉',
    description: '以武汉蛇山上的黄鹤楼主楼为参考，呈现五层外观、攒尖顶、黄色琉璃瓦和飞檐。',
    sourceTitle: '武汉市地方志 · 黄鹤楼志',
    sourceUrl: 'https://szfzg.wuhan.gov.cn/book/dfz/bookread/id/1007/category_id/372577.html',
    defaults: Object.freeze({ region: 'yellow-crane', width: 30, depth: 30, windows: 2, door: 'center', ...defaultSurface }),
  }),
});

export const DEFAULT_SPEC = REGIONS.huizhou.defaults;
export const DEFAULT_ALLEY = Object.freeze({ width: 3, count: 3 });
export const TOWN_LABELS = Object.freeze({ river: '自然山水', legend: '山海经' });

export function supportsTown(spec) {
  return Boolean(spec.alley) || ['yaodong','teahouse','pavilion'].includes(spec.region);
}

const residenceLimits = Object.freeze({
  width: Object.freeze({ min: 4, max: 12 }),
  depth: Object.freeze({ min: 4, max: 10 }),
  fixedFacade: false,
});

const landmarkSize = Object.freeze({ min: 24, max: 36 });
export const SPEC_LIMITS = Object.freeze({
  huizhou: residenceLimits,
  minnan: residenceLimits,
  yaodong: Object.freeze({ width: { min: 12, max: 24 }, depth: { min: 6, max: 12 }, fixedFacade: true }),
  teahouse: Object.freeze({ ...residenceLimits, fixedFacade: true }),
  pavilion: Object.freeze({ width: { min: 4, max: 8 }, depth: { min: 4, max: 8 }, fixedFacade: true }),
  'yellow-crane': Object.freeze({ width: landmarkSize, depth: landmarkSize, fixedFacade: true }),
});

const doorLabels = Object.freeze({ center: '中央', left: '左侧', right: '右侧' });
const landmarkFacadeMessage = '黄鹤楼沿用五层外观和原有门窗布局。可以调整宽度或进深。';
const landmarkAlleyMessage = '小巷以徽州或闽南民居为主，茶楼可在市集生成。窑洞和黄鹤楼可单独生成。';
export function facadeMessage(region) {
  if (region === 'pavilion') return '江南茶亭为单层开敞木亭，可以调整宽度和进深。';
  return region === 'yellow-crane' ? landmarkFacadeMessage : REGIONS[region].name + '使用固定门窗和层数，可以调整宽度和进深。';
}

function normalizeAlley(alley) {
  if (!alley || typeof alley !== 'object' || Array.isArray(alley)) {
    throw new TypeError('请指定巷道净宽和每侧户数。');
  }
  const { width, count } = alley;
  if (!Number.isFinite(width) || width < 1.5 || width > 6) {
    throw new RangeError('巷道净宽请输入 1.5 到 6 米之间的具体数值。');
  }
  if (!Number.isInteger(count) || count < 2 || count > 5) {
    throw new RangeError('小巷每侧可放 2 到 5 户民居，请输入整数。');
  }
  if (alley.market !== undefined && typeof alley.market !== 'boolean') throw new TypeError('请指定是否使用市集布局。');
  return { width, count, ...(alley.market === true && { market: true }) };
}

export function getRegionBase(spec, targetRegion = spec.region) {
  if (typeof targetRegion !== 'string' || !Object.hasOwn(REGIONS, targetRegion)) throw new RangeError(supportedBuildings);
  if (targetRegion !== spec.region && (SPEC_LIMITS[spec.region].fixedFacade || SPEC_LIMITS[targetRegion].fixedFacade)) {
    return {
      ...REGIONS[targetRegion].defaults,
      weather: spec.weather ?? defaultSurface.weather,
      time: spec.time ?? defaultSurface.time,
      age: spec.age ?? defaultSurface.age,
    };
  }
  const next = { ...spec, region: targetRegion };
  if (spec.alley) next.alley = { ...spec.alley };
  return next;
}

export function normalizeSpec(spec = DEFAULT_SPEC) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    throw new TypeError('请提供完整的建筑参数。');
  }

  const { region, width, depth, windows, door, weather = defaultSurface.weather, time = defaultSurface.time, age = defaultSurface.age } = spec;
  if (typeof region !== 'string' || !Object.hasOwn(REGIONS, region)) throw new RangeError(supportedBuildings);
  const limits = SPEC_LIMITS[region];
  for (const [field, value, label] of [['width', width, '宽度'], ['depth', depth, '进深']]) {
    const { min, max } = limits[field];
    if (!Number.isFinite(value) || value < min || value > max) {
      throw new RangeError(`${label}请输入 ${min} 到 ${max} 米之间的具体数值。`);
    }
  }
  if (limits.fixedFacade && (windows !== REGIONS[region].defaults.windows || door !== REGIONS[region].defaults.door)) {
    throw new RangeError(facadeMessage(region));
  }
  if (!Number.isInteger(windows) || windows < 0 || windows > 4) {
    throw new RangeError('窗户数量请输入 0 到 4 的整数。');
  }
  if (typeof door !== 'string' || !Object.hasOwn(doorLabels, door)) throw new RangeError('入户门可以靠左、居中或靠右。');
  if (typeof weather !== 'string' || !Object.hasOwn(WEATHER_LABELS, weather)) throw new RangeError('请选择晴天或雨天。');
  if (typeof time !== 'string' || !Object.hasOwn(TIME_LABELS, time)) throw new RangeError('请选择白天或夜晚。');
  if (typeof age !== 'string' || !Object.hasOwn(AGE_LABELS, age)) throw new RangeError('请选择崭新、微旧或破旧。');

  const normalized = { region, width, depth, windows, door, weather, time, age };
  if (spec.alley !== undefined) {
    if (limits.fixedFacade) throw new RangeError(landmarkAlleyMessage);
    normalized.alley = normalizeAlley(spec.alley);
  }
  if (spec.pieces !== undefined) normalized.pieces = validatePieces(spec.pieces);
  if (spec.town !== undefined) {
    if (typeof spec.town !== 'string' || !Object.hasOwn(TOWN_LABELS, spec.town)) {
      throw new RangeError('请选择自然山水或山海经风格。');
    }
    if (!supportsTown(normalized)) throw new RangeError('请选择街巷、窑院、茶楼或茶亭作为小镇中心。');
    normalized.town = spec.town;
  }
  return normalized;
}

export function describeChange(previous, next) {
  const changes = [];
  if (previous.town !== next.town) {
    changes.push(next.town ? '切换为' + TOWN_LABELS[next.town] + '小镇' : '已回到局部');
  }
  if (previous.region !== next.region) changes.push(`切换为${REGIONS[next.region].name}`);
  if (next.alley) {
    if (!previous.alley || Boolean(previous.alley.market) !== Boolean(next.alley.market)) {
      changes.push(next.alley.market ? '生成街巷市集' : '生成双侧小巷');
    }
    if (previous.alley?.width !== next.alley.width) changes.push(`巷宽 ${next.alley.width} 米`);
    if (previous.alley?.count !== next.alley.count) changes.push(`每侧 ${next.alley.count} 户`);
  } else if (previous.alley && !SPEC_LIMITS[next.region].fixedFacade) {
    changes.push('已回到单栋民居');
  }
  if (previous.width !== next.width) changes.push(`${next.alley ? '每户面宽' : '宽度'}改为 ${next.width} 米`);
  if (previous.depth !== next.depth) changes.push(`进深改为 ${next.depth} 米`);
  if (!SPEC_LIMITS[next.region].fixedFacade) {
    if (previous.windows !== next.windows) changes.push(`窗户改为 ${next.windows} 扇`);
    if (previous.door !== next.door) changes.push(`入户门移到${doorLabels[next.door]}`);
  }
  if (previous.weather !== next.weather) changes.push(`天气改为${WEATHER_LABELS[next.weather]}`);
  if (previous.time !== next.time) changes.push(`时段改为${TIME_LABELS[next.time]}`);
  if (previous.age !== next.age) changes.push(`材质改为${AGE_LABELS[next.age]}`);
  if (next.pieces && JSON.stringify(previous.pieces) !== JSON.stringify(next.pieces)) {
    const counts = pieces => {
      const total = {};
      for (const {kind} of pieces) total[kind] = (total[kind] || 0) + 1;
      return total;
    };
    const before = counts(furnishings(previous));
    const after = counts(next.pieces);
    const edits = [];
    for (const [kind, name] of Object.entries(PIECES)) {
      const delta = (after[kind] || 0) - (before[kind] || 0);
      if (delta) edits.push(`${delta > 0 ? '增添' : '移除'}${name} × ${Math.abs(delta)}`);
    }
    changes.push(...(edits.length ? edits : ['已调整摆设']));
  } else if (!next.pieces && previous.pieces && previous.region === next.region && !!previous.alley === !!next.alley) {
    changes.push('已恢复默认摆设');
  }
  return changes.length ? `${changes.join('，')}。` : '当前模型已符合这组参数。';
}

const changeMarker = '到|至|为|成|等于|是|=|:';
const alternative = '或者|或|到|至|~|–|—|-';
const changes = '增加|减少|加|减';
const dimensionCues = [
  { field: 'width', label: '宽度', noun: '建筑宽度|正面宽度|宽度|面宽|宽', more: '加宽|拓宽|放宽', less: '缩窄|收窄|改窄|变窄|缩宽' },
  { field: 'depth', label: '进深', noun: '建筑进深|纵深|进深|深度|深', more: '加深', less: '缩短进深|缩短纵深|缩短深度|变浅|缩浅|变短' },
];

function uniqueValue(values, label) {
  const candidates = [...new Set(values)];
  if (candidates.length > 1) throw new RangeError(`这句话里有多个${label}，请指定一个。`);
  return candidates[0];
}

function readDimension(text, cue, current) {
  const { noun, more, less, field, label } = cue;
  const oldValue = `(?:${numberPattern})\\s*(?:${unitsPattern})?`;
  const fromNoun = new RegExp(`(${noun})\\s*从\\s*${oldValue}\\s*(?:改|调|变|缩|加)?(?:到|至|为)`, 'g');
  const fromValue = new RegExp(`从\\s*${oldValue}\\s*(${noun})\\s*(?:改|调|变|缩|加)?(?:到|至|为)`, 'g');
  const request = text.replace(fromNoun, '$1改为').replace(fromValue, '$1改为');
  const meters = `(?<number>${numberPattern})\\s*(?:(?<halfUnit>米)\\s*(?<extraHalf>半)|(?<unit>${unitsPattern}))`;
  const prefix = new RegExp(`(?<action>${more}|${less}|(?:${noun})(?:\\s*(?:${changes}|调整|调|改|设置|设|变))?)\\s*(?<marker>${changeMarker})?\\s*(?:${meters}|(?<unqualified>${numberPattern})(?![.点\\d]))`, 'g');
  const suffix = new RegExp(`${meters}\\s*(?:的)?\\s*(?:${noun})(?![零〇一二两三四五六七八九十百千\\d])`, 'g');
  const range = new RegExp(`(?:${noun}|${more}|${less})[^，。！？;,]{0,5}?${oldValue}\\s*(?:${alternative})\\s*(?:${numberPattern})`);
  if (range.test(request)) throw new RangeError(`请给${label}指定一个具体数值。`);

  const values = [];
  for (const { groups } of request.matchAll(prefix)) {
    const value = readMeters(groups.number ?? groups.unqualified, groups.unit, groups.extraHalf);
    const isIncrease = new RegExp(`${more}|加$`).test(groups.action);
    const isDecrease = new RegExp(`${less}|减(?:少)?$`).test(groups.action);
    if (!groups.marker && (isIncrease || isDecrease)) {
      if (value < 0) throw new RangeError(`请用正数描述${label}增加或减少多少。`);
      values.push(Number((current[field] + value * (isDecrease ? -1 : 1)).toFixed(9)));
    } else {
      values.push(value);
    }
  }
  for (const { groups } of request.matchAll(suffix)) {
    values.push(readMeters(groups.number, groups.unit, groups.extraHalf));
  }
  return uniqueValue(values, label);
}

function readWindows(text, current) {
  const range = new RegExp(`(?:${numberPattern})\\s*(?:扇|个|处)?\\s*(?:${alternative})\\s*(?:${numberPattern})\\s*(?:扇|个|处)?\\s*(?:窗户|窗子|窗)`);
  if (range.test(text)) throw new RangeError('请指定具体的窗户数量。');

  const values = [];
  const noWindows = /(?:不要|去掉|移除|取消|没有|无|不开)(?:正面|所有|全部|全部的)?(?:窗户|窗子|窗)/;
  if (noWindows.test(text)) values.push(0);

  const bothSides = new RegExp(`(?:两侧|左右两边|左右|两边)\\s*各\\s*(?:留|有|放|开|加)?\\s*(?<number>${numberPattern})\\s*(?:扇|个|处)\\s*(?:窗户|窗子|窗)`, 'g');
  const front = new RegExp(`(?:窗户数量|窗户|窗子|窗)\\s*(?<action>增加|减少|加|减|调整|调|改|设置|设|变)?\\s*(?<marker>${changeMarker})?\\s*(?<number>${numberPattern})(?![.点\\d])\\s*(?:扇|个|处)?(?!米|厘米|毫米|公分|mm\\b|cm\\b|m\\b)`, 'g');
  const count = new RegExp(`(?<action>增加|减少|多|少|加|减|去掉|移除|删掉)?\\s*(?<number>${numberPattern})\\s*(?:扇|个|处)\\s*(?:窗户|窗子|窗)`, 'g');
  const spans = [];

  for (const match of text.matchAll(bothSides)) {
    const { number } = match.groups;
    const value = readNumber(number);
    if (!Number.isInteger(value) || value < 0) throw new RangeError('每侧的窗户数量请输入整数。');
    const delta = /各\s*加/.test(match[0]);
    values.push(value * 2 + (delta ? current : 0));
    spans.push([match.index, match.index + match[0].length]);
  }

  for (const expression of [front, count]) {
    for (const match of text.matchAll(expression)) {
      if (spans.some(([start, end]) => start <= match.index && match.index < end)) continue;
      const { number, action, marker } = match.groups;
      const value = readNumber(number);
      const delta = !marker && /^(?:增加|减少|多|少|加|减|去掉|移除|删掉)$/.test(action ?? '');
      if (delta && value < 0) throw new RangeError('请用正数描述窗户增加或减少多少扇。');
      const direction = /^(?:减少|少|减|去掉|移除|删掉)$/.test(action ?? '') ? -1 : 1;
      values.push(delta ? current + value * direction : value);
    }
  }

  return uniqueValue(values, '窗户数量');
}

function readDoor(text) {
  const labels = '正中央|正中间|正中|中间|中央|居中|中部|左侧|左边|靠左|偏左|左|右侧|右边|靠右|偏右|右';
  const doors = '入口门|入户门|入口|大门|正门|门口|门洞|门';
  const front = new RegExp(`(?:${doors})(?:的位置|位置)?\\s*(?:保持在|仍然在|依然在|仍在|还是|仍然|依然|移到|挪到|放在|放到|放|搬到|设置在|设在|开在|开到|改为|改到|改成|换到|移向|移往|往|向|在)?\\s*(?<position>${labels})`, 'g');
  const back = new RegExp(`(?<position>${labels})\\s*(?:开|放|设|是)?\\s*(?:一(?:扇|个))?\\s*(?:${doors})`, 'g');
  const values = [];

  for (const expression of [front, back]) {
    for (const { groups } of text.matchAll(expression)) {
      if (groups.position.includes('左')) values.push('left');
      else if (groups.position.includes('右')) values.push('right');
      else values.push('center');
    }
  }

  return uniqueValue(values, '门的位置');
}

const simplifiedWords = { 寬: '宽', 門: '门', 戶: '户', 閩: '闽', 風: '风', 磚: '砖', 兩: '两', 從: '从', 減: '减', 調: '调', 變: '变', 為: '为', 開: '开', 進: '进', 層: '层', 黃: '黄', 鶴: '鹤', 樓: '楼', 漢: '汉', 舊: '旧', 嶄: '崭', 濕: '湿', 駁: '驳' };
const simplifiedPattern = new RegExp(`[${Object.keys(simplifiedWords).join('')}]`, 'g');
const unsupportedBuilding = /京式|赣派|吊脚楼|土楼|四合院|围屋|日式|欧式|法式|岳阳楼|滕王阁|蓬莱阁|故宫|寺庙|城堡|教堂|宫殿|摩天大楼|商业街|十字路口|广场|公园|(?:北京|湘西|川西|岭南|客家)(?:的|传统)*(?:式|风格|民居|建筑)/;
const unsupportedStructure = /(?:添加|建设|新增|建造|加建|搭建|增加|加上|做出|改成|换成|加|配|带|做|建)\s*(?:一?(?:个|座|间|道|处|部|圈|片))?\s*(?:阳台|天井|院子|围墙|楼梯|围廊|庭院|室内|地下室|游泳池|泳池)/;
const negativeChange = /(?:不要|别|不必|无需|不用|不需要|不想|不准)\s*(?:把|让)?\s*(?:加宽|收窄|加深|变浅|调整|切换|修改|改|增加|减少|移到|搬到|(?:门|窗|宽度|进深)[^。,.，!?！？]{0,5}(?:居中|靠左|靠右|改|移|加|减))/;
const buildingCount = new RegExp(`(?<number>${numberPattern})\\s*(?:栋|座)`, 'g');
const floorCount = new RegExp(`(?<number>${numberPattern})\\s*层`, 'g');
const ratio = new RegExp(`(?:${numberPattern})\\s*(?:分之\\s*(?:${numberPattern})|/\\s*\\d+|%|倍)`);
const relativeDimension = new RegExp(`(?<field>面宽|宽度|进深|纵深|深度)(?:的?基础上)?(?:再)?(?<action>增加|减少|缩小|扩大)\\s*(?:(?<denominator>${numberPattern})分之(?<numerator>${numberPattern})|(?<percent>${numberPattern})\\s*%)`, 'g');
const supportedBuildings = '目前可以生成单栋民居、茶楼、茶亭、陕北窑洞、武汉黄鹤楼及徽州或闽南街巷市集。';
const marketName = /街市|市集|集市|夜市|早市|菜市场|市井街|\bmarket\b/;
const alleyName = /小巷|里巷|街巷|巷子|巷道|巷宽|巷口|古巷|窄巷|里弄|胡同|弄堂|老巷|小街|窄街|老街|古街|\balley(?:way)?\b/;
const plainAlley = /(?:普通|安静|清静|回到|改回|换回|切回|改成|换成|切换到|生成|做|建)(?:一?[条个])?(?:的)?(?:徽州|闽南)?(?:里巷|巷子|小巷|街巷|老巷|胡同)|徽州里巷/;
const teaHouse = /茶楼|茶馆|茶肆|teahouse/;
const pavilion = /茶亭|凉亭|涼亭|四角亭|小亭|亭子|pavilion/;
const townName = /小镇|古镇|镇子|城镇|水镇|水乡|山城|有山有水|依山傍水|山水全景|山水小城|山水镇|河谷镇|扩(?:建|展|大)(?:一下)?(?:这[个座片])?(?:场景|范围|整套)|(?:把|将)(?:这[个座片])?场景扩大|\btown\b/;

// 'local' is an edit instruction only. Local projects have no town property.
export function readTownRequest(prompt, current) {
  const text = normalizePrompt(prompt)
    .replace(/(?:从|由)(?:自然山水|普通山水|山海经|仙境|局部)(?=改|换|切|变)/g, '');
  if (/(?:不要|关闭|取消|退出|去掉)(?:小镇|全镇|山水|古镇)|(?:只留|只要|只看|只保留|保留|回到|切回|改回|换成|切换到|返回|恢复)(?:原来)?(?:的)?局部|^局部(?:模式|场景)?$/.test(text)) return 'local';
  if (/(?:不要|关闭|取消|退出|去掉)(?:山海经|仙境|瑰丽)/.test(text)) return 'river';
  const legend = /山海经|山海經|瑰丽|瑰麗|仙境|青绿山水|青綠山水|仙山|神话山水|奇幻山水/.test(text);
  const river = /普通山水|自然山水|写实山水|山水自然|常规山水/.test(text);
  if (legend && river) throw new RangeError('请指定自然山水或山海经其中一种风格。');
  if (legend) return 'legend';
  if (river) return 'river';
  if (townName.test(text)) return current?.town ?? 'river';
}
const singleHouse = /单栋|独栋|单体民居|单幢|(?:只留|只要|只保留|回到|改回|恢复到|切回|切换到)\s*(?:一栋|一幢|一户)|(?:移除|取消|去掉|退出|不要)(?:这条|这个)?(?:小巷|巷子|街巷|胡同|巷道)/;
const sideCount = new RegExp(`(?:每边|每侧|每排|左右两边|左右两侧|两排|两旁|两侧|两边|一边)\\s*(?:各|都)?\\s*(?:再)?(?<action>增加|减少|新加|减去|多|少|加|减|改成|改为|改到|调整到|安排|放置|设置|排列|建造|各建|盖|有|建|排|放|留)?\\s*(?<number>${numberPattern})\\s*(?:户|栋|座|幢|间|家)`, 'g');

export function isAlleyCommand(prompt, current = DEFAULT_SPEC) {
  const text = normalizePrompt(prompt);
  if (alleyName.test(text) || marketName.test(text) || singleHouse.test(text) || text.search(sideCount) !== -1) return true;
  return Boolean(current?.alley && /路宽|净宽|宽|加窄|收窄|改窄|拓宽|缩窄|每侧|每排|每边|两侧|两边|徽州|徽派|闽南|黄鹤楼|一栋|一幢/.test(text));
}

function readAlleyCount(text, current) {
  const counts = [];
  const remainder = text.replace(sideCount, (...args) => {
    const { action, number } = args.at(-1);
    const quantity = readNumber(number);
    if (!Number.isInteger(quantity) || quantity < 0) throw new RangeError('请用正整数描述每侧的户数。');
    if (/^(?:增加|新加|多|加)$/.test(action)) counts.push(current + quantity);
    else if (/^(?:减少|减去|少|减)$/.test(action)) counts.push(current - quantity);
    else counts.push(quantity);
    return '';
  });
  return { count: uniqueValue(counts, '每侧户数'), remainder };
}

function readAlleyWidths(text, spec) {
  const clauses = text.split(/[,，。;；、]|(?=每栋|每户|单户|巷宽|路宽)/);
  const house = [];
  const road = [];
  for (const clause of clauses) {
    if (/(?:每户|每栋|每幢|每间|单户|建筑|房屋|房子|住宅|民居)(?:的)?(?:面宽|宽|加宽|拓宽|收窄)|(?<!路)面宽/.test(clause)) {
      house.push(clause);
    } else {
      road.push(clause);
    }
  }
  const lane = road.join('，')
    .replace(/(?:路面|道路|街巷|巷道|巷子|胡同|小巷|巷)(?:的)?(?:净)?宽(?:度)?/g, '宽')
    .replace(/(?:再)?(?:加宽|变宽|拓宽|宽)(?:一?点|一些|些)/g, '加宽半米')
    .replace(/(?:再)?(?:收窄|变窄|缩窄|窄)(?:一?点|一些|些)/g, '收窄半米');
  const [widthCue] = dimensionCues;
  const width = readDimension(lane, { ...widthCue, label: '巷宽' }, spec.alley);
  if (width === undefined && /加宽|缩窄|收窄|拓宽|改窄|变窄/.test(lane)) {
    throw new RangeError('请指定巷宽，例如「巷子加宽半米」或「巷宽改为 4 米」。');
  }
  return { alleyWidth: width, houseWidth: readDimension(house.join('，'), widthCue, spec) };
}

function normalizePrompt(prompt) {
  return typeof prompt === 'string'
    ? prompt.normalize('NFKC').trim().toLowerCase().replace(simplifiedPattern, character => simplifiedWords[character])
    : '';
}

// Recalculate explicit ratios against the starting model, independently of LLM arithmetic.
export function verifyDimensionRatios(prompt, base, patch) {
  const result = { ...patch };
  for (const { groups } of normalizePrompt(prompt).matchAll(relativeDimension)) {
    const field = groups.field.includes('宽') ? 'width' : 'depth';
    const ratio = groups.percent === undefined
      ? readNumber(groups.numerator) / readNumber(groups.denominator)
      : readNumber(groups.percent) / 100;
    if (!Number.isFinite(ratio) || ratio < 0) throw new RangeError('请输入有效的尺寸变化比例。');
    const direction = /减少|缩小/.test(groups.action) ? -1 : 1;
    result[field] = Number((base[field] * (1 + direction * ratio)).toFixed(9));
  }
  return result;
}

// Explicit appearance requests take precedence over model guesses and work offline.
export function readSurfaceRequest(prompt) {
  const text = normalizePrompt(prompt)
    .replace(/(?:从|由)(?:雨天|晴天|微旧|破旧|崭新|白天|白昼|夜晚|夜景|雨夜|晴夜)(?=改|换|切|变)/g, '')
    .replace(/(?:不要|取消|去掉|关闭)(?:夜晚|夜景|夜间|夜色)(?:模式)?/g, '白天')
    .replace(/(?:不要|不再|别|停止|取消|去掉)(?:再)?(?:下雨|雨天|雨水|雨滴|雨丝|雨景|雨效)|雨停了?|停雨/g, '晴天')
    .replace(/(?:别|不要|去掉)(?:再|太)?(?:破旧|做旧|风化|斑驳)/g, '翻新');
  const weather = uniqueValue([
    ...(/晴天|晴夜|晴朗|晴空|转晴|放晴|阳光|干燥|干爽|大晴|\bsunny\b|\bclear\b/.test(text) ? ['clear'] : []),
    ...(/雨天|雨夜|下雨|雨中|雨景|细雨|大雨|小雨|中雨|阵雨|雨季|雨后|雨丝|雨水|雨淋|淋湿|湿润|潮湿|湿漉|湿透|水迹|\brain(?:y)?\b|\bwet\b/.test(text) ? ['rain'] : []),
  ], '天气要求');
  const time = uniqueValue([
    ...(/白天|白昼|白晝|日间|日景|\bday(?:time)?\b/.test(text) ? ['day'] : []),
    ...(/夜景|夜晚|夜色|夜间|深夜|晚上|黑夜|入夜|雨夜|晴夜|\bnight(?:time)?\b/.test(text) ? ['night'] : []),
  ], '时段要求');
  const age = uniqueValue([
    ...(/崭新|全新|翻新|焕新|修缮一新|修复如新|刚建好|新建成|新一点|\bpristine\b/.test(text) ? ['new'] : []),
    ...(/微旧|稍旧|略旧|轻微(?:风化|老化|做旧)|轻度(?:风化|老化|做旧)|有点旧|自然做旧|轻微磨损|\baged\b/.test(text) ? ['aged'] : []),
    ...(/破旧|破败|老旧|陈旧|残破|斑驳|简陋|年久失修|饱经风霜|重度风化|严重风化|更旧|再旧|旧一点|\bworn\b/.test(text) ? ['worn'] : []),
  ], '新旧要求') ?? (/做旧|风化|磨旧|老化|岁月感|年代感|沧桑/.test(text) ? 'aged' : undefined);
  return { weather, time, age };
}

export function isSurfaceCommand(prompt) {
  const text = normalizePrompt(prompt);
  const { weather, time, age } = readSurfaceRequest(text);
  return Boolean(weather || time || age) && !/宽|深(?!夜)|加大|放大|扩大|缩小|尺寸|长度|门|入口|窗|采光口|米|厘米|公分|百分|分之|%|倍|\d|正面|立面/.test(text);
}

function readPromptScope(text, current) {
  if (!text) throw new RangeError('请输入一句建模需求，例如「做一栋 5 米宽的徽州民居」。');
  if (negativeChange.test(text)) throw new RangeError('请只写这次要改动的项目。省略的项目会保持原样。');
  const { commands, remainder: clean } = splitPieceCommands(text);
  text = clean;
  const original = normalizeSpec(current);
  const town = readTownRequest(text, original);
  const expand = town === 'river' || town === 'legend';
  const { count, remainder } = readAlleyCount(text, original.alley?.count ?? DEFAULT_ALLEY.count);
  if (unsupportedBuilding.test(text) || [...remainder.matchAll(buildingCount)].some(({ groups }) => readNumber(groups.number) !== 1)) {
    throw new RangeError(supportedBuildings);
  }
  if (unsupportedStructure.test(text)) {
    throw new RangeError('目前可以调整建筑外观尺寸和适用的门窗，暂时无法添加室内空间或附属构件。');
  }

  const street = alleyName.test(text) || marketName.test(text) || count !== undefined;
  const market = marketName.test(text) || (street && teaHouse.test(text));
  const standalone = !street && (teaHouse.test(text) || pavilion.test(text));
  let region = uniqueValue([
    ...(!standalone && /徽州|徽派|宏村|西递|\bhuizhou\b/.test(text) ? ['huizhou'] : []),
    ...(!standalone && /闽南|泉州|晋江|五店市|红砖民居|\bminnan\b/.test(text) ? ['minnan'] : []),
    ...(/黄鹤楼|\byellow[- ]crane(?: tower)?\b/.test(text) ? ['yellow-crane'] : []),
    ...(/窑洞|靠崖窑|陕北|窑院|yaodong/.test(text) ? ['yaodong'] : []),
    ...(!street && teaHouse.test(text) ? ['teahouse'] : []),
    ...(!street && pavilion.test(text) ? ['pavilion'] : []),
  ], '建筑样式');
  const single = singleHouse.test(remainder) || (!street && /单体|一栋|一幢/.test(remainder));
  if (expand && (single || region === 'yellow-crane')) throw new RangeError('请先选小镇或单体建筑其中一种。');
  if (expand && !region && !supportsTown(original)) region = 'huizhou';
  const newMarket = expand && !street && region && !SPEC_LIMITS[region].fixedFacade &&
    (townName.test(text) || !original.alley);
  const requested = !single && (street || newMarket);
  if (single && count !== undefined) throw new RangeError('请指定生成单栋民居或每侧多户的小巷。');
  if (requested && region && SPEC_LIMITS[region].fixedFacade) throw new RangeError(landmarkAlleyMessage);
  if ((requested || single) && !region && SPEC_LIMITS[original.region].fixedFacade) region = 'huizhou';
  const spec = getRegionBase(original, region);
  if (single) {
    if (spec.alley) delete spec.pieces;
    delete spec.alley;
    delete spec.town;
  }
  if (requested) {
    const alley = spec.alley ?? DEFAULT_ALLEY;
    const useMarket = market || newMarket || (alley.market && !plainAlley.test(text));
    if (!spec.alley || !!useMarket !== !!alley.market) delete spec.pieces;
    spec.alley = { width: alley.width, count: count ?? alley.count, ...(useMarket && { market: true }) };
  }
  if (town === 'local' || !supportsTown(spec)) delete spec.town;
  else if (!single && (town || original.town)) spec.town = town ?? original.town;
  const { fixedFacade } = SPEC_LIMITS[spec.region];
  const supportedFloorCount = spec.region === 'yellow-crane' ? 5 : spec.region === 'teahouse' ? 2 : 1;
  if ([...text.matchAll(floorCount)].some(({ groups }) => readNumber(groups.number) !== supportedFloorCount)) {
    throw new RangeError(fixedFacade ? facadeMessage(spec.region) : '民居采用单层外观。可以调整宽度、进深、窗户数量或门的位置。');
  }
  if (fixedFacade && (readWindows(text, spec.windows) !== undefined || readDoor(text) !== undefined)) {
    throw new RangeError(facadeMessage(spec.region));
  }
  const surface = readSurfaceRequest(text);
  if (/夜市/.test(text) && !surface.time) surface.time = 'night';
  return { original, region, spec, fixedFacade, surface, layoutChanged: requested || single || !!town, commands, clean };
}

export function checkPromptScope(prompt, current = DEFAULT_SPEC) {
  try {
    readPromptScope(normalizePrompt(prompt), current);
    return null;
  } catch (error) {
    if (error instanceof RangeError || error instanceof TypeError) return error.message;
    throw error;
  }
}

export function interpretLocal(prompt, current = DEFAULT_SPEC, unresolved = message => ({ kind: 'clarify', message })) {
  const clarify = message => ({ kind: 'clarify', message });

  try {
    const { original, region, spec, fixedFacade, surface, layoutChanged, commands, clean: text } = readPromptScope(normalizePrompt(prompt), current);
    if (ratio.test(text)) return unresolved('本地解析需要明确的尺寸或增减量，例如「加宽到 7 米」。');
    const { alleyWidth, houseWidth } = spec.alley
      ? readAlleyWidths(text, spec)
      : { houseWidth: readDimension(text, dimensionCues[0], spec) };
    if (alleyWidth !== undefined) spec.alley.width = alleyWidth;
    const updates = {
      region,
      width: houseWidth,
      depth: readDimension(text, dimensionCues[1], spec),
      windows: fixedFacade ? undefined : readWindows(text, spec.windows),
      door: fixedFacade ? undefined : readDoor(text),
      ...surface,
    };

    if (!commands.length && !layoutChanged && alleyWidth === undefined && Object.values(updates).every(value => value === undefined)) {
      if (fixedFacade) return unresolved(facadeMessage(spec.region));
      if (spec.alley) return unresolved('可以说「巷宽 3 米，每侧 4 户」或「回到单栋」。');
      return unresolved('可以试试「建一条徽州市集，加两盏灯笼」或「做一座陕北窑洞」。');
    }
    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) spec[key] = value;
    }
    const next = editPieces(normalizeSpec(spec), commands);
    return { kind: 'update', spec: next, message: describeChange(original, next) };
  } catch (error) {
    if (error instanceof RangeError || error instanceof TypeError) return clarify(error.message);
    throw error;
  }
}
