import { SIZE, POSES, GROUPS, slots, layerMatrices, requiredLayerIds } from './model.mjs';
import { makePrompt } from './prompts.mjs';

export function initReview({ $, catalog, activeLayers, currentProject, currentEpoch, drawLayer, asDataUrl, guarded, status }) {
  const ui = $('review-tools');
  ui.innerHTML = `
    <details id="prompt-panel">
      <summary>Промпты EZMaker</summary>
      <div class="review-body">
        <label>Запрос <select id="prompt-kind">
          <option value="reference">Цельный референс тела</option><option value="reference-pose">Цельный референс реакции</option><option value="layer">Отдельный слой из панели</option><option value="face">Мимика выбранной реакции</option>
        </select></label>
        <p id="prompt-reference"></p>
        <label>Путь PNG <input id="prompt-path" readonly></label>
        <p id="prompt-acceptance"></p>
        <label>English prompt <textarea id="prompt-text" readonly rows="7"></textarea></label>
        <div class="review-actions"><button id="copy-prompt">Копировать промпт</button><a href="https://ezmaker.ai/image-to-image/#img-img" target="_blank" rel="noreferrer">Открыть EZMaker</a></div>
      </div>
    </details>
    <details id="review-panel">
      <summary>Проверка и экспорт</summary>
      <div class="review-body">
        <p id="review-missing"></p>
        <div class="review-actions"><button id="prepare-review">Собрать четыре состояния</button><button id="export-pack" class="primary" disabled>Экспортировать manifest и WebP</button></div>
        <div id="review-checks" hidden>
          <p id="review-files"></p>
          <label class="check"><input type="checkbox" id="check-light200"> Все четыре состояния проверены на светлом фоне при 200%.</label>
          <label class="check"><input type="checkbox" id="check-dark200"> Все четыре состояния проверены на тёмном фоне при 200%.</label>
          <label class="check"><input type="checkbox" id="check-joinReview"> Проверены крепления, края, мимика и посадка одежды.</label>
          <label class="check"><input type="checkbox" id="check-originalityReview"> Подтверждены оригинальность и право использовать исходники.</label>
        </div>
        <p id="export-result"></p>
      </div>
    </details>`;
  const checks = ['light200', 'dark200', 'joinReview', 'originalityReview'];
  let busy = false;
  let pending;
  const states = Object.keys(POSES);
  const wardrobe = () => currentProject().wardrobe;
  const revision = () => JSON.stringify([currentEpoch(), currentProject().character, wardrobe(), states.map(activeLayers)]);
  function missing() {
    return states.flatMap(pose => {
      const layers = activeLayers(pose).filter(layer => layer.visible);
      const ids = new Set(layers.map(layer => layer.id));
      const absent = requiredLayerIds(currentProject().character, wardrobe()).filter(id => !ids.has(id));
      for (const layer of layers) if (layer.parent && !ids.has(layer.parent)) absent.push(layer.parent);
      return absent.length ? [{ pose, ids: [...new Set(absent)] }] : [];
    });
  }
  function update() {
    if (pending?.revision !== revision()) {
      pending = undefined;
      $('review-checks').hidden = true;
      $('export-result').textContent = '';
      for (const check of checks) $('check-' + check).checked = false;
    }
    const remaining = $('review-panel').open ? missing() : [];
    $('review-missing').textContent = remaining.length ? remaining.map(entry => POSES[entry.pose] + ': ' + entry.ids.join(', ')).join(' · ')
      : 'Соберите превью всех реакций и подтвердите визуальную проверку перед экспортом.';
    $('prepare-review').disabled = busy || !!remaining.length;
    $('export-pack').disabled = busy || !pending || !checks.every(check => $('check-' + check).checked);
    if (!$('prompt-panel').open) return;
    const kind = $('prompt-kind').value;
    const project = currentProject();
    const group = kind === 'face' ? 'face' : kind.startsWith('reference') ? 'base' : $('group').value;
    const slot = kind.startsWith('reference') ? '' : kind === 'face' ? 'face' : $('slot').value;
    const item = project.wardrobe[group] || '';
    $('copy-prompt').disabled = group === 'accessory' && item === 'none';
    if ($('copy-prompt').disabled) {
      $('prompt-text').value = $('prompt-path').value = '';
      $('prompt-reference').textContent = 'Выберите аксессуар в гардеробе.';
      $('prompt-acceptance').textContent = '';
      return;
    }
    const scoped = group === 'face' || kind === 'reference-pose' || ($('pose-only').checked && kind === 'layer');
    const pose = scoped ? project.pose : 'idle';
    const result = makePrompt({ character: project.character, pose, scope: scoped ? pose : 'all', group, item, slot, catalog });
    $('prompt-text').value = result.text;
    $('prompt-path').value = result.file;
    $('prompt-reference').textContent = 'Референс: ' + result.reference;
    $('prompt-acceptance').textContent = 'Приёмка: ' + result.acceptance;
  }
  document.addEventListener('studio-render', update);
  for (const control of ['prompt-kind', 'group', 'slot', 'pose-only', ...checks.map(check => 'check-' + check)]) {
    $(control).addEventListener('change', update);
  }
  $('prompt-panel').addEventListener('toggle', update);
  $('review-panel').addEventListener('toggle', update);
  $('copy-prompt').onclick = guarded(async () => {
    await navigator.clipboard.writeText($('prompt-text').value);
    status('Английский промпт скопирован.');
  });
  async function request(endpoint, input) {
    const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    return result;
  }
  $('prepare-review').onclick = guarded(async () => {
    if (busy || missing().length) return;
    busy = true;
    const approvedRevision = revision();
    const project = currentProject();
    const stack = Object.fromEntries(states.map(pose => [pose, activeLayers(pose).filter(layer => layer.visible)]));
    const surface = new OffscreenCanvas(SIZE, SIZE);
    const ctx = surface.getContext('2d');
    const images = {};
    const registrations = new Map();
    const frames = {};
    update();
    status('Собираются четыре состояния для проверки.');
    try {
      // Capture the image handles before yielding so switching projects cannot change the data being reviewed.
      const pixels = [];
      for (const pose of states) {
        const matrices = layerMatrices(stack[pose]);
        frames[pose] = stack[pose].map(layer => {
          const matrix = matrices.get(layer.id);
          const signature = JSON.stringify([layer.asset, matrix]);
          if (!registrations.has(signature)) registrations.set(signature, { layer, matrix, file: String(registrations.size) });
          return { ...layer, file: registrations.get(signature).file };
        });
      }
      for (const { layer, matrix, file } of registrations.values()) {
        ctx.clearRect(0, 0, SIZE, SIZE);
        drawLayer(ctx, layer, matrix);
        pixels.push([file, surface.convertToBlob({ type: 'image/png' })]);
      }
      for (const [file, promise] of pixels) images[file] = (await asDataUrl(await promise)).split(',')[1];
      if (approvedRevision !== revision()) throw Error('Комплект изменился. Соберите превью заново.');
      const result = await request('/review', { character: project.character, wardrobe: project.wardrobe, frames, images });
      if (approvedRevision !== revision()) throw Error('Комплект изменился. Соберите превью заново.');
      pending = { id: result.id, revision: approvedRevision };
      for (const check of checks) $('check-' + check).checked = false;
      $('review-files').replaceChildren(...states.map(pose => {
        const line = document.createElement('span');
        line.append(POSES[pose] + ' ');
        for (const [background, label] of [['light', 'Светлый'], ['navy', 'Тёмный']]) {
          line.append(Object.assign(document.createElement('a'), {
            href: `/review/${result.id}/${pose}/${background}`, target: '_blank', rel: 'noopener', textContent: label
          }));
        }
        return line;
      }));
      $('review-checks').hidden = false;
      status('Превью готовы. Для проверки в редакторе выберите масштаб 200%.');
    } finally { busy = false; update(); }
  });
  $('export-pack').onclick = guarded(async () => {
    if (!pending || busy || pending.revision !== revision() || !checks.every(check => $('check-' + check).checked)) return;
    busy = true;
    const { id } = pending;
    update();
    try {
      const result = await request('/export', { id, checks: Object.fromEntries(checks.map(check => [check, true])) });
      const link = Object.assign(document.createElement('a'), { href: `/review/${id}/manifest`, download: 'manifest.json', textContent: 'Скачать manifest' });
      $('export-result').replaceChildren('Комплект сохранён в ' + result.path + '. ', link);
      status('Экспортированы 640 и 960 px для каждой реакции.');
    } finally { busy = false; update(); }
  });
  update();
}
