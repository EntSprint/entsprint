export const SIZE = 2048;
export const FLOOR = 1920;
export const POSES = {
  idle: 'Обычное', correct: 'Правильный ответ', wrong: 'Неправильный ответ', finish: 'Завершение теста'
};

export const CHARACTERS = {
  monkey: { name: 'Абу', anatomy: 'a springy original monkey with a warm heart-shaped muzzle and an expressive curled tail', points: [[1024,925],[756,982],[1286,962],[650,1250],[1415,1165],[892,1430],[1175,1448],[838,1785],[1260,1785],[792,1400]] },
  fox: { name: 'Ник', anatomy: 'an original fox with angular ears, orange fur, weight on the rear leg and a broad sideways tail', points: [[1085,865],[825,938],[1330,976],[770,1308],[1430,1280],[943,1420],[1215,1432],[918,1780],[1285,1780],[1230,1445]] },
  wolf: { name: 'Акела', anatomy: 'an original wolf with a grey forelock, blue eyes, broad shoulders, planted feet and a low tail', points: [[1000,882],[681,955],[1365,955],[585,1330],[1470,1330],[865,1410],[1190,1410],[805,1780],[1270,1780],[1295,1450]] },
  leopard: { name: 'Диего', anatomy: 'an original leopard with pale rosettes, a forward athletic lean, offset feet and a long spotted tail', points: [[942,858],[660,963],[1260,1005],[505,1235],[1355,1340],[848,1425],[1135,1440],[730,1790],[1310,1768],[1250,1460]] },
  owl: { name: 'Букля', anatomy: 'an original owl with a cream facial disk, round amber eyes, feathered wings, talons and short tail feathers', points: [[1025,900],[680,1100],[1370,1100],[520,1390],[1510,1390],[895,1525],[1155,1525],[860,1810],[1190,1810],[1024,1550]] }
};

export const GROUPS = {
  base: 'Анатомия', face: 'Мимика', outfit: 'Верх', pants: 'Штаны', shoes: 'Обувь', accessory: 'Аксессуары'
};

export function slots(character, group) {
  const owl = character === 'owl';
  const limbs = owl ? ['wing-left', 'wing-right'] : ['arm-left', 'arm-right'];
  const [neck, left, right, wristL, wristR, hipL, hipR, footL, footR, tail] = CHARACTERS[character].points;
  const template = (id, name, pivot, parent, z) => ({ id, name, pivot, parent, z });
  switch (group) {
    case 'base': return [
      template('tail', owl ? 'Хвостовые перья' : 'Хвост', tail, 'torso', 5),
      template('leg-left', 'Левая нога', hipL, 'torso', 10),
      template('leg-right', 'Правая нога', hipR, 'torso', 11),
      template('foot-left', owl ? 'Левые когти' : 'Левая ступня', footL, 'leg-left', 12),
      template('foot-right', owl ? 'Правые когти' : 'Правая ступня', footR, 'leg-right', 13),
      template('torso', 'Торс', neck, '', 20),
      template(limbs[0], owl ? 'Левое крыло' : 'Левая рука', left, 'torso', 30),
      template(limbs[1], owl ? 'Правое крыло' : 'Правая рука', right, 'torso', 31),
      ...owl ? [] : [
        template('hand-left', 'Левая кисть', wristL, limbs[0], 60),
        template('hand-right', 'Правая кисть', wristR, limbs[1], 61)
      ],
      template('head', 'Голова', neck, 'torso', 70)
    ];
    case 'face': return [template('face', 'Мимика', neck, 'head', 75)];
    case 'outfit': return [
      template('top', 'Верх, корпус', neck, 'torso', 45),
      ...owl ? [
        template('wing-cuff-left', 'Левая отделка крыла', left, limbs[0], 50),
        template('wing-cuff-right', 'Правая отделка крыла', right, limbs[1], 51)
      ] : [
        template('sleeve-left', 'Левый рукав', left, limbs[0], 50),
        template('sleeve-right', 'Правый рукав', right, limbs[1], 51)
      ]
    ];
    case 'pants': return [template('pants', 'Пояс и штанины', hipL, 'torso', 35)];
    case 'shoes': return [
      template('shoe-left', 'Левая обувь', footL, 'foot-left', 40),
      template('shoe-right', 'Правая обувь', footR, 'foot-right', 41)
    ];
    case 'accessory': return [template('accessory', 'Аксессуар', neck, 'head', 80)];
    default: return [];
  }
}

export function layerKey(layer) {
  return [layer.character, layer.group, layer.item, layer.pose, layer.id].join('/');
}

export function resolveLayers(layers, character, pose, wardrobe) {
  const resolved = new Map();
  for (const scope of ['all', pose]) {
    for (const layer of layers) {
      if (layer.character === character && layer.pose === scope &&
          (['base', 'face'].includes(layer.group) || wardrobe[layer.group] === layer.item)) {
        resolved.set(layer.id, layer);
      }
    }
  }
  return [...resolved.values()].sort((a, b) => a.z - b.z || a.id.localeCompare(b.id));
}

export function layerMatrices(layers) {
  const byId = new Map(layers.map(layer => [layer.id, layer]));
  const matrices = new Map();
  function resolve(layer, ancestors = new Set()) {
    if (matrices.has(layer.id)) return matrices.get(layer.id);
    if (ancestors.has(layer.id)) throw Error('Цикл точек крепления');
    const parent = byId.get(layer.parent);
    const [px, py] = layer.pivot;
    const [ax, ay] = layer.anchor;
    const radians = layer.rotation * Math.PI / 180;
    const c = Math.cos(radians) * layer.scale;
    const s = Math.sin(radians) * layer.scale;
    const local = [c, s, -s, c, ax + layer.x - c * px + s * py, ay + layer.y - s * px - c * py];
    let matrix = local;
    if (parent) {
      const [a, b, d, e, x, y] = resolve(parent, new Set([...ancestors, layer.id]));
      matrix = [a*c+d*s, b*c+e*s, -a*s+d*c, -b*s+e*c,
        a*local[4]+d*local[5]+x, b*local[4]+e*local[5]+y];
    }
    matrices.set(layer.id, matrix);
    return matrix;
  }
  for (const layer of layers) resolve(layer);
  return matrices;
}

export function requiredLayerIds(character, wardrobe) {
  return Object.keys(GROUPS).filter(group => ['base', 'face'].includes(group) || wardrobe[group] && wardrobe[group] !== 'none')
    .flatMap(group => slots(character, group).map(slot => slot.id));
}

export function assertAttachments(layers, character) {
  const edges = new Map();
  for (const layer of layers) {
    if (layer.character !== character || !layer.parent) continue;
    if (!edges.has(layer.id)) edges.set(layer.id, new Set());
    edges.get(layer.id).add(layer.parent);
  }
  const checked = new Set();
  function visit(id, trail) {
    if (checked.has(id)) return;
    if (trail.has(id)) throw Error('Цикл точек крепления');
    for (const parent of edges.get(id) || []) visit(parent, new Set([...trail, id]));
    checked.add(id);
  }
  for (const id of edges.keys()) visit(id, new Set());
}

export function assertLayer(layer, catalog) {
  const { character, group, item, pose, id, parent, pivot, anchor, x, y, scale, rotation, z, visible, asset } = layer;
  const point = value => Array.isArray(value) && value.length === 2 && value.every(n => Number.isFinite(n) && n >= 0 && n <= SIZE);
  if (!Object.hasOwn(CHARACTERS, character) || !Object.hasOwn(GROUPS, group) ||
      (['base', 'face'].includes(group) ? item !== '' : !Object.hasOwn(catalog[group], item) || item === 'none') ||
      (pose !== 'all' && !Object.hasOwn(POSES, pose)) || (group === 'face' && pose === 'all') ||
      !slots(character, group).some(slot => slot.id === id) ||
      typeof parent !== 'string' || (parent && !Object.keys(GROUPS).some(kind => slots(character, kind).some(slot => slot.id === parent))) ||
      !point(pivot) || !point(anchor) || ![x, y, scale, rotation].every(Number.isFinite) ||
      Math.abs(x) > SIZE || Math.abs(y) > SIZE || scale < 0.05 || scale > 8 || Math.abs(rotation) > 360 ||
      !Number.isInteger(z) || Math.abs(z) > 999 || typeof visible !== 'boolean' || !/^[a-f0-9-]{36}$/.test(asset)) {
    throw Error('Некорректная регистрация слоя');
  }
}
