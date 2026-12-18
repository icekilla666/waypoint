import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatDistance,
  formatDuration,
} from '../src/features/maps/route-format.ts';

test('расстояние переключает метры на километры и сохраняет дробную часть', () => {
  assert.equal(formatDistance(0), '0 м');
  assert.equal(formatDistance(250), '250 м');
  assert.equal(formatDistance(1000), '1 км');
  assert.equal(formatDistance(27436), '27,4 км');
});

test('время в пути округляется до минут и учитывает часы и дни', () => {
  assert.equal(formatDuration(0), '0 мин');
  assert.equal(formatDuration(1), '1 мин');
  assert.equal(formatDuration(3600), '1 ч');
  assert.equal(formatDuration(3660), '1 ч 1 мин');
  assert.equal(formatDuration(86400), '1 д');
  assert.equal(formatDuration(93660), '1 д 2 ч 1 мин');
});
