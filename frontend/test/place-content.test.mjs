import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { articleSections } from '../src/features/places/article-sections.ts';
import { loadPlacePreview } from '../src/features/places/preview-queue.ts';

test('полный текст сохраняет абзацы и заголовки без пустых разделов', () => {
  const blocks = articleSections(
    'Вступление\n\n== История ==\n\nПервая часть\n\nВторая часть\n\n== Пустой раздел ==',
  );
  assert.equal(blocks.length, 2);
  assert.equal(blocks[1].title, 'История');
  assert.deepEqual(blocks[1].paragraphs, ['Первая часть', 'Вторая часть']);
});

test('фотографии загружаются не более двух одновременно, отменённые задания пропускаются', async () => {
  let active = 0;
  let maximum = 0;
  const release = [];
  const tasks = Array.from({ length: 4 }, () =>
    loadPlacePreview(async () => {
      active++;
      maximum = Math.max(maximum, active);
      await new Promise((resolve) => release.push(resolve));
      active--;
      return true;
    }, new AbortController().signal),
  );
  await setImmediate();
  assert.equal(release.length, 2);
  release.splice(0).forEach((resolve) => resolve());
  await setImmediate();
  release.splice(0).forEach((resolve) => resolve());
  await Promise.all(tasks);
  assert.equal(maximum, 2);
  const controller = new AbortController();
  controller.abort();
  let called = false;
  await assert.rejects(
    loadPlacePreview(async () => {
      called = true;
    }, controller.signal),
  );
  assert.equal(called, false);
});
