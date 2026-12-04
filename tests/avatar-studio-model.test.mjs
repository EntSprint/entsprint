import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHARACTERS, layerMatrices, requiredLayerIds, resolveLayers, slots } from '../avatar-studio/model.mjs';
import catalogReader from '../scripts/avatar-studio-catalog.cjs';

test('catalog identity, species anatomy and pose-specific wardrobe selection', () => {
  const catalog = catalogReader.readCatalog();
  assert.deepEqual(Object.keys(catalog.animal), Object.keys(CHARACTERS));
  assert.equal(catalog.shoes.boots_umber.price, 90);
  const wardrobe = { outfit: 'hoodie_blue', pants: 'jeans_blue', shoes: 'sneakers_white', accessory: 'none' };
  assert.ok(requiredLayerIds('owl', wardrobe).includes('wing-left'));
  assert.ok(!requiredLayerIds('owl', wardrobe).includes('arm-left'));
  assert.notDeepEqual(slots('fox', 'base'), slots('monkey', 'base'));
  const top = { character: 'monkey', group: 'outfit', pose: 'all', item: wardrobe.outfit, id: 'top', z: 45 };
  const correct = { ...top, pose: 'correct' };
  const owl = { ...top, character: 'owl' };
  assert.deepEqual(resolveLayers([correct, top, owl], 'monkey', 'correct', wardrobe), [correct]);
  assert.deepEqual(resolveLayers([correct, top, owl], 'monkey', 'wrong', wardrobe), [top]);
  assert.deepEqual(resolveLayers([correct, top, owl], 'owl', 'wrong', wardrobe), [owl]);
});

test('anchored child follows the parent and rejects cyclic attachment', () => {
  const head = { id: 'head', parent: '', pivot: [10, 10], anchor: [10, 10], x: 4, y: 5, scale: 1, rotation: 90 };
  const face = { ...head, id: 'face', parent: 'head', x: 0, y: 0, rotation: 0, anchor: [12, 10] };
  assert.deepEqual(layerMatrices([face, head]).get('face').map(Math.round), [0, 1, -1, 0, 24, 7]);
  assert.throws(() => layerMatrices([face, { ...head, parent: 'face' }]), /Цикл/);
});
