import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dateRange,
  localDate,
  startLabel,
} from '../src/features/trips/trip-dates.ts';

test('ближайшие поездки учитывают местную дату и переход через Новый год', () => {
  const today = localDate(new Date(2027, 11, 31, 0, 1));
  assert.equal(today, '2027-12-31');
  assert.equal(startLabel('2027-12-30', today), 'В пути');
  assert.equal(startLabel(today, today), 'Сегодня');
  assert.equal(startLabel('2028-01-01', today), 'Завтра');
  assert.equal(startLabel('2028-01-02', today), 'Через 2 дня');
  assert.equal(startLabel('2028-01-11', today), 'Через 11 дней');
});
test('интервал поездки сохраняет оба года и не дублирует один день', () => {
  const range = dateRange('2027-12-31', '2028-01-01');
  assert.match(range, /2027.*2028/);
  const day = dateRange('2028-02-29', '2028-02-29');
  assert.equal(day.match(/29/g).length, 1);
  assert.ok(!day.endsWith('.'));
  assert.match(dateRange('2027-08-01', '2027-08-02'), /авг/);
});
