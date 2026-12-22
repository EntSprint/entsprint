const groups = {
  'red-panda': [/панд|panda/i, 'Мэй Шифу Рыжуля Огонёк Искра Искорка Рыжик Рябинка Янтарь Пушинка Корица Плюша'],
  hippo: [/бегемот|гиппопотам|hippo/i, 'Глория Мото-Мото Бегемотик Добрыня Тимофей Тиша Пузырь Кувшинка Бублик Гром Плеск Богатырь'],
  rabbit: [/заяц|зайч|зайк|кролик|rabbit|bunny/i, 'Крош Степашка Ушастик Косой Прыгун Прыг-Скок Снежок Беляк Пушок Морковка'],
  bear: [/медве|мишк|bear/i, 'Умка Винни-Пух Балу Мишутка Потапыч Топтыгин Бурый Косолапыч Мёдик Топтыжка'],
  cat: [/кошк|кот[аёик]|кот$|cat\b|kitten/i, 'Матроскин Леопольд Гав Коржик Карамелька Компот Мурзик Барсик Мурка Пушистик'],
  raccoon: [/енот|raccoon/i, 'Крошка_Енот Енотик Ракета Полоскун Полосатик Шустрик Хитрюга Хвостик Проша Чистюля Ловкач'],
  fox: [/лис[аёеиу]|fox/i, 'Лисёнок Патрикеевна Алиса Огнёвка Хитринка Злата'],
  wolf: [/волк|волч|wolf/i, 'Серый Волчок Балто Клык Буран Север'],
  owl: [/сов[аёеу]|филин|owl/i, 'Совунья Сова Филя Соня Мудрец Луна'],
  monkey: [/обезьян|мартыш|monkey/i, 'Чичи Мартышка Анфиса Бананчик Непоседа Прыгун'],
  leopard: [/леопард|барс|leopard/i, 'Тай-Лун Снежок Пятнышко Барс Гранит Вихрь']
};

export const nameHint = 'До 28 символов. Только русские буквы, пробел и дефис.';
export function validName(name) {
  return typeof name === 'string' && name.length <= 28 && /^[А-Яа-яЁё]+(?:[ -][А-Яа-яЁё]+)*$/u.test(name);
}

export function availableNames(species, prompt, used) {
  const group = Object.hasOwn(groups,species) ? groups[species] : Object.values(groups).find(([pattern])=>pattern.test(prompt));
  const names = group?.[1] || 'Дружок Счастливчик Смешинка Звёздочка Лучик Мечтатель Умник Забава';
  const key = name => name.trim().toLowerCase().replaceAll('ё','е');
  const taken = new Set(used.map(key));
  return names.split(' ').map(n=>n.replaceAll('_',' ')).filter(name=>!taken.has(key(name)));
}
