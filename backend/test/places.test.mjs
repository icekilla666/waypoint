import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { URL, URLSearchParams } from 'node:url';
import { setup } from './helpers/trips.mjs';

process.env.OPENTRIPMAP_API_KEY = randomBytes(16).toString('hex');

async function places(context, options = {}) {
  const providerId = `Q${randomUUID().replaceAll('-', '')}`;
  const item = {
    xid: providerId,
    name: 'Музей для проверки',
    kinds: 'museums,interesting_places',
    point: { lat: 0.001, lon: 0.002 },
    dist: 248.6,
  };
  const detail = {
    ...item,
    wikipedia: 'https://ru.wikipedia.org/wiki/Тестовый_музей',
    wikipedia_extracts: { text: 'Описание из источника' },
  };
  const requests = [];
  const nativeFetch = fetch;
  context.mock.method(globalThis, 'fetch', (input, config) => {
    const url = new URL(input);
    if (url.hostname === 'api.opentripmap.com') {
      assert.equal(
        url.searchParams.get('apikey'),
        process.env.OPENTRIPMAP_API_KEY,
      );
      requests.push({
        path: url.pathname,
        params: Object.fromEntries(
          [...url.searchParams].filter(([key]) => key !== 'apikey'),
        ),
      });
      return Promise.resolve(
        options.provider
          ? options.provider(url, item, detail, requests.length)
          : Response.json(url.pathname.includes('/xid/') ? detail : [item]),
      );
    }
    if (url.hostname.endsWith('.wikipedia.org')) {
      assert.ok(config.headers['User-Agent'].includes('Waypoint'));
      return Promise.resolve(
        options.wiki
          ? options.wiki(url)
          : Response.json({
              query: {
                pages: {
                  1: {
                    extract: 'Описание из Википедии',
                    pageimage: 'Test.jpg',
                  },
                },
              },
            }),
      );
    }
    if (url.hostname === 'commons.wikimedia.org')
      return Promise.resolve(
        options.commons
          ? options.commons(url)
          : Response.json({
              query: {
                pages: {
                  1: {
                    imageinfo: [
                      {
                        url: 'https://upload.wikimedia.org/wikipedia/commons/a/ab/Test.jpg',
                        thumburl:
                          'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Test.jpg/800px-Test.jpg',
                        extmetadata: {
                          CommonsMetadataExtension: { value: 1.2 },
                          Artist: {
                            value:
                              '<a href="/wiki/User:Example">Автор &amp; фотограф</a>',
                          },
                          LicenseShortName: { value: 'CC BY-SA 4.0' },
                          LicenseUrl: {
                            value:
                              'https://creativecommons.org/licenses/by-sa/4.0/',
                          },
                        },
                      },
                    ],
                  },
                },
              },
            }),
      );
    return nativeFetch(input, config);
  });
  let cleanupPrisma;
  context.after(async () => {
    if (cleanupPrisma)
      await cleanupPrisma.place.deleteMany({ where: { providerId } });
  });
  const data = await setup(context);
  cleanupPrisma = data.prisma;
  const trip = await (await data.send('', data.input)).json();
  const path = `/${trip.id}/places`;
  const query = `?cityId=${data.cities[0].id}`;
  return {
    ...data,
    trip,
    path,
    query,
    providerId,
    item,
    detail,
    requests,
    detailPath: `${path}/${providerId}${query}`,
  };
}

test('поиск использует реальные координаты города и кеширует результаты без ключа в ответе', async (context) => {
  const { send, path, query, requests, providerId } = await places(context);
  const response = await send(`${path}${query}`);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.equal(body.items[0].providerId, providerId);
  assert.equal(body.items[0].distanceMeters, 248.6);
  assert.equal(body.items[0].latitude, 0.001);
  assert.ok(!JSON.stringify(body).includes(process.env.OPENTRIPMAP_API_KEY));
  assert.equal((await send(`${path}${query}`)).status, 200);
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].params, {
    radius: '10000',
    lat: '0',
    lon: '0',
    kinds: 'interesting_places',
    limit: '20',
    format: 'json',
  });
});

test('поиск названия и категории передаёт документированные параметры', async (context) => {
  const { send, path, query, requests } = await places(context);
  assert.equal(
    (
      await send(
        `${path}${query}&query=${encodeURIComponent('музей')}&category=museums`,
      )
    ).status,
    200,
  );
  assert.ok(requests[0].path.endsWith('/autosuggest'));
  assert.equal(requests[0].params.name, 'музей');
  assert.equal(requests[0].params.kinds, 'museums');
});

test('поиск исключает повторения, безымянные места и координаты за пределами выбранного города', async (context) => {
  const { send, path, query, providerId } = await places(context, {
    provider: (_url, item) =>
      Response.json([
        item,
        item,
        { ...item, xid: 'Qempty', name: '' },
        { ...item, xid: 'Qfar', point: { lat: 50, lon: 50 } },
      ]),
  });
  const body = await (await send(`${path}${query}`)).json();
  assert.deepEqual(
    body.items.map((item) => item.providerId),
    [providerId],
  );
});

test('карточка сохраняет описание, координаты и фотографию с автором и лицензией', async (context) => {
  const { send, detailPath, providerId, requests, prisma } =
    await places(context);
  const response = await send(detailPath);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.description, 'Описание из Википедии');
  assert.equal(body.image.author, 'Автор & фотограф');
  assert.equal(body.image.license, 'CC BY-SA 4.0');
  assert.equal(body.latitude, 0.001);
  assert.ok(body.sourceUrl.endsWith(providerId));
  assert.equal((await send(detailPath)).status, 200);
  assert.equal(requests.length, 1);
  assert.equal(
    (await prisma.place.findUnique({ where: { providerId } })).name,
    body.name,
  );
});

test('без описания и фотографии карточка не выдумывает данные', async (context) => {
  const { send, detailPath } = await places(context, {
    provider: (_url, item) => Response.json(item),
  });
  const response = await send(detailPath);
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.description, '');
  assert.equal(body.image, null);
  assert.equal(body.descriptionUrl, null);
});

test('сбой Википедии сохраняет доступный текст поставщика без выдуманной фотографии', async (context) => {
  const { send, detailPath } = await places(context, {
    wiki: () => new Response(null, { status: 503 }),
  });
  const body = await (await send(detailPath)).json();
  assert.equal(body.description, 'Описание из источника');
  assert.equal(body.image, null);
});

test('фотография без метаданных или с посторонним адресом не отображается', async (context) => {
  const { send, detailPath } = await places(context, {
    commons: () =>
      Response.json({
        query: {
          pages: {
            1: {
              imageinfo: [
                { url: 'https://example.com/image.jpg', extmetadata: {} },
              ],
            },
          },
        },
      }),
  });
  const body = await (await send(detailPath)).json();
  assert.equal(body.image, null);
});

test('чужая поездка, отсутствующая сессия и чужой город не вызывают поиск', async (context) => {
  const {
    send,
    path,
    query,
    detailPath,
    cookies,
    requests,
    cities,
    prisma,
    prefix,
  } = await places(context);
  const other = await prisma.city.create({
    data: {
      providerId: `${prefix}-other`,
      name: 'Другой город',
      latitude: 0,
      longitude: 0,
    },
  });
  assert.equal((await send(`${path}${query}`, undefined, null)).status, 401);
  assert.equal(
    (await send(`${path}${query}`, undefined, cookies[1])).status,
    404,
  );
  assert.equal((await send(`${path}?cityId=${other.id}`)).status, 404);
  assert.equal((await send(detailPath, undefined, cookies[1])).status, 404);
  assert.equal(
    (
      await send(
        `${path}?${new URLSearchParams({ cityId: cities[0].id, query: 'ab' })}`,
      )
    ).status,
    400,
  );
  assert.equal(requests.length, 0);
});

test('кеш не обходит отзыв доступа участника', async (context) => {
  const { send, path, query, detailPath, trip, cookies, users, prisma } =
    await places(context);
  await prisma.tripMember.create({
    data: { tripId: trip.id, userId: users[1].id, role: 'VIEWER' },
  });
  assert.equal(
    (await send(`${path}${query}`, undefined, cookies[1])).status,
    200,
  );
  assert.equal((await send(detailPath, undefined, cookies[1])).status, 200);
  await prisma.tripMember.delete({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
  });
  assert.equal(
    (await send(`${path}${query}`, undefined, cookies[1])).status,
    404,
  );
  assert.equal((await send(detailPath, undefined, cookies[1])).status, 404);
});

test('лимит и повреждённый ответ поставщика не кешируются', async (context) => {
  const { send, path, query } = await places(context, {
    provider: (_url, item, _detail, count) =>
      count === 1
        ? new Response(null, { status: 429 })
        : count === 2
          ? new Response('broken')
          : Response.json([item]),
  });
  assert.equal((await send(`${path}${query}`)).status, 429);
  assert.equal((await send(`${path}${query}`)).status, 503);
  assert.equal((await send(`${path}${query}`)).status, 200);
});

test('найденное место добавляется в план с сохранением источника после редактирования и переноса', async (context) => {
  const { send, detailPath, trip } = await places(context);
  const place = await (await send(detailPath)).json();
  const input = {
    title: place.name,
    date: trip.startDate,
    startTime: null,
    durationMinutes: null,
    notes: '',
    placeId: place.id,
    updatedAt: trip.updatedAt,
  };
  const created = await send(`/${trip.id}/itinerary/activities`, input);
  assert.equal(created.status, 201);
  const initial = await created.json();
  assert.equal(initial.activities[0].place.id, place.id);
  const edited = await send(
    `/${trip.id}/itinerary/activities/${initial.activities[0].id}`,
    {
      ...input,
      title: 'Посещение музея',
      date: trip.endDate,
      updatedAt: initial.updatedAt,
    },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(edited.status, 200);
  const result = await edited.json();
  assert.equal(result.activities[0].place.id, place.id);
  assert.equal(result.activities[0].date, trip.endDate);
  assert.equal(result.activities[0].title, 'Посещение музея');
});

test('роль Viewer не добавляет место, чужая дата и устаревшая версия не изменяют план', async (context) => {
  const { send, detailPath, trip, prisma, users, cookies } =
    await places(context);
  const place = await (await send(detailPath)).json();
  const input = {
    title: place.name,
    date: trip.startDate,
    placeId: place.id,
    updatedAt: trip.updatedAt,
  };
  await prisma.tripMember.create({
    data: { tripId: trip.id, userId: users[1].id, role: 'VIEWER' },
  });
  assert.equal(
    (await send(`/${trip.id}/itinerary/activities`, input, cookies[1])).status,
    403,
  );
  assert.equal(
    (
      await send(`/${trip.id}/itinerary/activities`, {
        ...input,
        date: '2099-01-01',
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await send(`/${trip.id}/itinerary/activities`, {
        ...input,
        updatedAt: '2020-01-01T00:00:00.000Z',
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await send(`/${trip.id}/itinerary/activities`, {
        ...input,
        placeId: randomUUID(),
      })
    ).status,
    400,
  );
  assert.equal(await prisma.activity.count({ where: { tripId: trip.id } }), 0);
});

test('без ключа поиск возвращает явную ошибку вместо фиктивного каталога', async (context) => {
  const original = process.env.OPENTRIPMAP_API_KEY;
  delete process.env.OPENTRIPMAP_API_KEY;
  context.after(() => {
    process.env.OPENTRIPMAP_API_KEY = original;
  });
  const { send, path, query, requests } = await places(context);
  const response = await send(`${path}${query}`);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).code, 'PLACES_UNAVAILABLE');
  assert.equal(requests.length, 0);
});
