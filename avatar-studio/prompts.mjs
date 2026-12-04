import { CHARACTERS, POSES, slots } from './model.mjs';

const gestures = {
  monkey: ['a small raised fist and brighter eyes', 'a gently open palm and a tilted head', 'two raised hands and a joyful expression'],
  fox: ['a compact confident gesture and a wink', 'a lifted eyebrow and lowered tail', 'a broad one-paw sweep'],
  wolf: ['a deliberate nod and warm eyes', 'a low open paw and a supportive expression', 'a lifted chest and a steady gaze'],
  leopard: ['a brief forward paw gesture and focused eyes', 'lower shoulders and softened eyes', 'a balanced victory stance'],
  owl: ['a brief wing flick and bright eyes', 'a head tilt and a soft blink', 'two opened wings and a delighted face']
};
const treatments = {
  hoodie_blue: 'a navy hoodie, cyan edge accents, front pouch and ribbed cuffs',
  jeans_blue: 'blue straight-leg denim trousers with restrained seam highlights',
  sneakers_white: 'white low-top sneakers with cool blue trim and an opaque sole'
};
const moment = { idle: 'neutral and attentive', correct: 'pleased and focused', wrong: 'supportive and reflective', finish: 'proud and joyful' };

export function makePrompt({ character, pose, scope, group, item, slot, catalog }) {
  const body = CHARACTERS[character];
  const part = slots(character, group).find(candidate => candidate.id === slot);
  const [x, y] = part?.pivot || [1024, 925];
  const fit = item ? treatments[item] || `${item.replaceAll('_', ' ')} with a coherent GradeUp finish` : '';
  const registration = 'Use the identical 1:1 full canvas, camera and pixel footprint as the reference. Output a 2048 x 2048 PNG, 8-bit RGBA with true transparency, a shared floor line at y=1920 and at least 64px of safe margin. Use clean dark organic outlines and restrained cel shading. No text, logos, backdrop, lighting effects or cast shadow. Keep the design original and avoid recognizable franchise details.';
  let request;
  let reference;
  let acceptance;
  let name = slot + '.png';
  if (group === 'base' && !part) {
    const gesture = gestures[character][Object.keys(POSES).indexOf(pose) - 1];
    request = `Draw ${body.anatomy}, in an original GradeUp style. ${gesture ? 'Use ' + gesture + ' and preserve the neutral master proportions, camera and floor contact.' : 'Keep the approved neutral silhouette and proportions if supplied.'} Use view from the front with a subtle three-quarter turn, separated limbs, no clothes or accessories, a visible neck line, clear wrists and complete feet. Keep all anatomy visible.`;
    reference = gesture ? 'Утверждённый нейтральный мастер тела.' : 'Собственный или разрешённый нейтральный эскиз. Для Абу после проверки прав можно использовать согласованный эскиз силуэта.';
    acceptance = 'Цельный референс позы, видны все части и линия пола. Затем разложите изменившиеся части по отдельным PNG на том же холсте.';
    name = 'body-reference.png';
  } else if (group === 'base') {
    const gesture = gestures[character][Object.keys(POSES).indexOf(pose) - 1];
    request = `For ${body.anatomy}, isolate only the ${slot.replaceAll('-', ' ')} as a registered cutout. ${gesture ? 'For this reaction use ' + gesture + ' only where relevant to this part.' : 'Keep the approved neutral stance.'} Keep the adjacent joint covered by a natural overlap. Leave all other anatomy transparent. Start from the authored pose reference rather than inventing a new silhouette.`;
    reference = 'Утверждённый цельный референс этой позы и нейтральный мастер для сверки пропорций.';
    acceptance = 'Одна часть тела с запасом под стык, остальные части прозрачны. Проверить совмещение с соседними слоями.';
  } else if (group === 'face') {
    request = `For ${body.anatomy}, create only a ${moment[pose]} facial expression overlay: eyes, eyebrows and mouth with the necessary local fur-colored patches to cover the neutral features. Keep the head position, ears, muzzle silhouette and fur markings fixed. Match the exact eyelid and muzzle geometry in the approved reaction pose. All pixels outside the local face features must be transparent.`;
    reference = 'Зарегистрированный чистый слой головы в этой позе, без старой мимики или с зонами, которые новый слой полностью закрывает.';
    acceptance = 'Выражение читается, под ним не видны прежние глаза и рот. Уши, контур головы и пятна совпадают с мастером.';
  } else {
    const fitDetails = {
      outfit: character === 'owl'
        ? 'Shape the body cut around the wings and preserve feather overlap. Keep the facial disk clear.'
        : 'Align the neckline below the chin and cuffs behind the hands. Preserve shoulder overlap.',
      pants: 'Match waist and both leg silhouettes, keep the tail opening clear and leave overlap at the shoe cuffs.',
      shoes: 'Cover the entire matching foot or talon without changing the foot angle or floor contact. Leave at least 20px under a trouser cuff where they meet.',
      accessory: 'Fit the accessory around the ears and facial features without moving them. Preserve the full shape of the head and all attachment contact points.'
    };
    request = `Design ${fit} fitted to ${body.anatomy}. Output only the ${slot.replaceAll('-', ' ')} layer in the exact approved ${pose} pose. ${fitDetails[group]} The body and every other piece remain fully transparent. Preserve the same design, seams and fabric across poses and characters; tailor the profile to this anatomy.`;
    reference = 'Зарегистрированный мастер персонажа в выбранной позе. Для повторной посадки также используйте утверждённый вид предмета как ориентир по цвету и деталям.';
    acceptance = 'Гардероб совпадает с выбранным item ID. Рисунок ткани сохраняется. Проверить стыки на светлом и тёмном фоне при 200%.';
  }
  const file = `.private/avatar-studio/sources/${character}/${scope}/${item ? item + '/' : group + '/'}${name}`;
  const anchor = part ? ` Keep the registered attachment near x=${x}, y=${y} when it matches the supplied master; follow the reference if it differs.` : '';
  return { text: request + ' ' + registration + anchor, reference, acceptance, file, item: catalog[group]?.[item]?.name };
}
