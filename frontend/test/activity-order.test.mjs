import assert from 'node:assert/strict';
import { test } from 'node:test';

import { moveActivity } from '../src/features/itinerary/activity-order.ts';

const activities = [
  {
    id: 'walk',
    date: '2027-01-01',
    position: 0,
    title: 'Прогулка',
    notes: 'Заметка\nВторая строка',
    startTime: '10:00',
    durationMinutes: 45,
  },
  {
    id: 'lunch',
    date: '2027-01-01',
    position: 1,
    title: 'Обед',
    notes: '',
    startTime: null,
    durationMinutes: null,
  },
  {
    id: 'museum',
    date: '2027-01-02',
    position: 0,
    title: 'Музей',
    notes: 'Билет у входа',
    startTime: '14:00',
    durationMinutes: 90,
  },
];

test('перенос внутри дня меняет порядок в обе стороны без потери данных', () => {
  const next = moveActivity(activities, 'walk', '2027-01-01', 1);
  assert.deepEqual(
    next.map((activity) => activity.id),
    ['lunch', 'walk', 'museum'],
  );
  assert.deepEqual(
    next.map((activity) => activity.position),
    [0, 1, 0],
  );
  assert.equal(next[1].notes, activities[0].notes);
  assert.deepEqual(moveActivity(next, 'walk', '2027-01-01', 0), activities);
  assert.equal(activities[0].position, 0);
});

test('перенос в другой день сохраняет содержание и порядок остальных мероприятий', () => {
  const next = moveActivity(activities, 'walk', '2027-01-02', 1);
  assert.deepEqual(
    next.map((activity) => activity.id),
    ['lunch', 'museum', 'walk'],
  );
  assert.equal(next[2].date, '2027-01-02');
  assert.equal(next[2].startTime, '10:00');
  assert.equal(next[2].durationMinutes, 45);
  assert.equal(next[2].notes, activities[0].notes);
  assert.deepEqual(
    next.map((activity) => activity.position),
    [0, 0, 1],
  );
  assert.equal(
    new Set(next.map((activity) => activity.id)).size,
    activities.length,
  );
});

test('пустой день принимает мероприятие с первой позицией', () => {
  const next = moveActivity(activities, 'walk', '2027-01-03', 99);
  assert.equal(next.at(-1).id, 'walk');
  assert.equal(next.at(-1).date, '2027-01-03');
  assert.equal(next.at(-1).position, 0);
  assert.equal(next.length, activities.length);
});

test('отсутствующее мероприятие не меняет порядок', () => {
  assert.deepEqual(
    moveActivity(activities, 'missing', '2027-01-02', 0),
    activities,
  );
});
