import { addPiece, furnishings, MAX_PIECES, PIECES, validatePieces } from './layout.js';
import { numberPattern, unitsPattern, readNumber, readMeters } from './measure.js';

const words = {
  stall: '果蔬摊|蔬果摊|蔬菜摊|水果摊|小摊位|路边摊|摊位|菜摊|果摊|小摊|摊子',
  tea: '茶桌椅|茶桌|茶台|茶几',
  wall: '花窗院墙|花窗墙|院墙|墙段|围墙|墙体',
  well: '石水井|老井|古井|石井|水井|(?<!天|市)井(?!然|字|盖)',
  drying: '晾晒架|晾衣杆|晾衣架|晒衣架|晾衣绳',
  cart: '木推车|木板车|小推车|手推车|独轮车|木车|推车|板车',
  grain: '晒粮架|晾粮架|粮架|晒谷架|晒玉米架',
  lantern: '大红灯笼|红灯笼|灯笼|柱灯',
};
const names = Object.entries(words).map(([kind, pattern]) => '(?<' + kind + '>' + pattern + ')').join('|');
const count = '(?<count>' + numberPattern + ')';
const distance = '(?<distance>' + numberPattern + ')\\s*(?<unit>' + unitsPattern + ')?(?<half>半)?';
const motion = '(?:平移|移动|挪动|移|挪)?(?:往|朝|向)?(?<direction>[左右前后])(?:边|侧|方)?(?:再)?(?:平移|移动|移|挪动|挪|推|拉)?\\s*(?:(?<step>一点(?![零〇一二两三四五六七八九])|一些)|' + distance + ')';
const turn = '(?<turn>逆时针|顺时针|向左|向右|往左|往右|左|右)?(?:旋转|转动|转)\\s*(?<angle>' + numberPattern + ')\\s*(?:度|°)';
const remove = '移除|去掉|删除|删掉|拿掉|撤掉|搬走|移走|取消|清除|清空|不要|去除|减少|删';
const insert = '加上|增加|放置|添加|添置|添上|摆上|摆放|摆个|放上|加入|新增|添|摆|放|加|挂|搭|建|配上|配|带上|带|有';
const reset = '(?<reset>清空|移除|删除|去掉|不要|恢复|重置)(?:所有|全部|默认|原有|已有|场景中|场景里|场景内|的)*(?:摆设|小件|摆件|道具|小物件)';
const expression = new RegExp(reset + '|(?<verb>' + remove + '|' + insert + ')?\\s*' +
  '(?<all>所有的?|全部的?)?\\s*(?:' + count + '\\s*)?(?:个|座|套|口|道|面|张|台|组|盏|架|辆|段|只|处)?\\s*' +
  '(?:' + names + ')(?:\\s*(?:(?:再)?(?:' + motion + '|' + turn + ')|(?<after>' + remove + ')))?', 'g');
const removes = new RegExp('^(?:' + remove + ')$');

// Strip prop clauses before reading dimensions. Otherwise "两座石井" would
// look like two buildings and "花窗院墙" could be parsed as a facade edit.
export function splitPieceCommands(text) {
  const commands = [];
  let previousEnd = 0;
  const remainder = text.replace(expression, (phrase, ...args) => {
    const g = args.at(-1);
    const start = args.at(-3);
    const between = text.slice(previousEnd, start);
    previousEnd = start + phrase.length;
    if (g.reset) {
      commands.push({ action: /恢复|重置/.test(g.reset) ? 'restore' : 'clear' });
      return '，';
    }
    const kind = Object.keys(words).find(k => g[k]);
    if (g.verb && /(?:不|别|不要|不用|无需|禁止|不必|不要再|别再)\s*$/.test(between)) {
      throw new RangeError('请只写要增删或移动的摆设，其他摆设会保持原样。');
    }
    if (g.wall === '墙体' && !g.verb && !g.count && !g.after && !g.direction && !g.angle &&
        /^\s*(?:再|更|有点|稍微|改|要|破旧|风化|斑驳|老旧|翻新|潮湿|淋湿|做旧)/.test(text.slice(previousEnd))) {
      return phrase;
    }
    const amount = g.count === undefined ? 1 : readNumber(g.count);
    if (!Number.isInteger(amount) || amount < 1 || amount > MAX_PIECES) throw new RangeError('请输入 1 到 ' + MAX_PIECES + ' 之间的整数件数。');
    const linked = commands.length && /^\s*(?:、|和|跟|以及|，|,|及)\s*$/.test(between);
    const deletes = removes.test(g.verb) || g.after || (!g.verb && linked && commands.at(-1).action === 'remove');
    if (g.angle || g.direction) {
      if (g.verb || g.count || g.all) throw new RangeError('请先选定已有摆设，例如「茶桌向右移动半米」。');
      if (g.angle) {
        const sign = /^(顺时针|向右|往右|右)$/.test(g.turn) ? -1 : 1;
        const angle = sign * readNumber(g.angle);
        if (Math.abs(angle) > 360) throw new RangeError('单次旋转不能超过 360 度。');
        commands.push({ action: 'rotate', kind, angle });
      } else {
        const meters = g.step ? .5 : readMeters(g.distance, g.unit, g.half);
        if (!(meters > 0)) throw new RangeError('请用正数描述移动距离。');
        commands.push({ action: 'move', kind, axis: /左|右/.test(g.direction) ? 'x' : 'y',
          shift: /左|前/.test(g.direction) ? -meters : meters });
      }
    } else if (deletes) {
      commands.push({ action: 'remove', kind, amount, all: Boolean(g.all || g.verb === '清空' || (g.verb === '不要' && !g.count)) });
    } else {
      const after = text.slice(previousEnd);
      if (/^\s*(?:移|挪|转|旋转|向|往|朝|靠|放到|放在|摆到|摆在|换成|的位置|改成)/.test(after) ||
          /(?:左边|右边|左侧|右侧|前面|后面|两边|两侧|旁边|各|移动|移到|不加|别加|不要加|不用加|别放|不要放|别放置|保留|第)\s*$/.test(between)) {
        throw new RangeError('小件会自动选位。可以先添加，再说「茶桌向右移动半米」或「茶桌旋转 90 度」。');
      }
      const ensure = /^(带上|带|配上|配|有)$/.test(g.verb) || (!g.verb && linked && commands.at(-1).action === 'ensure');
      commands.push({ action: ensure ? 'ensure' : 'add', kind, amount });
    }
    return '，';
  });
  return { commands, remainder };
}

export function editPieces(spec, commands) {
  let next = spec;
  for (const { action, kind, amount, all, angle, axis, shift } of commands) {
    if (action === 'restore') {
      next = { ...next };
      delete next.pieces;
    } else if (action === 'clear') {
      next = { ...next, pieces: [] };
    } else if (action === 'add' || action === 'ensure') {
      const have = action === 'ensure' ? furnishings(next).filter(item => item.kind === kind).length : 0;
      for (let i = have; i < amount; i++) next = addPiece(next, kind);
    } else {
      const pieces = [...furnishings(next)];
      const indices = pieces.map((item, i) => item.kind === kind ? i : -1).filter(i => i >= 0);
      const index = indices.at(-1);
      if (action === 'remove') {
        if (!all && indices.length < amount) throw new RangeError('场景中只有 ' + indices.length + ' 件' + PIECES[kind] + '，请核对数量。');
        for (const i of (all ? indices : indices.slice(-amount)).reverse()) pieces.splice(i, 1);
      } else {
        if (index === undefined) throw new RangeError('场景里没有' + PIECES[kind] + '，请先添加。');
        const item = { ...pieces[index] };
        if (action === 'rotate') item.angle = (item.angle + angle) % 360;
        else item[axis] = Number((item[axis] + shift).toFixed(3));
        pieces[index] = item;
      }
      next = { ...next, pieces: validatePieces(pieces) };
    }
  }
  return next;
}
