import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dateRange,
  dateAt,
  dayOffset,
  dayWindow,
  selectedDate,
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

test('выбранный день остаётся в пределах дат поездки', () => {
  const start = '2027-12-29';
  const end = '2028-03-03';
  assert.equal(selectedDate(start, end, '2028-02-29'), '2028-02-29');
  assert.equal(selectedDate(start, end, end), end);
  for (const date of [
    '2027-02-29',
    '2028-02-30',
    '2028-01',
    '2028-03-04',
    '2028-01-01T10:00:00Z',
  ])
    assert.equal(selectedDate(start, end, date), start);
  assert.equal(dateAt('2028-02-29', 1), '2028-03-01');
  assert.equal(dayOffset('2028-02-28', '2028-03-01'), 2);
});

test('выбор дней охватывает края поездки и не создаёт список за все годы', () => {
  const start = '2027-12-29';
  const end = '2028-01-20';
  assert.deepEqual(dayWindow(start, start, start), [
    { date: start, number: 1 },
  ]);
  assert.equal(dayWindow(start, end, start)[0].date, start);
  assert.deepEqual(dayWindow(start, end, end).at(-1), {
    date: end,
    number: 23,
  });
  const days = dayWindow('0001-01-01', '9999-12-31', start);
  assert.equal(days.length, 7);
  assert.equal(days[3].date, start);
});

test('на телефоне видны соседние даты и доступен каждый день поездки', () => {
  const start = '2028-02-26';
  const end = '2028-03-04';
  assert.deepEqual(dayWindow(start, start, start, 3), [
    { date: start, number: 1 },
  ]);
  assert.equal(dayWindow(start, '2028-02-27', start, 3).length, 2);
  for (let i = 0; i < 8; i++) {
    const date = dateAt(start, i);
    const days = dayWindow(start, end, date, 3);
    const full = dayWindow(start, end, date);
    assert.equal(days.length, 3);
    assert.ok(
      days.every((day) =>
        full.some(
          (other) => other.date === day.date && other.number === day.number,
        ),
      ),
    );
    for (let n = Math.max(0, i - 1); n <= Math.min(7, i + 1); n++)
      assert.ok(
        days.some(
          (day) => day.number === n + 1 && day.date === dateAt(start, n),
        ),
      );
  }
});
