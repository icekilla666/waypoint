import assert from 'node:assert/strict';
import { test } from 'node:test';
import { articleSections } from '../src/features/places/article-sections.ts';
import { visibleCards } from '../src/features/places/visible-cards.ts';

test('полный текст сохраняет абзацы и заголовки без пустых разделов', () => {
  const blocks = articleSections(
    'Вступление\n\n== История ==\n\nПервая часть\n\nВторая часть\n\n== Пустой раздел ==',
  );
  assert.equal(blocks.length, 2);
  assert.equal(blocks[1].title, 'История');
  assert.deepEqual(blocks[1].paragraphs, ['Первая часть', 'Вторая часть']);
});

test('сетка исключает пустые и повреждённые фото, в списке эти карточки идут последними', () => {
  const items = [
    { image: null },
    { image: { url: 'a' } },
    { image: { url: 'b' } },
    { image: { url: 'c' } },
  ];
  const failed = new Set(['b']);
  assert.deepEqual(visibleCards(items, false, failed), [items[1], items[3]]);
  assert.deepEqual(visibleCards(items, true, failed), [
    items[1],
    items[3],
    items[0],
    items[2],
  ]);
  assert.deepEqual(visibleCards([items[0]], false, failed), []);
  assert.deepEqual(visibleCards([items[0]], true, failed), [items[0]]);
});
