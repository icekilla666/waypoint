import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { URL, URLSearchParams } from 'node:url';
import { setup } from './helpers/trips.mjs';

process.env.GEOAPIFY_API_KEY = randomBytes(16).toString('hex');

function result(mode = 'drive') {
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'MultiLineString',
          coordinates: [
            [
              [20, 10],
              [20.5, 10.5],
              [21, 11],
            ],
          ],
        },
        properties: {
          mode,
          units: 'metric',
          distance_units: 'meters',
          distance: 2500,
          time: 120.5,
          legs: [{ distance: 2500, time: 120.5 }],
        },
      },
    ],
  };
}

async function route(
  context,
  upstream = (_count, mode) => Response.json(result(mode)),
) {
  const nativeFetch = fetch;
  const requests = [];
  context.mock.method(globalThis, 'fetch', (input, options) => {
    if (String(input).startsWith('https://api.geoapify.com/v1/routing')) {
      const url = new URL(input);
      assert.equal(
        url.searchParams.get('apiKey'),
        process.env.GEOAPIFY_API_KEY,
      );
      assert.equal(url.searchParams.get('units'), 'metric');
      requests.push({
        waypoints: url.searchParams.get('waypoints'),
        mode: url.searchParams.get('mode'),
      });
      return Promise.resolve(
        upstream(requests.length, url.searchParams.get('mode')),
      );
    }
    return nativeFetch(input, options);
  });
  const data = await setup(context);
  for (const [index, city] of data.cities.entries())
    await data.prisma.city.update({
      where: { id: city.id },
      data: { latitude: 10 + index, longitude: 20 + index },
    });
  const trip = await (await data.send('', data.input)).json();
  const path = (mode = 'drive', version = trip.updatedAt) =>
    `/${trip.id}/map/route?${new URLSearchParams({ mode, updatedAt: version })}`;
  return { ...data, trip, path, requests };
}

test('маршрут использует порядок городов, возвращает реальные метрики и не раскрывает ключ', async (context) => {
  const { send, path, requests, cities, trip } = await route(context);
  const response = await send(path());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const body = await response.json();
  assert.equal(body.tripId, trip.id);
  assert.equal(body.updatedAt, trip.updatedAt);
  assert.equal(body.distanceMeters, 2500);
  assert.equal(body.durationSeconds, 120.5);
  assert.deepEqual(body.geometry, result().features[0].geometry);
  assert.deepEqual(body.legs, [
    {
      fromCityId: cities[0].id,
      toCityId: cities[1].id,
      distanceMeters: 2500,
      durationSeconds: 120.5,
    },
  ]);
  assert.deepEqual(requests, [{ waypoints: '10,20|11,21', mode: 'drive' }]);
  assert.ok(!JSON.stringify(body).includes(process.env.GEOAPIFY_API_KEY));
});

test('одинаковые маршруты объединяются, способы передвижения кешируются отдельно', async (context) => {
  const { send, path, requests } = await route(context);
  const responses = await Promise.all([send(path()), send(path())]);
  assert.deepEqual(
    responses.map((response) => response.status),
    [200, 200],
  );
  assert.equal((await send(path())).status, 200);
  for (const mode of ['walk', 'bicycle']) {
    const response = await send(path(mode));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).mode, mode);
  }
  assert.equal(requests.length, 3);
});

test('кеш маршрута сохраняет проверку доступа владельца и участников', async (context) => {
  const { send, path, requests, prisma, trip, users, cookies } =
    await route(context);
  assert.equal((await send(path())).status, 200);
  assert.equal((await send(path(), undefined, null)).status, 401);
  assert.equal((await send(path(), undefined, cookies[1])).status, 404);
  for (const role of ['EDITOR', 'VIEWER']) {
    await prisma.tripMember.upsert({
      where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
      create: { tripId: trip.id, userId: users[1].id, role },
      update: { role },
    });
    assert.equal((await send(path(), undefined, cookies[1])).status, 200);
  }
  await prisma.tripMember.delete({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
  });
  assert.equal((await send(path(), undefined, cookies[1])).status, 404);
  assert.equal(requests.length, 1);
});

test('изменение порядка городов перестраивает маршрут и отклоняет старую версию', async (context) => {
  const { send, path, requests, trip, input } = await route(context);
  assert.equal((await send(path())).status, 200);
  const changed = await send(
    `/${trip.id}`,
    {
      ...input,
      cityIds: [...input.cityIds].reverse(),
      updatedAt: trip.updatedAt,
    },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(changed.status, 200);
  const next = await changed.json();
  assert.equal((await send(path())).status, 409);
  assert.equal((await send(path('drive', next.updatedAt))).status, 200);
  assert.deepEqual(
    requests.map((request) => request.waypoints),
    ['10,20|11,21', '11,21|10,20'],
  );
});

test('отзыв доступа во время запроса не позволяет получить готовый маршрут', async (context) => {
  const started = Promise.withResolvers();
  const released = Promise.withResolvers();
  context.after(() => released.resolve());
  const { send, path, prisma, trip, users, cookies } = await route(
    context,
    async () => {
      started.resolve();
      await released.promise;
      return Response.json(result());
    },
  );
  await prisma.tripMember.create({
    data: { tripId: trip.id, userId: users[1].id, role: 'VIEWER' },
  });
  const response = send(path(), undefined, cookies[1]);
  await started.promise;
  await prisma.tripMember.delete({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
  });
  released.resolve();
  assert.equal((await response).status, 404);
});

test('изменение путешествия во время расчёта отклоняет устаревший результат', async (context) => {
  const started = Promise.withResolvers();
  const released = Promise.withResolvers();
  context.after(() => released.resolve());
  const { send, path, prisma, trip } = await route(context, async () => {
    started.resolve();
    await released.promise;
    return Response.json(result());
  });
  const response = send(path());
  await started.promise;
  await prisma.trip.update({
    where: { id: trip.id },
    data: { updatedAt: new Date(new Date(trip.updatedAt).getTime() + 1) },
  });
  released.resolve();
  assert.equal((await response).status, 409);
});

test('для одного города и неверных параметров внешние запросы не выполняются', async (context) => {
  const { send, path, requests, trip, input } = await route(context);
  assert.equal((await send(path('plane'))).status, 400);
  assert.equal((await send(path('drive', 'invalid'))).status, 400);
  assert.equal((await send(`${path()}&waypoints=1,2|3,4`)).status, 400);
  const changed = await (
    await send(
      `/${trip.id}`,
      {
        ...input,
        cityIds: input.cityIds.slice(0, 1),
        updatedAt: trip.updatedAt,
      },
      undefined,
      undefined,
      'PATCH',
    )
  ).json();
  const response = await send(path('drive', changed.updatedAt));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, 'ROUTE_TOO_FEW_CITIES');
  assert.equal(requests.length, 0);
});

test('отсутствие маршрута не подменяется прямой линией и нулевыми значениями', async (context) => {
  const { send, path, requests } = await route(context, () =>
    Response.json({ type: 'FeatureCollection', features: [] }),
  );
  for (let index = 0; index < 2; index++) {
    const response = await send(path());
    assert.equal(response.status, 404);
    assert.equal((await response.json()).code, 'ROUTE_NOT_FOUND');
  }
  assert.equal(requests.length, 2);
});

test('ошибки формата, единиц, метрик и числа участков отклоняются', async (context) => {
  const invalid = [
    (value) => {
      value.features[0].properties.distance = -1;
    },
    (value) => {
      delete value.features[0].properties.time;
    },
    (value) => {
      value.features[0].properties.units = 'imperial';
    },
    (value) => {
      value.features[0].properties.legs.push({ distance: 1, time: 1 });
    },
    (value) => {
      value.features[0].geometry.coordinates[0][0] = [181, 10];
    },
    (value) => {
      value.features[0].properties.mode = 'walk';
    },
  ];
  const { send, path, requests } = await route(context, (count) => {
    const value = result();
    invalid[count - 1](value);
    return Response.json(value);
  });
  for (let index = 0; index < invalid.length; index++)
    assert.equal((await send(path())).status, 503);
  assert.equal(requests.length, invalid.length);
});

test('лимит провайдера и повреждённый ответ не кешируются', async (context) => {
  const { send, path } = await route(context, (count) =>
    count === 1
      ? new Response(null, { status: 429 })
      : count === 2
        ? new Response('broken')
        : Response.json(result()),
  );
  assert.equal((await send(path())).status, 429);
  assert.equal((await send(path())).status, 503);
  assert.equal((await send(path())).status, 200);
});

test('без ключа маршрут недоступен и внешний запрос не выполняется', async (context) => {
  const original = process.env.GEOAPIFY_API_KEY;
  delete process.env.GEOAPIFY_API_KEY;
  context.after(() => {
    process.env.GEOAPIFY_API_KEY = original;
  });
  const { send, path, requests } = await route(context);
  assert.equal((await send(path())).status, 503);
  assert.equal(requests.length, 0);
});
