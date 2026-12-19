import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setup } from './helpers/trips.mjs';

async function favorites(context) {
  let cleanup;
  context.after(async () => {
    if (cleanup)
      await cleanup.prisma.place.deleteMany({
        where: { providerId: { startsWith: cleanup.prefix } },
      });
  });
  const data = await setup(context);
  cleanup = data;
  const place = await data.prisma.place.create({
    data: {
      providerId: `${data.prefix}-favorite`,
      name: 'Место для проверки избранного',
      kinds: 'museums',
      latitude: 0.001,
      longitude: 0.002,
      sourceUrl: 'https://opentripmap.com/ru/card/Qtest',
    },
  });
  const send = (
    path = '',
    method = 'GET',
    cookie = data.cookies[0],
    origin = process.env.WEB_ORIGIN,
  ) =>
    fetch(`${data.base}/favorites${path}`, {
      method,
      headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) },
    });
  return { ...data, place, request: send };
}

test('избранное требует сессию, изменения защищены от чужого источника', async (context) => {
  const { request, place, prisma, users } = await favorites(context);
  assert.equal((await request('', 'GET', null)).status, 401);
  assert.equal((await request(`/${place.id}`, 'PUT', null)).status, 401);
  assert.equal(
    (await request(`/${place.id}`, 'PUT', undefined, 'https://other.example'))
      .status,
    403,
  );
  assert.equal(
    (
      await request(
        `/${place.id}`,
        'DELETE',
        undefined,
        'https://other.example',
      )
    ).status,
    403,
  );
  assert.equal(
    await prisma.favorite.count({ where: { userId: users[0].id } }),
    0,
  );
});

test('повторное и одновременное сохранение не создают дубликатов', async (context) => {
  const { request, place, prisma, users } = await favorites(context);
  assert.deepEqual(await (await request(`/${place.id}`)).json(), {
    placeId: place.id,
    saved: false,
  });
  const results = await Promise.all(
    Array.from({ length: 5 }, () => request(`/${place.id}`, 'PUT')),
  );
  assert.deepEqual(
    results.map((response) => response.status),
    [200, 200, 200, 200, 200],
  );
  assert.equal(
    await prisma.favorite.count({
      where: { userId: users[0].id, placeId: place.id },
    }),
    1,
  );
  assert.deepEqual(await (await request(`/${place.id}`)).json(), {
    placeId: place.id,
    saved: true,
  });
});

test('у разных пользователей независимые списки и состояния места', async (context) => {
  const { request, place, cookies } = await favorites(context);
  assert.equal((await request(`/${place.id}`, 'PUT')).status, 200);
  const first = await request();
  assert.equal(first.headers.get('cache-control'), 'no-store');
  assert.equal((await first.json()).total, 1);
  assert.equal((await (await request('', 'GET', cookies[1])).json()).total, 0);
  assert.equal(
    (await (await request(`/${place.id}`, 'GET', cookies[1])).json()).saved,
    false,
  );
  assert.equal(
    (await request(`/${place.id}`, 'DELETE', cookies[1])).status,
    204,
  );
  assert.equal((await (await request(`/${place.id}`)).json()).saved, true);
});

test('удаление из избранного идемпотентно и сохраняет место и мероприятия', async (context) => {
  const { request, place, send, input, prisma } = await favorites(context);
  const trip = await (await send('', input)).json();
  const activity = await send(`/${trip.id}/itinerary/activities`, {
    title: place.name,
    date: trip.startDate,
    updatedAt: trip.updatedAt,
    placeId: place.id,
  });
  assert.equal(activity.status, 201);
  assert.equal((await request(`/${place.id}`, 'PUT')).status, 200);
  assert.equal((await request(`/${place.id}`, 'DELETE')).status, 204);
  assert.equal((await request(`/${place.id}`, 'DELETE')).status, 204);
  assert.ok(await prisma.place.findUnique({ where: { id: place.id } }));
  assert.equal(
    await prisma.activity.count({
      where: { tripId: trip.id, placeId: place.id },
    }),
    1,
  );
});

test('место остаётся в личном избранном после удаления путешествия', async (context) => {
  const { request, place, send, input, prisma } = await favorites(context);
  const trip = await (await send('', input)).json();
  await request(`/${place.id}`, 'PUT');
  await prisma.trip.delete({ where: { id: trip.id } });
  const list = await (await request()).json();
  assert.equal(list.items[0].place.id, place.id);
  assert.equal(list.items[0].place.description, '');
  assert.equal(list.items[0].place.image, null);
});

test('Viewer сохраняет личное избранное, Editor добавляет место в общий план', async (context) => {
  const { request, place, send, input, prisma, cookies, users } =
    await favorites(context);
  const trip = await (await send('', input)).json();
  await prisma.tripMember.create({
    data: { tripId: trip.id, userId: users[1].id, role: 'VIEWER' },
  });
  assert.equal((await request(`/${place.id}`, 'PUT', cookies[1])).status, 200);
  assert.equal(
    (await (await send(`/${trip.id}`)).json()).updatedAt,
    trip.updatedAt,
  );
  const activity = {
    title: place.name,
    date: trip.startDate,
    updatedAt: trip.updatedAt,
    placeId: place.id,
  };
  assert.equal(
    (await send(`/${trip.id}/itinerary/activities`, activity, cookies[1]))
      .status,
    403,
  );
  await prisma.tripMember.update({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
    data: { role: 'EDITOR' },
  });
  const added = await send(
    `/${trip.id}/itinerary/activities`,
    activity,
    cookies[1],
  );
  assert.equal(added.status, 201);
  assert.equal((await added.json()).activities[0].place.id, place.id);
});

test('пагинация не теряет места с одинаковой датой сохранения', async (context) => {
  const { request, prisma, prefix, users } = await favorites(context);
  const saved = await Promise.all(
    Array.from({ length: 13 }, (_, index) =>
      prisma.place.create({
        data: {
          providerId: `${prefix}-page-${index}`,
          name: `Тестовое место ${index}`,
          kinds: 'museums',
          latitude: 0,
          longitude: 0,
          sourceUrl: 'https://opentripmap.com/',
        },
      }),
    ),
  );
  await prisma.favorite.createMany({
    data: saved.map((place) => ({
      placeId: place.id,
      userId: users[0].id,
      createdAt: new Date('2026-12-19T12:00:00Z'),
    })),
  });
  const first = await (await request('?page=1')).json();
  const second = await (await request('?page=2')).json();
  assert.equal(first.total, 13);
  assert.equal(first.items.length, 12);
  assert.equal(second.items.length, 1);
  assert.equal(
    new Set([...first.items, ...second.items].map((item) => item.place.id))
      .size,
    13,
  );
});

test('несуществующие места и неверные параметры не попадают в избранное', async (context) => {
  const { request } = await favorites(context);
  assert.equal((await request(`/${randomUUID()}`, 'PUT')).status, 404);
  assert.equal((await request('/not-a-place', 'PUT')).status, 404);
  assert.equal((await request('?page=0')).status, 400);
  assert.equal((await request(`?userId=${randomUUID()}`)).status, 400);
  assert.equal((await (await request()).json()).total, 0);
});
