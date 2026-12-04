import { SIZE, FLOOR, POSES, CHARACTERS, GROUPS, slots, layerKey, resolveLayers, layerMatrices, assertLayer, assertAttachments } from './model.mjs';
import { initReview } from './review.mjs';

const $ = id => document.getElementById(id);
const catalog = await fetch('/catalog.json').then(response => response.json());
const defaults = { outfit: 'hoodie_blue', pants: 'jeans_blue', shoes: 'sneakers_white', accessory: 'none' };
let project = { character: 'monkey', pose: 'idle', wardrobe: { ...defaults }, layers: [], masters: {} };
let assets = new Map();
let projectEpoch = 0;
let selected = '';
let drag;
let showReference = false;
const history = [];
const future = [];
const art = $('art').getContext('2d');
const overlay = $('overlay').getContext('2d');
const master = $('master-preview').getContext('2d');
const properties = $('properties').elements;
const groups = Object.keys(defaults);
const MAX_PROJECT = 128 * 1024 * 1024;
const MAX_IMAGE = 20 * 1024 * 1024;
const activeLayers = (pose = project.pose) => resolveLayers(project.layers, project.character, pose, project.wardrobe);
const selectedLayer = () => activeLayers().find(layer => layerKey(layer) === selected);
const option = (label, value) => new Option(label, value);

function status(message, error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}

function guarded(action) {
  return async event => {
    try { await action(event); }
    catch (error) { status(error.message, true); }
  };
}

function commit(next) {
  if (JSON.stringify(project) === JSON.stringify(next)) return;
  history.push(project);
  if (history.length > 40) history.shift();
  future.length = 0;
  project = next;
  render();
}

function traverse(from, to) {
  if (!from.length) return;
  to.push(project);
  project = from.pop();
  render();
}

function updateLayer(layer, values) {
  const nextLayer = { ...layer, ...values };
  assertLayer(nextLayer, catalog);
  const next = { ...project, layers: project.layers.map(candidate => layerKey(candidate) === layerKey(layer) ? nextLayer : candidate) };
  assertAttachments(next.layers, next.character);
  commit(next);
}

function drawLayer(ctx, layer, matrix) {
  ctx.setTransform(...matrix);
  ctx.drawImage(assets.get(layer.asset).image, 0, 0);
  ctx.resetTransform();
}

function paint(override) {
  master.clearRect(0, 0, SIZE, SIZE);
  const source = assets.get(project.masters[project.character]);
  if (source && $('show-master').checked) {
    const scale = SIZE / Math.max(source.image.width, source.image.height);
    const width = source.image.width * scale;
    const height = source.image.height * scale;
    master.drawImage(source.image, (SIZE - width) / 2, (SIZE - height) / 2, width, height);
  }
  art.clearRect(0, 0, SIZE, SIZE);
  overlay.clearRect(0, 0, SIZE, SIZE);
  const layers = activeLayers().map(layer => layerKey(layer) === selected && override ? override : layer);
  const matrices = layerMatrices(layers);
  for (const layer of layers) if (layer.visible) drawLayer(art, layer, matrices.get(layer.id));
  const current = layers.find(layer => layerKey(layer) === selected);
  if ($('guides').checked) {
    const unit = SIZE / Math.max(100, $('artboard').clientWidth);
    overlay.strokeStyle = '#93c5fd';
    overlay.lineWidth = unit;
    overlay.setLineDash([6 * unit, 5 * unit]);
    overlay.beginPath();
    overlay.moveTo(0, FLOOR);
    overlay.lineTo(SIZE, FLOOR);
    overlay.stroke();
    overlay.setLineDash([]);
    if (current) {
      const [a, b, c, d, x, y] = matrices.get(current.id);
      const [px, py] = current.pivot;
      const cx = a * px + c * py + x;
      const cy = b * px + d * py + y;
      overlay.lineWidth = 2 * unit;
      overlay.beginPath();
      overlay.arc(cx, cy, 7 * unit, 0, 2 * Math.PI);
      overlay.moveTo(cx - 11 * unit, cy);
      overlay.lineTo(cx + 11 * unit, cy);
      overlay.moveTo(cx, cy - 11 * unit);
      overlay.lineTo(cx, cy + 11 * unit);
      overlay.stroke();
    }
  }
}

function resize() {
  const viewport = $('viewport');
  const inset = 2 * parseFloat(getComputedStyle(viewport).paddingLeft);
  const zoom = $('zoom').value;
  const size = zoom === 'fit' ? Math.max(180, Math.min(viewport.clientWidth, viewport.clientHeight) - inset) : SIZE * +zoom / 100;
  $('artboard').style.width = $('artboard').style.height = `${size}px`;
  paint();
}

function updateImport() {
  const group = $('group').value;
  const previous = $('slot').value;
  $('slot').replaceChildren(...slots(project.character, group).map(slot => option(slot.name, slot.id)));
  if ([...$('slot').options].some(item => item.value === previous)) $('slot').value = previous;
  $('pose-only').disabled = group === 'face';
  if (group === 'face') $('pose-only').checked = true;
  $('upload').disabled = group === 'accessory' && project.wardrobe.accessory === 'none';
}

function updateProperties() {
  const layer = selectedLayer();
  $('properties').hidden = !layer;
  $('selection').textContent = layer ? `${slots(layer.character, layer.group).find(slot => slot.id === layer.id).name} · ${layer.pose === 'all' ? 'Все реакции' : POSES[layer.pose]}` : 'Выберите слой.';
  if (!layer) return;
  const { x, y, scale, rotation, z, pivot, anchor, parent } = layer;
  for (const [field, value] of Object.entries({ x, y, scale, rotation, z, pivotX: pivot[0], pivotY: pivot[1], anchorX: anchor[0], anchorY: anchor[1] })) {
    properties[field].value = value;
  }
  const candidates = Object.keys(GROUPS).flatMap(group => slots(project.character, group));
  properties.parent.replaceChildren(option('Нет', ''), ...candidates.filter(slot => slot.id !== layer.id).map(slot => option(slot.name, slot.id)));
  properties.parent.value = parent;
  $('duplicate').disabled = layer.pose !== 'all';
}

function render() {
  $('undo').disabled = !history.length;
  $('redo').disabled = !future.length;
  $('pose').value = project.pose;
  for (const button of $('characters').children) button.setAttribute('aria-pressed', String(button.dataset.character === project.character));
  for (const group of groups) $(group).value = project.wardrobe[group];
  updateImport();
  const layers = activeLayers();
  const missing = groups.filter(group => project.wardrobe[group] !== 'none' &&
    slots(project.character, group).some(slot => !layers.some(layer => layer.id === slot.id && layer.visible)));
  $('fit-status').textContent = missing.length ? 'Нужна посадка: ' + missing.map(group => GROUPS[group].toLowerCase()).join(', ') : 'Все выбранные слои комплекта видимы.';
  $('layers').replaceChildren(...[...layers].reverse().map(layer => {
    const li = document.createElement('li');
    const name = slots(layer.character, layer.group).find(slot => slot.id === layer.id).name;
    const label = document.createElement('label');
    label.className = 'check';
    const visible = Object.assign(document.createElement('input'), { type: 'checkbox', checked: layer.visible });
    visible.setAttribute('aria-label', 'Видимость: ' + name);
    visible.onchange = guarded(() => updateLayer(layer, { visible: visible.checked }));
    label.append(visible);
    const button = Object.assign(document.createElement('button'), { className: 'select-layer' });
    button.append(name, Object.assign(document.createElement('small'), { textContent: `z ${layer.z} · ${layer.pose === 'all' ? 'Общий' : POSES[layer.pose]}` }));
    button.setAttribute('aria-pressed', String(selected === layerKey(layer)));
    button.onclick = () => {
      selected = layerKey(layer);
      render();
      [...$('layers').querySelectorAll('button')].find(node => node.getAttribute('aria-pressed') === 'true')?.focus();
    };
    li.append(label, button);
    return li;
  }));
  const hasMaster = !!project.masters[project.character];
  const displayReference = showReference && !layers.length && !hasMaster;
  $('show-master-label').hidden = !hasMaster;
  $('master-preview').hidden = !hasMaster;
  $('empty').hidden = !!layers.length || hasMaster;
  $('empty').classList.toggle('on-reference', displayReference);
  $('reference-image').hidden = !displayReference;
  $('reference').textContent = displayReference ? 'Скрыть прежний образ' : 'Показать прежний образ';
  if (displayReference) $('reference-image').src = '/reference/' + (project.character === 'monkey'
    ? project.pose === 'wrong' ? 'encourage' : project.pose
    : project.character) + '.webp';
  updateProperties();
  paint();
  document.dispatchEvent(new Event('studio-render'));
}

async function decodeImage(blob, name, reference = false) {
  if (blob.size > MAX_IMAGE) throw Error('PNG больше 20 МБ.');
  const signature = new Uint8Array(await blob.slice(0, 29).arrayBuffer());
  if (signature[0] !== 137 || String.fromCharCode(...signature.slice(1, 4)) !== 'PNG' || (!reference && (signature[25] !== 6 || signature[24] !== 8))) {
    throw Error('Нужен PNG RGBA с 8 битами на канал.');
  }
  const header = new DataView(signature.buffer);
  const [width, height] = [header.getUint32(16), header.getUint32(20)];
  if (reference && (width > 4096 || height > 4096)) throw Error('Референс должен быть не больше 4096 × 4096.');
  if (!reference && (width !== SIZE || height !== SIZE)) throw Error('Нужен исходный мастер 2048 × 2048.');
  const image = await createImageBitmap(blob);
  if (reference) return { blob, image, name };
  try {
    if (image.width !== SIZE || image.height !== SIZE) throw Error('Нужен исходный мастер 2048 × 2048.');
    const check = new OffscreenCanvas(SIZE, SIZE).getContext('2d');
    check.drawImage(image, 0, 0);
    const { data } = check.getImageData(0, 0, SIZE, SIZE);
    let transparent = false;
    let opaque = false;
    for (let index = 3; index < data.length && !(transparent && opaque); index += 4) {
      transparent ||= data[index] === 0;
      opaque ||= data[index] === 255;
    }
    if (!(transparent && opaque)) throw Error('Нужны прозрачные и полностью непрозрачные пиксели.');
    return { blob, image, name };
  } catch (error) {
    image.close();
    throw error;
  }
}

function asDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function saveProject() {
  const snapshot = project;
  const entries = await Promise.all([...new Set([...snapshot.layers.map(layer => layer.asset), ...Object.values(snapshot.masters)])].map(async id => {
    const asset = assets.get(id);
    return [id, { name: asset.name, png: await asDataUrl(asset.blob) }];
  }));
  const blob = new Blob([JSON.stringify({ format: 'gradeup-avatar-studio', version: 1, ...snapshot, assets: Object.fromEntries(entries) })], { type: 'application/json' });
  if (blob.size > MAX_PROJECT) throw Error('Проект превышает 128 МБ. Уберите лишние слои.');
  download(blob, 'gradeup-avatars.studio.json');
  status('Проект с PNG сохранён в загрузки браузера.');
}

async function openProject(file) {
  if (file.size > MAX_PROJECT) throw Error('Проект превышает 128 МБ.');
  const { format, version, character, pose, wardrobe, layers, masters = {}, assets: files } = JSON.parse(await file.text());
  if (format !== 'gradeup-avatar-studio' || version !== 1 || !Object.hasOwn(CHARACTERS, character) ||
      !Object.hasOwn(POSES, pose) || !Array.isArray(layers) || layers.length > 512 || !files ||
      !wardrobe || !groups.every(group => Object.hasOwn(catalog[group], wardrobe[group])) ||
      !masters || Object.entries(masters).some(([id, asset]) => !Object.hasOwn(CHARACTERS, id) || !/^[a-f0-9-]{36}$/.test(asset)) ||
      new Set(layers.map(layerKey)).size !== layers.length) throw Error('Некорректный проект Avatar Studio.');
  for (const layer of layers) assertLayer(layer, catalog);
  for (const id of Object.keys(CHARACTERS)) assertAttachments(layers, id);
  const imported = new Map();
  try {
    const layerAssets = new Set(layers.map(layer => layer.asset));
    for (const id of new Set([...layerAssets, ...Object.values(masters)])) {
      const record = files[id];
      if (typeof record?.name !== 'string' || !/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(record.png)) throw Error('В проекте отсутствует PNG слоя.');
      const png = Uint8Array.from(atob(record.png.split(',')[1]), char => char.charCodeAt(0));
      imported.set(id, await decodeImage(new Blob([png], { type: 'image/png' }), record.name, !layerAssets.has(id)));
    }
  } catch (error) {
    for (const asset of imported.values()) asset.image.close();
    throw error;
  }
  for (const asset of assets.values()) asset.image.close();
  assets = imported;
  project = { character, pose, wardrobe, layers, masters };
  projectEpoch++;
  history.length = future.length = 0;
  selected = '';
  render();
  status('Проект открыт.');
}

for (const [id, character] of Object.entries(CHARACTERS)) {
  const button = Object.assign(document.createElement('button'), { textContent: character.name });
  button.dataset.character = id;
  button.onclick = () => { selected = ''; commit({ ...project, character: id }); };
  $('characters').append(button);
}
for (const group of groups) {
  const label = document.createElement('label');
  const select = Object.assign(document.createElement('select'), { id: group });
  label.append(GROUPS[group], select);
  select.append(...Object.entries(catalog[group]).map(([id, item]) => option(`${item.name} · ${item.price} GC`, id)));
  select.onchange = guarded(() => {
    const wardrobe = { ...project.wardrobe, [group]: select.value };
    commit({ ...project, wardrobe });
  });
  $('wardrobe').append(label);
}
$('group').append(...Object.entries(GROUPS).map(([id, name]) => option(name, id)));
$('pose').append(...Object.entries(POSES).map(([id, name]) => option(name, id)));
$('group').onchange = () => {
  $('pose-only').checked = $('group').value === 'face';
  updateImport();
};
$('pose').onchange = () => {
  const layer = selectedLayer();
  const next = { ...project, pose: $('pose').value };
  const replacement = layer && resolveLayers(next.layers, next.character, next.pose, next.wardrobe).find(candidate => candidate.id === layer.id);
  if (replacement) selected = layerKey(replacement);
  commit(next);
};
$('background').onchange = () => { $('artboard').className = 'artboard ' + $('background').value; };
$('guides').onchange = () => paint();
$('show-master').onchange = () => paint();
$('zoom').onchange = resize;
$('undo').onclick = () => traverse(history, future);
$('redo').onclick = () => traverse(future, history);
$('reference').onclick = () => { showReference = !showReference; render(); };
$('open').onclick = () => $('project-file').click();
$('save').onclick = guarded(saveProject);
$('project-file').onchange = guarded(async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) await openProject(file);
});
$('import-layer').onsubmit = $('properties').onsubmit = event => event.preventDefault();
$('upload').onclick = () => $('image-file').click();
$('upload-master').onclick = () => $('master-file').click();
$('master-file').onchange = guarded(async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  const character = project.character;
  const asset = await decodeImage(file, file.name, true);
  const id = crypto.randomUUID();
  assets.set(id, asset);
  commit({ ...project, masters: { ...project.masters, [character]: id } });
  status('Референс тела добавлен как подложка.');
});
$('image-file').onchange = guarded(async event => {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) return;
  const group = $('group').value;
  const slot = slots(project.character, group).find(option => option.id === $('slot').value);
  const pose = $('pose-only').checked ? project.pose : 'all';
  const identity = { character: project.character, group, item: project.wardrobe[group] || '', pose, id: slot.id };
  const key = layerKey(identity);
  const previous = project.layers.find(layer => layerKey(layer) === key);
  const id = crypto.randomUUID();
  const layer = { pivot: [...slot.pivot], anchor: [...slot.pivot], parent: slot.parent, z: slot.z,
    visible: true, x: 0, y: 0, rotation: 0, scale: 1, ...previous, ...identity, asset: id };
  assertLayer(layer, catalog);
  const asset = await decodeImage(file, file.name);
  const layers = [...project.layers.filter(layer => layerKey(layer) !== key), layer];
  try { assertAttachments(layers, layer.character); }
  catch (error) { asset.image.close(); throw error; }
  assets.set(id, asset);
  selected = key;
  commit({ ...project, layers });
  status('Загружен слой ' + slot.name + '.');
});
$('properties').onchange = guarded(event => {
  const layer = selectedLayer();
  const input = event.target;
  if (!layer || !input.name) return;
  try {
    const field = input.name;
    if (input.type === 'number' && (!input.checkValidity() || !Number.isFinite(input.valueAsNumber))) throw Error('Проверьте значение поля.');
    const match = /^(pivot|anchor)(X|Y)$/.exec(field);
    if (match) {
      const point = [...layer[match[1]]];
      point[match[2] === 'X' ? 0 : 1] = input.valueAsNumber;
      updateLayer(layer, { [match[1]]: point });
    } else updateLayer(layer, { [field]: field === 'parent' ? input.value : input.valueAsNumber });
  } finally { updateProperties(); }
});
$('duplicate').onclick = () => {
  const layer = { ...selectedLayer(), pose: project.pose };
  selected = layerKey(layer);
  commit({ ...project, layers: [...project.layers.filter(item => layerKey(item) !== selected), layer] });
};
$('remove').onclick = () => {
  commit({ ...project, layers: project.layers.filter(item => layerKey(item) !== selected) });
};
$('art').onpointerdown = event => {
  const layer = selectedLayer();
  if (!layer?.visible || event.button !== 0) return;
  const layers = activeLayers();
  const parent = layerMatrices(layers).get(layer.parent) || [1, 0, 0, 1];
  drag = { layer, parent, start: [event.clientX, event.clientY], scale: SIZE / $('art').clientWidth, id: event.pointerId };
  $('art').setPointerCapture(event.pointerId);
};
$('art').onpointermove = event => {
  if (drag?.id !== event.pointerId) return;
  const [a, b, c, d] = drag.parent;
  const dx = (event.clientX - drag.start[0]) * drag.scale;
  const dy = (event.clientY - drag.start[1]) * drag.scale;
  const det = a * d - b * c;
  const clamp = value => Math.round(Math.max(-SIZE, Math.min(SIZE, value)));
  drag.preview = { ...drag.layer, x: clamp(drag.layer.x + (d * dx - c * dy) / det), y: clamp(drag.layer.y + (a * dy - b * dx) / det) };
  paint(drag.preview);
};
$('art').onpointerup = guarded(event => {
  if (drag?.id !== event.pointerId) return;
  const { layer, preview } = drag;
  drag = undefined;
  if (preview) updateLayer(layer, { x: preview.x, y: preview.y });
});
$('art').onpointercancel = () => { drag = undefined; paint(); };
document.addEventListener('keydown', event => {
  if (!(event.ctrlKey || event.metaKey) || event.target.matches('input, select, textarea')) return;
  if (event.key.toLowerCase() === 'z') {
    event.preventDefault();
    if (event.shiftKey) $('redo').click();
    else $('undo').click();
  }
});
new ResizeObserver(resize).observe($('viewport'));
render();

initReview({ $, activeLayers, asDataUrl, catalog, drawLayer, guarded, status,
  currentProject: () => project, currentEpoch: () => projectEpoch });
