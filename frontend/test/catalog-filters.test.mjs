import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  catalogFilters,
  catalogQuery,
} from '../src/features/cities/catalog-filters.ts';

test('при возврате в каталог сохраняются страна, страница и вид списка', () => {
  const filters = catalogFilters({
    country: 'Босния и Герцеговина',
    page: '3',
    view: 'list',
  });
  const restored = catalogFilters(
    Object.fromEntries(new URLSearchParams(catalogQuery(filters))),
  );
  assert.deepEqual(restored, filters);
  assert.equal(restored.page, 3);
  assert.equal(restored.view, 'list');
});

test('поиск города сбрасывает номер страницы и не принимает произвольные параметры', () => {
  const search = catalogFilters({
    q: '  Рим & Лацио ',
    page: '3',
    returnUrl: '//example.org',
  });
  assert.equal(search.page, 1);
  assert.equal(search.q, 'Рим & Лацио');
  assert.deepEqual(
    [...new URLSearchParams(catalogQuery(search))],
    [['q', search.q]],
  );
  for (const page of ['0', '-1', '1.5', '9999999', ['1', '2']]) {
    assert.equal(
      catalogQuery(
        catalogFilters({ page, view: 'unknown', q: 'я', country: ['1', '2'] }),
      ),
      '',
    );
  }
});
