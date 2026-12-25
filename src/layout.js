// Coordinates are metres in the Sculta ground plane. Positive Y runs into the street.
export const PIECES = Object.freeze({
  stall: '果蔬摊', tea: '茶桌', wall: '花窗院墙', well: '石井',
  drying: '晾晒架', cart: '木推车', grain: '晒粮架', lantern: '灯笼',
});

export const RECIPES = {
  market: '徽州市集', coast: '闽南街市', loess: '陕北窑院', village: '徽州里巷',
  garden: '江南茶亭', tea: '临街茶楼',
};

export const MAX_PIECES = 24;
export function validatePieces(pieces) {
  if (!Array.isArray(pieces) || pieces.length > MAX_PIECES) throw new RangeError('场景最多容纳 24 件摆设。');
  return pieces.map(p => {
    if (!p || typeof p.kind !== 'string' || !Object.hasOwn(PIECES, p.kind)) throw new RangeError('请选择库里的小件。');
    const {kind, x, y, angle = 0} = p;
    if (![x,y,angle].every(Number.isFinite) || Math.max(Math.abs(x),Math.abs(y)) > 60 || Math.abs(angle)>360) throw new RangeError('位置须在原点 60 米内，旋转不超过 360 度。');
    return {kind, x, y, angle};
  });
}

export function lots(spec) {
  const {width, depth, alley} = spec;
  const stride = width + 1.1;
  const coast = alley.market && spec.region === 'minnan';
  const rows = [];
  for (const side of [-1,1]) {
    for (let i=0;i<alley.count;i++) {
      const left = side < 0;
      // Break the street line at the market forecourt and the public well.
      const n = (i + (left ? 0 : 3)) % 5;
      const shop = alley.market && (coast ? !left && i === 1 : left && i === 0);
      const pavilion = coast ? left && i === 0 : !left && i === 1;
      const type = shop ? 'teahouse' : pavilion ? 'pavilion' : 'house';
      const gap = coast && i === 1 ? (left ? 1.84 : 2.48) :
        !i ? (left ? 2.25 : 1.75) : type === 'pavilion' ? 1.12 :
        left && i === 1 ? 1.26 : [1.2,.32,1.68,.65,.42][n];
      const front = side * (alley.width / 2 + .95 + gap);
      const height = type !== 'house' ? 1 : [1.05,.885,1.12,.97,.95][n];
      const sx = [1,.94,1,.89,.96][n];
      const sy = type === 'pavilion' ? 1 : [1,.81,1.06,.92,.84][n];
      const size = type === 'pavilion' ? Math.min(7,width,depth) : depth;
      const y = (i - (alley.count - 1) / 2) * stride + [.13,-.16,.05,-.22,.23][n];
      const span = (type === 'pavilion' ? size : width) * sx;
      // Stagger entrances on opposite sides. Keep custom door and window settings.
      const variant = (i + (left ? 0 : 1)) % 3;
      const door = spec.door === 'center' ? ['center','right','left'][variant] : spec.door;
      const windows = spec.windows === 2 ? [2,3,1][variant] : spec.windows;
      const facade = type === 'house' ? {door, windows} : null;
      const offset = facade ? { left: -1, right: 1, center: 0 }[door] : 0;
      rows.push({side,i,type,y,front, span, facade, doorY:y - side * offset * .23 * span,
        x:front + side * size * sy / 2,
        angle:-side * 90, scale:[sx,sy,height], size, n});
    }
  }
  return rows;
}

export function piece(kind,x,y,angle=0) {
  return { kind, x: +x.toFixed(3), y: +y.toFixed(3), angle };
}

export function defaultsFor(spec) {
  const w = spec.width, f = -spec.depth / 2;
  if (spec.alley) {
    const rows = lots(spec);
    const left = rows[0], right = rows[spec.alley.count];
    const r = spec.alley.width / 2;
    if (spec.alley.market && spec.region === 'minnan') {
      const shop = rows[spec.alley.count + 1];
      return [
        piece('well',-r-1.32,left.y+.98,67),
        piece('cart',r+1.16,right.y+.5,-72),
        piece('stall',-r-1.14,rows[1].y-w*.18,83),
        piece('tea',r+1.45,shop.y+.32,-82),
        piece('lantern',r+.63,shop.y-w*.35),
        piece('grain',-r-1.09,left.y-w*.32,92),
      ];
    }
    const objects = [
      piece('tea', -r-1.37, left.y+.46, 84),
      piece('well', r+1.03, right.y-.85, -96),
      piece('drying', -r-.86, rows[2]?.side === -1 ? rows[2].y+.21 : rows[1].y+w*.24, 90),
      piece('lantern', -r-.47, left.y-w*.41),
    ];
    if (spec.alley.market) {
      objects[1] = piece('stall',r+.99,right.y+.21,-90);
      objects.push(piece('cart',-r-.76,rows[1].y-w*.34,97));
      objects.push(piece('well',r+.92,rows[spec.alley.count+1].y-1.07,-90));
    }
    return objects;
  }
  if (spec.region === 'yaodong') return [
    piece('grain',-w*.31,f-1.18,8), piece('cart',w*.32,f-2,-21),piece('tea',-w*.14,f-2.84,7),
  ];
  if (spec.region === 'pavilion') return [piece('wall',-w*.41,-f+.85,9), piece('lantern',w*.51,f-.48)];
  if (spec.region === 'teahouse') return [piece('tea',-w*.29,f-1.84,8),piece('lantern', w*.43,f-.97)];
  return [];
}

export const furnishings = spec => spec.pieces ?? defaultsFor(spec);
const radii = { stall:1.45, wall:1.85, tea:1.23, well:1.01, drying:1.21, cart:1.14, grain:.92, lantern:.36 };
export function addPiece(spec,kind) {
  const items = furnishings(spec);
  const lane = spec.alley;
  const front = lane ? -lane.count*(spec.width+1.1)/2 : -spec.depth/2;
  const distance = lane ? lane.width/2 + .83 : spec.width*.32;
  const spots = [];
  if (lane) {
    for (const lot of lots(spec)) {
      if (Math.abs(lot.front) - lane.width/2 >= 1.75) {
        spots.push(piece(kind,lot.side*distance,lot.y,lot.angle));
      }
    }
  }
  for (let row=0;row<8;row++) {
    for (const side of [-1,1,0]) {
      spots.push(piece(kind, side*distance,front-(lane ? 1.25 : spec.region === 'yellow-crane' ? 5 : 2.15)-row*2.55));
    }
  }
  const spot = spots.find(p=>items.every(o=>Math.hypot(o.x-p.x,o.y-p.y)>radii[kind]+radii[o.kind]));
  if(!spot) throw new RangeError('可用位置不足，请先移除摆设。');
  return {...spec,pieces:validatePieces([...items,spot])};
}
