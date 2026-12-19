import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  dayMapPoints,
  matchesDayRoute,
} from '../src/features/maps/map-points.ts';

const place = { name: 'Музей', latitude: 41.7, longitude: 44.8 };

test('номера на карте совпадают с планом, события без координат не получают выдуманную точку', () => {
  const points = dayMapPoints([
    { id: 'a', title: 'Посещение музея', startTime: '10:00', place },
    { id: 'b', title: 'Обед', startTime: null, place: null },
    {
      id: 'c',
      title: 'Прогулка',
      startTime: null,
      place: { ...place, name: 'Парк' },
    },
  ]);
  assert.deepEqual(
    points.map((point) => point.number),
    [1, 3],
  );
  assert.equal(points[0].latitude, 41.7);
  assert.equal(points[0].longitude, 44.8);
  assert.equal(points[0].label, 'Музей · 10:00');
});

test('повторное посещение одного места остаётся отдельной остановкой маршрута', () => {
  const points = dayMapPoints([
    { id: 'a', title: 'Музей утром', startTime: null, place },
    { id: 'b', title: 'Музей вечером', startTime: null, place },
  ]);
  assert.deepEqual(
    points.map((point) => point.id),
    ['a', 'b'],
  );
  assert.equal(points.length, 2);
});

test('результат маршрута скрывается при изменении дня, версии, порядка или координат', () => {
  const day = {
    tripId: 'trip',
    date: '2027-01-10',
    updatedAt: '2026-12-19T17:00:00Z',
    activities: [{ id: 'a', title: 'Музей', startTime: null, place }],
  };
  const route = {
    tripId: day.tripId,
    date: day.date,
    updatedAt: day.updatedAt,
    stops: [{ id: 'a', latitude: place.latitude, longitude: place.longitude }],
  };
  assert.equal(matchesDayRoute(day, route), true);
  assert.equal(matchesDayRoute(day, { ...route, tripId: 'another' }), false);
  assert.equal(matchesDayRoute(day, { ...route, date: '2027-01-11' }), false);
  assert.equal(matchesDayRoute(day, { ...route, updatedAt: 'later' }), false);
  assert.equal(matchesDayRoute(day, { ...route, stops: [] }), false);
  assert.equal(
    matchesDayRoute(day, {
      ...route,
      stops: [{ ...route.stops[0], latitude: 42 }],
    }),
    false,
  );
  assert.equal(
    matchesDayRoute(day, { ...route, stops: [{ ...route.stops[0], id: 'b' }] }),
    false,
  );
});
