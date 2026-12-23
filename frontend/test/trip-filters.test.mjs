import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  tripFilters,
  tripsHref,
  tripStatus,
} from '../src/features/trips/trip-filters.ts';

test('статус поездки меняется на следующий день после окончания', () => {
  const start = '2027-12-31';
  const end = '2028-01-03';
  assert.equal(tripStatus(start, end, '2027-12-30'), 'upcoming');
  assert.equal(tripStatus(start, end, start), 'active');
  assert.equal(tripStatus(start, end, end), 'active');
  assert.equal(tripStatus(start, end, '2028-01-04'), 'past');
  assert.equal(tripStatus(start, start, start), 'active');
});

test('переход между страницами сохраняет статус, выбор фильтра сбрасывает страницу', () => {
  assert.equal(tripsHref('all'), '/trips');
  assert.equal(tripsHref('all', 2), '/trips?page=2');
  assert.equal(tripsHref('active'), '/trips?status=active');
  assert.equal(tripsHref('upcoming', 3), '/trips?status=upcoming&page=3');
  assert.deepEqual(tripFilters.parse({ status: 'past', page: '2' }), {
    status: 'past',
    page: 2,
  });
});

test('некорректные параметры списка не отправляются на сервер', () => {
  for (const page of ['0', '-1', '1.2', '100001', '2x', ['1', '2']]) {
    assert.deepEqual(tripFilters.parse({ status: 'unknown', page }), {
      status: 'all',
      page: 1,
    });
  }
  assert.deepEqual(
    tripFilters.parse({ status: ['past', 'active'], page: '100000' }),
    { status: 'all', page: 100000 },
  );
});
