export const numberPattern = '[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)|[负-]?[零〇一二两三四五六七八九十百千]+(?:点[零〇一二两三四五六七八九]+)?|半';
export const unitsPattern = '毫米|厘米|公分|米|mm\\b|cm\\b|m\\b';

const chineseDigits = { 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const chineseUnits = { 十: 10, 百: 100, 千: 1000 };

export function readNumber(raw) {
  if (raw === '半') return 0.5;
  if (!Number.isNaN(Number(raw))) return Number(raw);

  const negative = /^[-负]/.test(raw);
  const [whole, fraction] = raw.replace(/^[-负]/, '').split('点');

  let value = 0;
  if (/[十百千]/.test(whole)) {
    let digit;
    for (const character of whole) {
      if (Object.hasOwn(chineseUnits, character)) {
        value += (digit ?? 1) * chineseUnits[character];
        digit = undefined;
      } else {
        digit = chineseDigits[character];
      }
    }
    value += digit ?? 0;
  } else {
    value = Number(Array.from(whole, character => chineseDigits[character]).join(''));
  }
  if (fraction) value += Number(`0.${Array.from(fraction, character => chineseDigits[character]).join('')}`);

  return negative ? -value : value;
}

export function readMeters(number, unit, extraHalf) {
  const value = readNumber(number) + (extraHalf ? 0.5 : 0);
  if (['厘米', '公分', 'cm'].includes(unit)) return value / 100;
  if (['毫米', 'mm'].includes(unit)) return value / 1000;
  return value;
}
