import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { URL, URLSearchParams } from 'node:url';
import { setup } from './helpers/trips.mjs';

process.env.GEOAPIFY_API_KEY = randomBytes(16).toString('hex');

function providerResult(url) {
  const points = url.searchParams
    .get('waypoints')
    .split('|')
    .map((point) => point.split(',').map(Number).reverse());
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'MultiLineString',
          coordinates: points
            .slice(1)
            .map((point, index) => [points[index], point]),
        },
        properties: {
          mode: url.searchParams.get('mode'),
          units: 'metric',
          distance_units: 'meters',
          distance: (points.length - 1) * 1000,
          time: (points.length - 1) * 100,
          legs: points.slice(1).map(() => ({ distance: 1000, time: 100 })),
        },
      },
    ],
  };
}

async function dayMap(
  context,
  upstream = (url) => Response.json(providerResult(url)),
) {
  let cleanup;
  context.after(async () => {
    if (cleanup)
      await cleanup.prisma.place.deleteMany({
        where: { providerId: { startsWith: cleanup.prefix } },
      });
  });
  const requests = [];
  const nativeFetch = fetch;
  context.mock.method(globalThis, 'fetch', (input, config) => {
    if (String(input).startsWith('https://api.geoapify.com/v1/routing')) {
      const url = new URL(input);
      assert.equal(
        url.searchParams.get('apiKey'),
        process.env.GEOAPIFY_API_KEY,
      );
      requests.push(url.searchParams.get('waypoints'));
      return Promise.resolve(upstream(url));
    }
    return nativeFetch(input, config);
  });
  const data = await setup(context);
  cleanup = data;
  const trip = await (await data.send('', data.input)).json();
  const places = await Promise.all(
    [0, 1, 2].map((index) =>
      data.prisma.place.create({
        data: {
          providerId: `${data.prefix}-day-${index}`,
          name: `Тестовое место ${index}`,
          kinds: 'museums',
          latitude: 0.001 + index * 0.002,
          longitude: 0.002 + index * 0.002,
          sourceUrl: 'https://opentripmap.com/',
        },
      }),
    ),
  );
  const activities = [];
  for (const [index, place] of [
    places[0],
    null,
    places[1],
    places[2],
  ].entries())
    activities.push(
      await data.prisma.activity.create({
        data: {
          tripId: trip.id,
          date: new Date(
            `${index === 3 ? trip.endDate : trip.startDate}T00:00:00.000Z`,
          ),
          position: index === 3 ? 0 : index,
          title: `Мероприятие ${index + 1}`,
          placeId: place?.id,
          startTime: index === 0 ? '14:00' : index === 2 ? '09:00' : null,
        },
      }),
    );
  const path = `/${trip.id}/map/days/${trip.startDate}`;
  const routePath = (version = trip.updatedAt, mode = 'walk') =>
    `${path}/route?${new URLSearchParams({ updatedAt: version, mode })}`;
  return { ...data, trip, places, activities, path, routePath, requests };
}

test('карта дня возвращает мероприятия по порядку плана и не выдумывает координаты', async (context) => {
  const { send, path, trip, activities } = await dayMap(context);
  const response = await send(path);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const body = await response.json();
  assert.equal(body.date, trip.startDate);
  assert.deepEqual(
    body.activities.map((activity) => activity.id),
    activities.slice(0, 3).map((activity) => activity.id),
  );
  assert.equal(body.activities[1].place, null);
  assert.equal(body.activities[0].startTime, '14:00');
  assert.equal(body.activities[2].startTime, '09:00');
});

test('маршрут проходит по местам мероприятий, исключая события без координат и другие дни', async (context) => {
  const { send, routePath, activities, requests } = await dayMap(context);
  const response = await send(routePath());
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.deepEqual(requests, ['0.001,0.002|0.003,0.004']);
  assert.equal(body.mode, 'walk');
  assert.equal(body.distanceMeters, 1000);
  assert.equal(body.durationSeconds, 100);
  assert.deepEqual(body.legs, [
    {
      fromActivityId: activities[0].id,
      toActivityId: activities[2].id,
      distanceMeters: 1000,
      durationSeconds: 100,
    },
  ]);
  assert.deepEqual(body.excludedActivityIds, [activities[1].id]);
  assert.ok(!JSON.stringify(body).includes(process.env.GEOAPIFY_API_KEY));
});

test('изменение порядка перестраивает маршрут и отклоняет старую версию', async (context) => {
  const { send, routePath, activities, trip, requests } = await dayMap(context);
  assert.equal((await send(routePath())).status, 200);
  const reordered = await send(
    `/${trip.id}/itinerary/order`,
    {
      updatedAt: trip.updatedAt,
      activities: [
        activities[2],
        activities[1],
        activities[0],
        activities[3],
      ].map((activity) => ({
        id: activity.id,
        date: activity.date.toISOString().slice(0, 10),
      })),
    },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(reordered.status, 200);
  const plan = await reordered.json();
  assert.equal((await send(routePath())).status, 409);
  assert.equal((await send(routePath(plan.updatedAt))).status, 200);
  assert.deepEqual(requests, [
    '0.001,0.002|0.003,0.004',
    '0.003,0.004|0.001,0.002',
  ]);
});

test('пустой день и единственное место не заменяются фиктивным маршрутом', async (context) => {
  const { send, trip, requests } = await dayMap(context);
  const empty = await send(`/${trip.id}/map/days/2027-05-11`);
  assert.equal(empty.status, 200);
  assert.deepEqual((await empty.json()).activities, []);
  for (const date of ['2027-05-11', trip.endDate]) {
    const response = await send(
      `/${trip.id}/map/days/${date}/route?${new URLSearchParams({ updatedAt: trip.updatedAt, mode: 'walk' })}`,
    );
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, 'DAY_ROUTE_TOO_FEW_PLACES');
  }
  assert.equal(requests.length, 0);
});

test('ошибочные даты и параметры не отправляются провайдеру', async (context) => {
  const { send, trip, routePath, requests } = await dayMap(context);
  for (const date of ['invalid', '2027-02-29', '2027-05-09', '2027-05-16'])
    assert.equal((await send(`/${trip.id}/map/days/${date}`)).status, 400);
  assert.equal((await send(routePath(trip.updatedAt, 'plane'))).status, 400);
  assert.equal((await send(`${routePath()}&waypoints=1,2|3,4`)).status, 400);
  assert.equal(requests.length, 0);
});

test('кеш маршрута дня не обходит права Owner, Editor и Viewer', async (context) => {
  const { send, path, routePath, trip, users, cookies, prisma, requests } =
    await dayMap(context);
  assert.equal((await send(path, undefined, null)).status, 401);
  assert.equal((await send(routePath(), undefined, cookies[1])).status, 404);
  assert.equal((await send(routePath())).status, 200);
  for (const role of ['EDITOR', 'VIEWER']) {
    await prisma.tripMember.upsert({
      where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
      create: { tripId: trip.id, userId: users[1].id, role },
      update: { role },
    });
    assert.equal((await send(path, undefined, cookies[1])).status, 200);
    assert.equal((await send(routePath(), undefined, cookies[1])).status, 200);
  }
  await prisma.tripMember.delete({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
  });
  assert.equal((await send(path, undefined, cookies[1])).status, 404);
  assert.equal((await send(routePath(), undefined, cookies[1])).status, 404);
  assert.equal(requests.length, 1);
});

test('доступ повторно проверяется после ожидания расчёта', async (context) => {
  const started = Promise.withResolvers();
  const released = Promise.withResolvers();
  context.after(() => released.resolve());
  const { send, routePath, trip, users, cookies, prisma } = await dayMap(
    context,
    async (url) => {
      started.resolve();
      await released.promise;
      return Response.json(providerResult(url));
    },
  );
  await prisma.tripMember.create({
    data: { tripId: trip.id, userId: users[1].id, role: 'VIEWER' },
  });
  const response = send(routePath(), undefined, cookies[1]);
  await started.promise;
  await prisma.tripMember.delete({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
  });
  released.resolve();
  assert.equal((await response).status, 404);
});

test('изменение координат во время запроса отклоняет устаревшую линию', async (context) => {
  const started = Promise.withResolvers();
  const released = Promise.withResolvers();
  context.after(() => released.resolve());
  const { send, routePath, places, prisma } = await dayMap(
    context,
    async (url) => {
      started.resolve();
      await released.promise;
      return Response.json(providerResult(url));
    },
  );
  const response = send(routePath());
  await started.promise;
  await prisma.place.update({
    where: { id: places[0].id },
    data: { latitude: 0.01 },
  });
  released.resolve();
  assert.equal((await response).status, 409);
});

test('лимит точек не обрезает длинный план молча', async (context) => {
  const { send, trip, routePath, places, prisma, requests } =
    await dayMap(context);
  await prisma.activity.createMany({
    data: Array.from({ length: 19 }, (_, index) => ({
      tripId: trip.id,
      date: new Date(`${trip.startDate}T00:00:00.000Z`),
      title: `Дополнительная точка ${index}`,
      position: index + 3,
      placeId: places[0].id,
    })),
  });
  const response = await send(routePath());
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, 'DAY_ROUTE_LIMIT');
  assert.equal(requests.length, 0);
});

test('отсутствие дорожного маршрута возвращает ошибку, а не прямую линию', async (context) => {
  const { send, routePath } = await dayMap(context, () =>
    Response.json({ type: 'FeatureCollection', features: [] }),
  );
  const response = await send(routePath());
  assert.equal(response.status, 404);
  assert.equal((await response.json()).code, 'ROUTE_NOT_FOUND');
});
