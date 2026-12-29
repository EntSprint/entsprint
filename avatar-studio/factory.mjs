import {availableNames, validName, nameHint} from './factory-names.mjs';
import {intent} from './factory-intent.mjs';
import { draw, fps, frameCount } from './factory-wild-motion.mjs';

const $ = id => document.getElementById(id);
const collection = location.pathname.match(/^\/(projects|archive)\//)?.[0].slice(0,-1) || '';
if (location.hostname.endsWith('.ts.net')) {
  $('studioLink').href = '/studio';
  $('collections').hidden = false;
  $('workspacePicker').value = collection;
  $('workspacePicker').onchange = () => location.assign($('workspacePicker').value + '/factory.html#/characters');
}

function filterActors() {
  const query = $('findActor').value.trim().toLowerCase();
  const status = $('visibility').value;
  const cards = $('portraits').children;
  let count = 0;
  for (const card of cards) {
    card.hidden = (status !== 'all' && card.dataset.status !== status) ||
      !(card.textContent + ' ' + card.title).toLowerCase().includes(query);
    if (!card.hidden) count++;
  }
  $('resultCount').textContent = count ? 'Показано ' + count + ' из ' + cards.length : 'Ничего не найдено';
}
$('findActor').oninput = $('visibility').onchange = filterActors;

const node = (tag, text, parent) => {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  parent.append(element);
  return element;
};
const button = (parent, text, callback) => {
  const el = node('button', text, parent);
  el.type = 'button';
  el.onclick = callback;
  return el;
};
const pressed = (el, value) => el.setAttribute('aria-pressed', String(value));
const portrait = {
  abu: ['Абу', 'idle'], nick: ['Ник', 'fox'], akela: ['Акела', 'wolf'],
  diego: ['Диего', 'leopard'], buklya: ['Букля', 'owl']
};
const motions = {
  idle: 'Покой', wave: 'Приветствие', correct: 'Верный ответ', wrong: 'Поддержка',
  streak: 'Серия ответов', reward: 'Награда', shock: 'Разряд', super: 'Суперреакция',
  finish: 'Финиш', think: 'Размышление', blink: 'Моргание', dance: 'Танец', nod: 'Кивок', jump: 'Прыжок'
};
const names = {
  head: 'Голова', torso: 'Корпус', ear: 'Ухо', muzzle: 'Мордочка', tail: 'Хвост', face: 'Лицо', arm: 'Рука',
  hand: 'Кисть', leg: 'Нога', foot: 'Стопа', wing: 'Крыло'
};
function label(id) {
  if (id.startsWith('face-')) return ({'face-blink':'Веки','face-smile':'Румянец','face-laugh':'Улыбка'})[id] || 'Мимика';
  const [part, side] = id.split('-');
  return (names[part] || id) + (side === 'left' ? ' слева' : side === 'right' ? ' справа' : '');
}
const statuses = {
  queued: 'В очереди', running: 'В работе', waiting:'Ожидание', paused: 'На паузе', cancelled: 'Отменено',
  review: 'На просмотре', failed: 'Ошибка', blocked: 'Требует исправления',
  published: 'Опубликовано локально', archived: 'В архиве'
};
const samples = [
  $('prompt').value, 'Пять вариантов кроссовок', 'Зимняя коллекция',
  'Собрать эмоции и движения', 'Завершить всех персонажей', 'Создай красную панду', 'Десять вариантов худи', 'Летняя коллекция', 'Коллекция аксессуаров', 'Создай бегемота'
];
let targets = ['abu'], state, job, actor, images, request = 0, busy = false;
let edits, undo, redo, outfit, currentTime = 0, playing = false, visible = false;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scene = $('scene');
const context = scene.getContext('2d');
const showError = message => {
  $('error').hidden = !message;
  $('error').textContent = message || '';
};
function source(id) { return '/reference/' + portrait[id][1] + '.webp'; }
function selectTargets(ids) {
  targets = ids;
  const custom = ids.includes('custom');
  $('engine').hidden = !custom || $('choices').hidden;
  if (custom) $('purpose').value = 'character';
  else if ($('purpose').value === 'character') clearImages();
  updateEstimate();
  pressed($('custom'), custom);
  pressed($('all'), ids.length === 5);
  for (const el of $('targets').children) pressed(el, ids.includes(el.dataset.id));
  if (!job && !custom) {
    $('title').textContent = $('reference').alt = portrait[ids[0]][0];
    $('reference').src = source(ids[0]);
  }
}
for (const [id, [name]] of Object.entries(portrait)) {
  const el = button($('targets'), name, () => {
    const next = targets.filter(item => item !== 'custom' && item !== id);
    if (!targets.includes(id) || !next.length) next.push(id);
    selectTargets(next);
  });
  el.dataset.id = id;
  const img = new Image();
  img.alt = '';
  img.src = source(id);
  el.prepend(img);
}
function updateEstimate() {
  const mode = $('generator').value;
  const cloud = state?.cloud && targets.includes('custom');
  const count = $('image').files.length;
  if ($('choices').hidden) { $('estimate').textContent = 'Локальная примерка без генерации персонажа.'; return; }
  $('estimate').textContent = cloud && mode === 'cloud'
    ? 'Cloudflare получит описание' + (count ? ' и выбранные изображения.' : '.') + ' Используйте только графику без личных данных.'
    : cloud && mode === 'auto' && !count
      ? 'Для генерации описание может быть передано в Cloudflare. Не указывайте личные данные.'
      : 'Локальная обработка на этом компьютере.';
}
function clearImages() {
  $('image').value = '';
  for (const img of $('thumbnails').querySelectorAll('img')) URL.revokeObjectURL(img.src);
  $('thumbnails').replaceChildren();
  updateEstimate();
}
$('generator').onchange = updateEstimate;
$('purpose').onchange = () => {
  if ($('purpose').value === 'palette' && targets.includes('custom')) selectTargets(['abu']);
  if ($('purpose').value === 'character' && $('image').files.length) selectTargets(['custom']);
};
function validate(files) {
  if (files.length > 3) return 'Выберите до трёх референсов.';
  if (files.some(f => f.size > 12*1024*1024 || !['image/png','image/webp','image/jpeg'].includes(f.type)))
    return 'Выберите PNG, JPEG или WebP до 12 МБ.';
}
$('image').onchange = () => {
  const files = [...$('image').files];
  const error = validate(files);
  showError(error);
  if (error || !files.length) return clearImages();
  if ($('purpose').value === 'character') selectTargets(['custom']);
  for (const img of $('thumbnails').querySelectorAll('img')) URL.revokeObjectURL(img.src);
  $('thumbnails').replaceChildren();
  for (const file of files) {
    const img = node('img', null, $('thumbnails'));
    img.src = URL.createObjectURL(file);
    img.alt = file.name;
  }
  button($('thumbnails'), 'Убрать', clearImages);
  updateEstimate();
};
selectTargets(targets);
$('all').onclick = () => selectTargets(Object.keys(portrait));
$('custom').onclick = () => selectTargets(['custom']);
$('example').onchange = () => {
  const i = $('example').selectedIndex;
  $('prompt').value = samples[i];
  if (i === 5 || i === 9) selectTargets(['custom']);
  else if (i === 2 || i === 4 || i >= 7) selectTargets(Object.keys(portrait));
  else if (targets.includes('custom')) selectTargets(['abu']);
};
$('prompt').oninput = () => {
  const str = $('prompt').value.toLowerCase();
  if ($('image').files.length && $('purpose').value === 'character') return;
  if (/цвета по референсу/.test(str)) $('purpose').value = 'palette';
  if (/нов(ого|ый) персонаж|бегемот|гиппопотам|hippo|панд|котён|котен|енот|зайч|заяц|медве|мишк|кролик/.test(str)) selectTargets(['custom']);
  else if (/всех|всем персонаж/.test(str)) selectTargets(Object.keys(portrait));
  else {
    const match = intent(str).targets;
    if (match.length) selectTargets(match);
  }
};

async function api(path, body) {
  const response = await fetch(collection + '/factory/' + path, body && {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Factory': state.token },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok || result.error) throw Error(result.error || 'Ошибка сервера. Обновите очередь.');
  return result;
}
async function submit(path, body) {
  if (busy || (path !== 'edit' && !canLeave())) return;
  busy = true;
  ++generation;
  $('submit').disabled = true;
  $('actorName').disabled = $('randomName').disabled = true;
  $('approve').disabled = true;
  $('stop').disabled = true;
  const actionButton = $(path === 'create' ? 'submit' : path === 'edit' ? 'version' : path);
  const label = actionButton?.textContent;
  if (actionButton) actionButton.textContent = ['approve','rollback'].includes(path) ? 'Проверяем партию...' : 'Сохраняем...';
  showError('');
  try {
    const result = await api(path, body);
    if (path === 'edit') closeEditor();
    await refresh(result.id || body.id, path !== 'control');
    if (result.id && path !== 'control') {
      location.hash = '/queue/' + result.id;
      window.scrollTo(0,0);
    }
  } catch (error) {
    showError(error.message);
  } finally {
    busy = false;
    $('actorName').disabled = $('randomName').disabled = false;
    if (actionButton && (path !== 'approve' || job?.status === 'review')) actionButton.textContent = label;
    $('submit').disabled = $('stop').disabled = !state;
    $('approve').disabled = !images || !$('editor').hidden;
  }
}
$('create').onsubmit = async event => {
  event.preventDefault();
  const body = { prompt: $('prompt').value.trim(), targets, generator: $('generator').value };
  if (!body.prompt) return showError('Введите описание задания.');
  if (mode === 'wardrobe' && $('baseJob').value) {
    return submit('create', {prompt:body.prompt, baseJob:$('baseJob').value, generator:'vector'});
  }
  const files = [...$('image').files];
  const error = validate(files);
  if (error) return showError(error);
  if (!targets.includes('custom')) {
    body.generator = 'auto';
    if (files.length && !/цвета по референсу/i.test(body.prompt)) body.prompt += ' - цвета по референсу';
  }
  if (files.length > 1 && body.generator !== 'cloud')
    return showError('Для нескольких изображений выберите нового персонажа и Cloudflare. Для локальной обработки нужен один файл.');
  if (files.length && ['comfy','vector'].includes(body.generator))
    return showError('Для работы с изображением выберите автоматическую обработку или Cloudflare.');
  try {
    const images = await Promise.all(files.map(file => new Promise((resolve,reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(Error('Не удалось прочитать изображение.'));
      reader.readAsDataURL(file);
    })));
    if (images.length === 1) body.image = images[0];
    if (images.length > 1) body.images = images;
    if (body.targets.includes('custom')) body.creationId = crypto.randomUUID();
    await submit('create', body);
  } catch (e) { showError(e.message); }
};

let generation = 0, previousQueue = '';
async function refresh(id, force = false) {
  const stamp = ++generation;
  try {
    const result = await api('state');
    if (stamp !== generation) return;
    const changed = state?.stopped !== result.stopped;
    state = result;
    $('generator').querySelector('[value=comfy]').disabled = !state.comfy;
    $('generator').querySelector('[value=cloud]').disabled = !state.cloud;
    $('paused').hidden = !state.stopped;
    $('stop').disabled = busy;
    $('backup').hidden = !state.backupError;
    $('backup').textContent = state.backupError || '';
    $('stop').textContent = state.stopped ? 'Продолжить очередь' : 'Приостановить очередь';
    $('submit').disabled = busy;
    updateEstimate();
    const [view, current] = route();
    const selected = state.jobs.find(j => j.id === (id || current || job?.id));
    if (current && !selected && ['queue','characters'].includes(view) && !Object.hasOwn(portrait,current)) {
      location.replace('#/' + view);
    }
    const previewing = ['queue','characters'].includes(view) && current === selected?.id;
    const updating = $('editor').hidden && (changed || JSON.stringify(job) !== JSON.stringify(selected));
    if (selected && (force || (previewing && updating))) {
      await openJob(selected);
    }
    if (stamp !== generation) return;
    const key = JSON.stringify([state.jobs, job?.id, state.active, state.releases]);
    if (previousQueue !== key) {
      previousQueue = key;
      renderShelf();
      renderQueue();
    }
    $('providers').replaceChildren();
    for (const provider of state.providers || [])
      node('p', [provider.name, provider.status, provider.quota].join(' · '), $('providers'));
    if ($('error').textContent.startsWith('Связь потеряна')) showError('');
  } catch (error) {
    showError('Связь потеряна. Проверьте запуск фабрики и обновите очередь. ' + error.message);
  }
}
function renderQueue() {
  const root = $('queue');
  root.replaceChildren();
  if (!state.jobs.length) node('p', 'Пока заданий нет. После запуска здесь появятся ход работы и сохранённые версии.', root);
  for (const entry of state.jobs) {
    const article = node('article', null, root);
    const select = button(article, entry.prompt.slice(0,100), () => {
      location.hash = '/queue/' + entry.id;
    });
    select.setAttribute('aria-current', String(job?.id === entry.id));
    const when = new Date(entry.created).toLocaleString('ru-RU', {dateStyle:'short', timeStyle:'short'});
    node('small', [when, statuses[entry.status], entry.priority && 'Приоритет'].filter(Boolean).join(' · '), select);
    if (entry.error) node('p', entry.error, article).className = 'warning';
    else if (entry.progress && entry.status === 'running') node('small', entry.progress, article);
    const actions = node('div', null, article);
    actions.className = 'row';
    const control = (title, action) => button(actions, title, () => {
      if (action !== 'cancel' || confirm('Отменить задание?')) submit('control', { id: entry.id, action });
    });
    if (['review','published','archived'].includes(entry.status) && entry.actors.some(a=>a.id==='custom'))
      control(entry.hidden ? 'Вернуть в библиотеку' : 'Скрыть из библиотеки', entry.hidden ? 'show' : 'hide');
    if (entry.status === 'queued' && !entry.priority) control('В начало','priority');
    if (entry.status === 'paused') control('Продолжить','resume');
    if (['queued','running','waiting'].includes(entry.status)) control('Пауза','pause');
    if (['queued','running','waiting','paused'].includes(entry.status)) control('Отменить','cancel');
  }
}
$('resumeQueue').onclick = () => submit('control', {action:'startAll'});
$('stop').onclick = () => submit('control', { action: state.stopped ? 'startAll' : 'stopAll' });
$('refresh').onclick = () => { if (canLeave()) refresh(null, true); };
$('recheck').onclick = () => submit('recheck', {id: job.id, digest: job.digest});
function chooseName(name) {
  if (busy) return;
  $('actorName').value = name;
  $('actorName').setCustomValidity('');
}
function offerNames(person) {
  const used = state.jobs.filter(j=>!j.hidden).flatMap(j=>j.actors.map(a=>a.name));
  const choices = availableNames(person.species, job.prompt, [...used,...Object.values(portrait).map(([name])=>name)]);
  $('nameChoices').replaceChildren();
  for (const name of choices.slice(0,3)) button($('nameChoices'), name, () => chooseName(name));
  $('nameHint').textContent = choices.length ? nameHint : 'Все варианты заняты. Введите своё имя. ' + nameHint;
  $('randomName').hidden = !choices.length;
  let remaining = [];
  $('randomName').onclick = () => {
    const current = $('actorName').value.trim().toLowerCase();
    remaining = remaining.filter(name=>name.toLowerCase() !== current);
    if (!remaining.length) remaining = choices.filter(name=>name.toLowerCase() !== current);
    if (remaining.length) chooseName(remaining.splice(Math.floor(Math.random()*remaining.length),1)[0]);
  };
}
$('actorName').oninput = () => $('actorName').setCustomValidity('');
let publishing=false;
$('publishWild').onclick = async () => {
  if (publishing || !job || !actor || !canLeave()) return;
  const input=$('actorName');
  const name=($('naming').hidden ? actor.name : input.value).trim().normalize('NFC');
  input.setCustomValidity(validName(name) ? '' : nameHint);
  if (!input.reportValidity() || !validName(name)) return;
  if (!confirm('Выпустить «'+name+'» на gradeup-ent.me бесплатно для всех? На сайт попадёт один персонаж в базовой одежде.')) return;
  const body={id:job.id,digest:job.digest,name,confirm:actor.species};
  publishing=true;
  $('publishWild').disabled=true;
  $('wildStatus').textContent='Проверяем анимации и отправляем на GitHub. Это займёт несколько минут.';
  try {
    const result=await api('publish',body);
    state.releases[result.species]=result;
  } catch (error) { showError(error.message); }
  finally {
    publishing=false;
    if(job?.id===body.id) showRelease(actor);
  }
};
function showRelease(person){
  const release=state.releases?.[person?.species];
  $('wildRelease').hidden=!state.wildRelease || !/^wild[0-9]+$/.test(person?.species) ||
      !['review','archived','published'].includes(job.status) || !!state.recheck?.includes(job.id);
  $('publishWild').disabled=publishing || !!release || person?.style==='illustrated';
  $('publishWild').hidden=!!release || person?.style==='illustrated';
  $('wildStatus').textContent=release ? release.name+' - отправлен на сайт, GitHub '+(release.sha || '').slice(0,7) :
    publishing ? 'Выполняется публикация' : person?.style!=='illustrated' ? 'Один герой в базовой одежде. Бесплатно для всех учеников.' : 'Цена в GC указана для примерки. Выпуск требует поддержки коллекции на сайте.';
}
$('approve').onclick = () => {
  const body = {id: job.id, digest: job.digest};
  if (!$('naming').hidden) {
    const input = $('actorName');
    body.name = input.value.trim().normalize('NFC');
    input.setCustomValidity(validName(body.name) ? '' : nameHint);
    if (!input.reportValidity()) return;
  }
  submit('approve', body);
};
$('retry').onclick = () => submit('retry', {id: job.id, target: actor?.id});
$('rollback').onclick = () => {
  if (confirm('Вернуть предыдущую локальную версию?')) submit('rollback', {id: state.active});
};
function listed(root, values) {
  $(root).replaceChildren();
  for (const value of values) node('li', value, $(root));
}
async function openJob(next) {
  const selectedId = next.id === job?.id ? actor?.id : null;
  ++request;
  job = next;
  actor = images = null;
  closeEditor();
  $('status').textContent = [state.stopped && job.status === 'queued' && 'Очередь остановлена', statuses[job.status], job.progress, job.error].filter(Boolean).join(' · ');
  $('status').classList.toggle('warning', Boolean(job.error));
  $('title').textContent = 'Партия';
  $('cast').replaceChildren();
  $('contact').hidden = true;
  $('controls').hidden = scene.hidden = $('reference').hidden = true;
  $('stage').hidden = true;
  const cast = job.actors || [];
  showRelease(cast[0]);
  $('summary').textContent = '';
  $('work').hidden = !['running','queued','waiting','paused'].includes(job.status);
  const total = job.targets.length;
  $('progress').max = total;
  $('progress').value = cast.length;
  $('count').textContent = 'Собрано ' + cast.length + ' из ' + total;
  $('log').hidden = !job.events?.length;
  listed('events', (job.events || []).map(e => new Date(e.at).toLocaleTimeString('ru-RU') + ' - ' + e.message));
  for (const a of cast) {
    const b = button($('cast'), a.name, () => { if (canLeave()) openActor(a); });
    b.dataset.id = a.id;
  }
  listed('warnings', cast.flatMap(a => (a.warnings || []).map(w => a.name + ' - ' + w)));
  listed('checks', [...(job.checks || []), ...cast.flatMap(a => a.repairs || [])]);
  $('review').hidden = !['failed','blocked','review','published','archived','cancelled'].includes(job.status);
  const outdated = state.recheck?.includes(job.id);
  $('recheck').hidden = !outdated;
  const naming = !outdated && job.status === 'review' && cast.length === 1 && cast[0].id === 'custom';
  $('naming').hidden = !naming;
  if (naming) offerNames(cast[0]);
  if (naming && $('actorName').dataset.job !== job.id) {
    $('actorName').dataset.job = job.id;
    $('actorName').value = cast[0].name;
    $('actorName').setCustomValidity('');
  }
  $(naming ? 'naming' : 'releaseActions').append($('approve'));
  $('approve').textContent = naming ? 'Опубликовать локально' : 'Одобрить всю партию';
  $('approve').hidden = outdated || job.status !== 'review';
  $('destination').hidden = naming || $('approve').hidden;
  if (outdated) $('status').textContent += ' · Для одобрения и экспорта проверьте копию с новой анимацией.';
  $('approve').disabled = true;
  $('rollback').hidden = state.active !== job.id || !state.previous || !!state.recheck?.includes(state.previous);
  $('retry').hidden = !['failed','blocked','review','cancelled'].includes(job.status);
  $('retry').textContent = cast.length ? 'Пересобрать персонажа' : 'Повторить обработку';
  $('edit').hidden = !['review','published','archived'].includes(job.status);
  $('download').textContent = cast.length === 1 ? 'Скачать персонажа ZIP' : 'Скачать партию';
  $('download').hidden = outdated || $('edit').hidden;
  $('preview').hidden = location.hostname !== '127.0.0.1' || $('download').hidden;
  $('light').hidden = !cast.length;
  if (cast.length) await openActor(cast.find(a => a.id === selectedId) || cast[0]);
}
function file(name, batch = job, person = actor) {
  return collection + '/factory/files/' + [batch.id, person.id, name].map(encodeURIComponent).join('/');
}
async function openActor(a) {
  const seq = ++request;
  closeEditor();
  stopTour();
  actor = a;
  $('frameBack').hidden = $('frameNext').hidden = actor.style !== 'illustrated';
  const requested = intent(job.prompt || "").motion;
  if (requested) $('motion').value = requested;
  const face = actor.layers.filter(l => l.id.startsWith('face')).length;
  const price = state.characterPrices[job.id]?.[job.actors.indexOf(actor)];
  $('summary').textContent = [price == null ? 'Без цены до разметки тела' : 'Персонаж ' + price + ' GC',
    actor.variant && 'Вариант ' + actor.variant, 'Слоёв ' + actor.layers.length, actor.style==='illustrated' ? 'Живая мимика' : 'Слоёв мимики ' + face,
    'Товаров ' + (actor.items?.length || 0), job.model].filter(Boolean).join(' · ');
  images = null;
  $('approve').disabled = true;
  $('title').textContent = actor.name;
  $('stage').hidden = $('controls').hidden = true;
  for (const el of $('cast').children) pressed(el, el.dataset.id === actor.id);
  $('preview').href = collection + '/factory/preview/' + encodeURIComponent(job.id) + '/' + encodeURIComponent(actor.id) + '/';
  $('download').href = collection + '/factory/export/' + encodeURIComponent(job.id);
  $('layers').replaceChildren();
  for (const layer of actor.layers) {
    const link = node('a', label(layer.id), $('layers'));
    link.href = file(layer.src);
    link.download = layer.src;
    const img = new Image();
    img.alt = '';
    img.loading = 'lazy';
    img.src = link.href;
    link.prepend(img);
  }
  outfit = {};
  const items = actor.items || [];
  if (!actor.wild && actor.style !== 'reference') for (const item of items) outfit[item.category] ??= item;
  $('dress').hidden = actor.id !== 'custom' || $('edit').hidden;
  $('dress').href = '#/wardrobe/' + job.id;
  $('shop').hidden = !items.length;
  $('items').replaceChildren();
  const tabs = $('fittingTabs');
  tabs.hidden = !actor.wild?.costume || items.some(i => i.category === 'accessory');
  const select = kind => {
    for (const tab of tabs.querySelectorAll('[data-kind]')) pressed(tab, tab.dataset.kind === kind);
    [...$('items').children].forEach((el,i) => el.hidden = items[i].category !== kind);
  };
  tabs.onclick = event => {
    if (event.target.dataset.kind) select(event.target.dataset.kind);
  };
  $('resetLook').onclick = () => {
    outfit = {};
    for (const el of $('items').children) pressed(el,false);
    paint();
    renderPoses();
  };
  for (const item of items) {
    const b = button($('items'), null, () => {
      outfit[item.category] = outfit[item.category] === item ? null : item;
      for (const [i, el] of [...$('items').children].entries()) pressed(el, outfit[items[i].category] === items[i]);
      paint();
      renderPoses();
    });
    pressed(b, outfit[item.category] === item);
    const img = node('img', null, b);
    img.alt = '';
    img.loading = 'lazy';
    img.src = file(item.layers.find(l=>l.replace && l.parent==='torso')?.src || item.thumb);
    node('strong', item.name, b);
    node('small', item.description, b);
    node('span', (state.prices[item.id] ?? item.price) + ' GC', b);
  }
  if (!tabs.hidden) select('outfit');
  try {
    const loaded = Object.create(null);
    const sources = new Set([...actor.layers, ...items.flatMap(item => item.layers)].map(layer => layer.src));
    await Promise.all([...sources].map(async src => {
      const img = new Image();
      loaded[src] = img;
      img.src = file(src);
      await img.decode();
    }));
    if (seq !== request) return;
    images = loaded;
    edits = structuredClone(actor.edits || {});
    undo = []; redo = [];
    $('joint').replaceChildren();
    for (const layer of actor.layers)
      if (!layer.id.startsWith('face')) $('joint').add(new Option(label(layer.id), layer.id));
    $('stage').hidden = $('controls').hidden = scene.hidden = false;
    $('approve').disabled = false;
    lastPose=transition=null;
    currentTime = reduced.matches ? previewTime($('motion').value) : 0;
    setPlaying(!reduced.matches);
    syncJoint();
    paint();
    renderPoses();
  } catch (error) {
    if (seq === request) showError('Не удалось открыть слои. Обновите очередь. ' + error.message);
  }
}

for (const [id, name] of Object.entries(motions)) $('motion').add(new Option(name,id));
$('sheet').onclick = async () => {
  if (!$('contact').hidden) { $('contact').hidden = true; return; }
  const batch = job;
  $('sheet').disabled = true;
  try {
    const sheet = document.createElement('canvas');
    sheet.width = 1232;
    sheet.height = 94 + batch.actors.length * 278;
    const ctx = sheet.getContext('2d');
    ctx.fillStyle = '#101827';
    ctx.fillRect(0,0,sheet.width,sheet.height);
    const poses = ['idle','correct','wrong','wave'];
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 24px Segoe UI, sans-serif';
    ctx.fillText('GradeUp',32,54);
    ctx.textAlign = 'center';
    poses.forEach((id,i)=>ctx.fillText(motions[id],344+i*250,54));
    const tile = document.createElement('canvas');
    tile.width = tile.height = 264;
    for (const [index,a] of batch.actors.entries()) {
      const items = a.style === 'reference' ? [] : a.items.filter((item,i,all)=>all.findIndex(x=>x.category===item.category)===i);
      const loaded = {};
      for (const layer of a.layers.concat(items.flatMap(i=>i.layers))) {
        if (job !== batch) return;
        const img = loaded[layer.src] = new Image();
        img.src = collection + '/factory/files/'+batch.id+'/'+a.id+'/'+layer.src;
        await img.decode();
      }
      const y = 84 + index*278;
      ctx.fillStyle = index%2 ? '#e4ebfa' : '#f6f8ff';
      ctx.fillRect(0,y,sheet.width,278);
      ctx.fillStyle = '#111827';
      ctx.textAlign = 'left';
      ctx.font = 'bold 28px Segoe UI, sans-serif';
      ctx.fillText(a.name,32,y+116,184);
      ctx.font = '20px Segoe UI, sans-serif';
      ctx.fillText(items[0]?.collection || 'Без комплекта',32,y+150,180);
      ctx.fillText(items.reduce((sum,i)=>sum+(state.prices[i.id] ?? i.price),0)+' GC',32,y+181);
      poses.forEach((pose,i)=>{
        draw(tile.getContext('2d'),a,loaded,pose,pose === 'wave' ? 1.6 : .6,items,a.edits);
        ctx.drawImage(tile,212+250*i,y+7);
      });
    }
    if (job !== batch) return;
    const png = sheet.toDataURL();
    $('contact').querySelector('img').src = png;
    $('contact').querySelector('a').href = png;
    $('contact').hidden = false;
  } catch (err) { showError('Не удалось собрать обзор - '+err.message); }
  finally { $('sheet').disabled = false; }
};
function renderPoses() {
  $('poses').replaceChildren();
  for (const [id,name] of Object.entries(motions)) {
    const el = button($('poses'), name, () => {
      $('motion').value = id;
      $('motion').onchange();
      scene.scrollIntoView({block:'nearest'});
    });
    const thumb = document.createElement('canvas');
    thumb.width = thumb.height = 180;
    draw(thumb.getContext('2d'),actor,images,id,previewTime(id),
      Object.values(outfit).filter(Boolean),edits);
    el.prepend(thumb);
  }
}
let lastPose,transition;
function paint() {
  if (!actor || !images) return;
  if(transition){
    transition.progress=(performance.now()-transition.start)/280;
    if(!playing || transition.progress>=1) transition=null;
  }
  lastPose=draw(context, actor, images, $('motion').value, currentTime, Object.values(outfit).filter(Boolean), edits, transition);
  $('clock').textContent = actor.style === 'illustrated'
    ? (frameIndex()+1) + ' / ' + frameCount : currentTime.toFixed(2) + ' с';
  $('seek').value = currentTime;
  if ($('editor').hidden || !$('bones').checked) return;
  context.save();
  context.setTransform(scene.width / actor.width,0,0,scene.height / actor.height,0,0);
  context.strokeStyle = '#0b0f19';
  context.lineWidth = 4;
  const joints = actor.layers.filter(layer => !layer.id.startsWith('face'));
  for (const layer of joints) {
    const joint = edits[layer.id] || layer;
    const parent = edits[layer.parent] || joints.find(item => item.id === layer.parent);
    if (!parent) continue;
    context.beginPath();
    context.moveTo(joint.px,joint.py);
    context.lineTo(parent.px,parent.py);
    context.strokeStyle = '#93c5fd';
    context.stroke();
  }
  for (const layer of joints) {
    const joint = edits[layer.id] || layer;
    const active = layer.id === $('joint').value;
    context.beginPath();
    context.arc(joint.px, joint.py, active ? 17 : 10, 0, Math.PI*2);
    context.fillStyle = active ? '#ffd285' : '#93c5fd';
    context.fill();
    context.strokeStyle = '#0b0f19';
    context.stroke();
  }
  context.restore();
}
function previewTime(id) {
  if (actor?.style === 'illustrated') {
    if (id === 'blink') return (18+Math.round(Number(actor.species.slice(4))*37%101*.46))/fps;
    return id === 'idle' ? 0 : 2;
  }
  return id === 'wave' ? 1.6 : id === 'blink' ? .55 : .6;
}
let last = 0, frame, tour = false;
function stopTour() {
  tour = false;
  pressed($('tour'), false);
  $('tour').textContent = 'Все движения';
}
$('tour').onclick = () => {
  if (tour) { stopTour(); setPlaying(false); return; }
  tour = true;
  pressed($('tour'), true);
  $('tour').textContent = 'Завершить показ';
  $('motion').selectedIndex = currentTime = 0;
  setPlaying(true);
};
function tick(now) {
  if (!visible || document.hidden || !playing || !images) return;
  if (now-last >= 1000/30) {
    currentTime += Math.min(.1,(now-last)/1000);
    if (currentTime >= 4) {
      if (tour) {
        if ($('motion').selectedIndex + 1 < $('motion').length) {
          $('motion').selectedIndex++;
          currentTime %= 4;
        } else {
          currentTime = 4;
          stopTour();
          setPlaying(false);
        }
      } else if ($('loop').checked) currentTime %= 4;
      else { currentTime = 4; setPlaying(false); }
    }
    last = now;
    paint();
  }
  if (playing) frame = requestAnimationFrame(tick);
}
function setPlaying(value) {
  playing = value;
  $('play').textContent = playing ? 'Пауза' : 'Пуск';
  cancelAnimationFrame(frame);
  if (playing && visible && !document.hidden) {
    if (currentTime === 4) currentTime = 0;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  setPlaying(playing);
}).observe(scene);
document.addEventListener('visibilitychange', () => setPlaying(playing));
reduced.onchange = () => setPlaying(!reduced.matches);
$('play').onclick = () => setPlaying(!playing);
$('motion').onchange = () => {
  transition=lastPose ? {from:lastPose,start:performance.now()} : null;
  stopTour();
  currentTime = reduced.matches ? previewTime($('motion').value) : 0;
  setPlaying(!reduced.matches);
  paint();
};
function frameIndex() { return Math.floor(currentTime*fps+1e-7)%frameCount; }
function stepFrame(delta) {
  stopTour();
  setPlaying(false);
  currentTime = ((frameIndex()+delta+frameCount)%frameCount)/fps;
  paint();
}
$('frameBack').onclick = () => stepFrame(-1);
$('frameNext').onclick = () => stepFrame(1);
$('seek').oninput = () => {
  stopTour();
  currentTime = Number($('seek').value);
  setPlaying(false);
  paint();
};
$('light').onclick = () => pressed($('light'), $('stage').classList.toggle('light'));
$('bones').onchange = paint;

function currentJoint() {
  const id = $('joint').value;
  const layer = actor.layers.find(l => l.id === id);
  return edits[id] || {px:layer.px, py:layer.py, angle:0};
}
function remember() {
  undo.push(structuredClone(edits));
  if (undo.length > 100) undo.shift();
  redo.length = 0;
}
function syncJoint() {
  if (!$('joint').value) return;
  const joint = currentJoint();
  $('px').max = actor.width;
  $('py').max = actor.height;
  $('px').value = joint.px;
  $('py').value = joint.py;
  $('angle').value = joint.angle || 0;
  $('degrees').value = $('angle').value + '°';
  $('undo').disabled = !undo.length;
  $('redo').disabled = !redo.length;
  $('keys').replaceChildren();
  for (const key of joint.frames || []) {
    button($('keys'), key.t.toFixed(2) + ' с · ' + key.angle + '°', () => {
      setPlaying(false);
      currentTime = key.t;
      $('angle').value = key.angle;
      $('degrees').value = key.angle + '°';
      paint();
    });
    button($('keys'), 'Удалить', () => {
      remember();
      joint.frames = joint.frames.filter(k => k !== key);
      if (!joint.frames.length) delete joint.frames;
      syncJoint();
    }).setAttribute('aria-label','Удалить кадр ' + key.t + ' с');
  }
  $('approve').disabled = !$('editor').hidden;
  paint();
  if ($('gallery').open) renderPoses();
}
function updateJoint(change) {
  remember();
  edits[$('joint').value] = { ...currentJoint(), ...change };
  syncJoint();
}
$('joint').onchange = syncJoint;
function canLeave() {
  return $('editor').hidden || !undo.length || confirm('Закрыть без сохранения правок?');
}
function closeEditor() {
  $('editor').hidden = true;
  pressed($('edit'), false);
  scene.classList.remove('adjust');
  if (actor && images) {
    edits = structuredClone(actor.edits || {});
    undo = []; redo = [];
    $('approve').disabled = false;
    paint();
    renderPoses();
  }
}
$('close').onclick = () => {
  if (!canLeave()) return;
  closeEditor();
};
$('edit').onclick = () => {
  stopTour();
  if (!$('editor').hidden) return $('close').click();
  $('editor').hidden = false;
  pressed($('edit'), true);
  scene.classList.add('adjust');
  setPlaying(false);
  syncJoint();
  $('editor').scrollIntoView({block:'nearest'});
};
scene.onclick = event => {
  if ($('editor').hidden || playing) return;
  const rect = scene.getBoundingClientRect();
  updateJoint({px:Math.round((event.clientX-rect.left)/rect.width*actor.width),
    py:Math.round((event.clientY-rect.top)/rect.height*actor.height)});
};
for (const key of ['px','py']) $(key).onchange = () => {
  if ($(key).value && $(key).checkValidity()) updateJoint({ [key]:Number($(key).value) });
  else syncJoint();
};
$('angle').oninput = () => {
  $('degrees').value = $('angle').value + '°';
  setPlaying(false);
};
function addKey() {
  const t = Number(currentTime.toFixed(2));
  const frames = (currentJoint().frames || []).filter(k => k.t !== t);
  frames.push({t, angle:Number($('angle').value)});
  updateJoint({frames:frames.sort((a,b) => a.t-b.t), angle:Number($('angle').value)});
}
$('angle').onchange = () => {
  if (currentJoint().frames?.length) addKey();
  else updateJoint({angle:Number($('angle').value)});
};
$('key').onclick = () => { setPlaying(false); addKey(); };
$('undo').onclick = () => { redo.push(edits); edits = undo.pop(); syncJoint(); };
$('redo').onclick = () => { undo.push(edits); edits = redo.pop(); syncJoint(); };
$('version').onclick = () => submit('edit', {id:job.id, target:actor.id, edits});
$('savePreset').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(edits,null,2)], {type:'application/json'}));
  a.download = actor.id + '-motion.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href),1000);
};
$('preset').onchange = async () => {
  const file = $('preset').files[0];
  if (!file) return;
  try {
    if (file.size > 65536) throw Error();
    const data = JSON.parse(await file.text());
    const allowed = [...$('joint').options].map(o => o.value);
    const valid = (value,min,max) => Number.isFinite(value) && value>=min && value<=max;
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error();
    for (const [id,joint] of Object.entries(data)) {
      if (!allowed.includes(id) || !valid(joint.px,0,actor.width) || !valid(joint.py,0,actor.height)
        || !valid(joint.angle,-45,45)) throw Error();
      if (joint.frames && (!Array.isArray(joint.frames) || joint.frames.some((k,i) =>
        !valid(k.t,0,4) || !valid(k.angle,-45,45) || (i && k.t<=joint.frames[i-1].t)))) throw Error();
    }
    remember();
    edits = data;
    syncJoint();
    showError('');
  } catch {
    showError('Не удалось загрузить пресет. Проверьте формат и совпадение суставов.');
  }
  $('preset').value = '';
};
async function monitor() {
  if (!busy && !document.hidden) await refresh();
  setTimeout(monitor, state?.jobs.some(j => ['running','queued'].includes(j.status)) ? 1200 : 7000);
}
$('gallery').ontoggle = () => { if ($('gallery').open && images) renderPoses(); };
window.addEventListener('beforeunload', event => {
  if (!$('editor').hidden && undo.length) {
    event.preventDefault();
    event.returnValue = '';
  }
});
function route() {
  const [view, id] = location.hash.slice(2).split('/');
  return ['characters','create','wardrobe','queue'].includes(view) ? [view,id] : ['home'];
}

const thumbs = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) {
    thumbs.unobserve(entry.target);
    entry.target.loadPortrait();
  }
});
let pendingOutfit;
function publishedOptions() {
  $('renamePanel').hidden=!state.wildRelease;
  if (!state.wildRelease) return;
  const select=$('publishedActor');
  const previous=select.value;
  select.replaceChildren(...Object.values(state.releases).map(({species,name})=>new Option(name,species)));
  if (state.releases[previous]) select.value=previous;
  else select.onchange();
}
$('publishedActor').onchange=()=>{
  $('publishedName').value=state.releases[$('publishedActor').value].name;
  $('publishedName').setCustomValidity('');
};
$('publishedName').oninput=()=>$('publishedName').setCustomValidity('');
$('renameForm').onsubmit=async event=>{
  event.preventDefault();
  if (publishing) return;
  const id=$('publishedActor').value;
  const previous=state.releases[id].name;
  const input=$('publishedName');
  const name=input.value.trim().normalize('NFC');
  input.setCustomValidity(!validName(name)?nameHint:name===previous?'Введите другое имя':'');
  if (!input.reportValidity() || !confirm('Изменить имя «'+previous+'» на «'+name+'» для всех на gradeup-ent.me?')) return;
  publishing=true;
  $('renameButton').disabled=true;
  $('renameStatus').textContent='Проверяем персонажей и отправляем имя на сайт...';
  try {
    const entry=await api('publish',{rename:true,confirm:id,previous,name});
    state.releases[id]=entry;
    $('renameStatus').textContent='Имя «'+name+'» отправлено в GitHub. Обновление сайта займёт несколько минут.';
    renderShelf();
  } catch(error) { $('renameStatus').textContent=error.message; }
  finally { publishing=false; $('renameButton').disabled=false; }
};
function renderShelf() {
  publishedOptions();
  const selected = $('baseJob').value;
  $('baseJob').length = 1;
  const shelf = $('portraits');
  thumbs.disconnect();
  shelf.replaceChildren();
  function card(id, name, detail, live = true) {
    const link = node('a', null, shelf);
    link.dataset.status = live ? 'live' : 'draft';
    link.href = '#/characters/' + id;
    node('strong', name, link);
    node('small', detail, link);
    return link;
  }
  for (const [id,[name]] of Object.entries(portrait)) {
    const price = state.prices[id === 'abu' ? 'monkey' : portrait[id][1]];
    const title=state.releases?.[id==='abu'?'monkey':portrait[id][1]]?.name || name;
    const link = card(id, title, price ? price + ' GC' : 'Бесплатно');
    const img = new Image();
    img.alt = '';
    img.src = state.sitePoses ? collection + '/factory/thumb/'+id+'.png' : source(id);
    link.prepend(img);
  }
  for (const batch of state.jobs) {
    const person = batch.actors?.find(a => a.id === 'custom');
    if (batch.hidden || !person || !['review','published','archived'].includes(batch.status)) continue;
    $('baseJob').add(new Option(person.name + (person.variant ? ' № ' + person.variant : '') + ' - ' + batch.prompt.slice(0,55), batch.id));
    const released=state.releases?.[person.species];
    const link = card(batch.id, released?.name || person.name, released ? 'Отправлен на сайт' : {review:'На проверке',published:'Одобрен',archived:'Архив'}[batch.status], !!released);
    const price = state.characterPrices[batch.id]?.[batch.actors.indexOf(person)];
    if (price != null) node('small', price + ' GC', link);
    if (person.variant) node('small', '№ ' + person.variant, link);
    link.title = batch.prompt;
    if (state.wildRelease && !batch.parent && !batch.baseJob && person.species==='wild'+person.variant && person.variant<=100) {
      const image=new Image();
      image.alt='';
      image.loading='lazy';
      image.src=collection + '/factory/thumb/'+(person.wild?.costume?'stage-':person.style==='illustrated'?'hd-':'')+String(person.variant).padStart(3,'0')+'.png';
      link.prepend(image);
      continue;
    }
    const c = document.createElement('canvas');
    c.width = c.height = 240;
    link.prepend(c);
    c.loadPortrait = async () => {
      const layers = Object.create(null);
      try {
        await Promise.all(person.layers.map(async ({src}) => {
          const img = new Image();
          img.src = file(src, batch, person);
          layers[src] = img;
          await img.decode();
        }));
        draw(c.getContext('2d'), person, layers, 'idle', 0, [], person.edits || {});
      } catch { c.replaceWith('Открыть образ'); }
    };
    thumbs.observe(c);
  }
  filterActors();
  $('baseJob').value = selected;
  if ($('baseJob').selectedIndex < 0) $('baseJob').selectedIndex = 0;
  if (pendingOutfit) {
    $('baseJob').value = pendingOutfit;
    pendingOutfit = null;
  }
  syncWardrobe();
  $('latest').replaceChildren();
  if (!state.jobs.length) node('p','Здесь появится первое задание.', $('latest'));
  for (const batch of state.jobs.filter(j=>!j.hidden).slice(0,3)) {
    const link = node('a', null, $('latest'));
    link.href = '#/queue/' + batch.id;
    node('span', batch.prompt, link);
    node('small', statuses[batch.status], link);
  }
}

function syncWardrobe() {
  $('wear').hidden = mode !== 'wardrobe' || $('baseJob').options.length === 1;
  const reuse = mode === 'wardrobe' && !!$('baseJob').value;
  $('choices').hidden = $('upload').hidden = reuse;
  $('engine').hidden = reuse || !targets.includes('custom');
  updateEstimate();
}
$('baseJob').onchange = syncWardrobe;

let mode, previousHash = '';
const drafts = new Map();
function taskForm(next) {
  if (mode === next) return;
  if (mode) drafts.set(mode, {text:$('prompt').value, index:$('example').selectedIndex,
    targets, files:[...$('image').files], purpose:$('purpose').value});
  mode = next;
  const draft = drafts.get(mode);
  const custom = mode === 'create';
  $('taskTitle').textContent = custom ? 'Создать персонажа' : 'Гардероб';
  clearImages();
  $('example').selectedIndex = draft?.index ?? (custom ? 5 : 0);
  $('prompt').value = draft?.text ?? samples[$('example').selectedIndex];
  $('purpose').value = draft?.purpose ?? (custom ? 'character' : 'palette');
  selectTargets(draft?.targets ?? [custom ? 'custom' : 'abu']);
  if (draft?.files.length) {
    const transfer = new DataTransfer();
    for (const file of draft.files) transfer.items.add(file);
    $('image').files = transfer.files;
    $('image').onchange();
  }
}

async function navigate() {
  const [view,id] = route();
  const builtIn = view === 'characters' && Object.hasOwn(portrait,id);
  const form = view === 'create' || view === 'wardrobe';
  const detail = view === 'characters' && id && !builtIn;
  if (!$('editor').hidden && id !== job?.id && !canLeave()) {
    history.replaceState(null,'',location.pathname + previousHash);
    return;
  }
  if (!$('editor').hidden && id !== job?.id) closeEditor();
  previousHash = location.hash;
  for (const a of $('dock').children) {
    if (a.hash === '#/' + view) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  }
  $('shelf').hidden = view !== 'home' && !(view === 'characters' && !id);
  $('recent').hidden = view !== 'home';
  $('collection').hidden = !builtIn;
  document.querySelector('main').hidden = !form && !detail && view !== 'queue';
  $('brief').hidden = !form;
  $('history').hidden = view !== 'queue';
  $('rail').hidden = form;
  $('workspace').hidden = form || (view === 'queue' && !id);
  document.body.dataset.view = form ? 'form' : id ? 'detail' : view;
  window.scrollTo(0,0);
  if (form) {
    taskForm(view);
    if (view === 'wardrobe' && id) {
      if (state) $('baseJob').value = id;
      else pendingOutfit = id;
    }
    syncWardrobe();
  }
  if (builtIn) {
    try {
      const {openLibrary} = await import('./factory-library.mjs');
      await openLibrary($('library'),id);
    } catch (e) { showError(e.message); }
  } else if (id && !form && state) {
    const entry = state.jobs.find(j => j.id === id);
    if (!entry) { location.replace('#/queue'); return; }
    if (job?.id !== id || ($('editor').hidden && JSON.stringify(entry) !== JSON.stringify(job))) {
      await openJob(entry);
      renderQueue();
    }
  }
}
window.addEventListener('hashchange', navigate);
navigate();
monitor();
