import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { randomBytes, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { URL, URLSearchParams } from 'node:url';
import { setup } from './helpers/trips.mjs';

process.env.OPENTRIPMAP_API_KEY = randomBytes(16).toString('hex');
process.env.GEOAPIFY_API_KEY = randomBytes(16).toString('hex');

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
    if (url.hostname === 'www.wikidata.org')
      return Promise.resolve(options.wikidata(url));
    if (url.hostname === 'maps.geoapify.com')
      return Promise.resolve(
        new Response(
          Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6VnEAAAAASUVORK5CYII=',
            'base64',
          ),
          { headers: { 'Content-Type': 'image/png' } },
        ),
      );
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

test('миниатюры с отдельного домена сохраняются вместе с лицензией', async (context) => {
  const { send, detailPath } = await places(context, {
    commons: () =>
      Response.json({
        query: {
          pages: {
            1: {
              imageinfo: [
                {
                  url: 'https://upload.wikimedia.org/wikipedia/commons/a/Test.jpg',
                  thumburl:
                    'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/Test.jpg/960px-Test.jpg',
                  extmetadata: {
                    Artist: { value: 'Фотограф' },
                    LicenseShortName: { value: 'CC BY-SA 4.0' },
                    LicenseUrl: {
                      value: 'https://creativecommons.org/licenses/by-sa/4.0/',
                    },
                  },
                },
              ],
            },
          },
        },
      }),
  });
  const body = await (await send(detailPath)).json();
  assert.ok(body.image.url.startsWith('https://thumb.wikimedia.org/'));
  assert.equal(body.image.author, 'Фотограф');
});

test('пустая фотография повторно проверяется после короткого кеша', async (context) => {
  const { send, detailPath, providerId, prisma, requests } =
    await places(context);
  await prisma.place.create({
    data: {
      providerId,
      name: 'Музей',
      kinds: 'museums',
      latitude: 0.001,
      longitude: 0.002,
      sourceUrl: 'https://opentripmap.com/',
      descriptionUrl: 'https://ru.wikipedia.org/wiki/Test',
      fetchedAt: new Date(Date.now() - 6 * 60_000),
    },
  });
  const body = await (await send(detailPath)).json();
  assert.ok(body.image);
  assert.equal(requests.length, 1);
});

test('временный сбой источника не стирает уже полученную фотографию', async (context) => {
  const { send, detailPath, providerId, prisma } = await places(context, {
    wiki: () => new Response(null, { status: 503 }),
  });
  const imageUrl =
    'https://upload.wikimedia.org/wikipedia/commons/a/ab/Test.jpg';
  await prisma.place.create({
    data: {
      providerId,
      name: 'Музей',
      kinds: 'museums',
      latitude: 0.001,
      longitude: 0.002,
      sourceUrl: 'https://opentripmap.com/',
      descriptionUrl: 'https://ru.wikipedia.org/wiki/Test',
      fetchedAt: new Date(Date.now() - 25 * 3600_000),
      imageUrl,
      imageAuthor: 'Фотограф',
      imageLicense: 'CC BY-SA 4.0',
      imageLicenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      imageSourceUrl: 'https://commons.wikimedia.org/wiki/File:Test.jpg',
    },
  });
  const body = await (await send(detailPath)).json();
  assert.equal(body.image.url, imageUrl);
});

test('общественное достояние использует декларацию из карточки файла без выдуманной лицензии', async (context) => {
  const { send, detailPath } = await places(context, {
    commons: () =>
      Response.json({
        query: {
          pages: {
            1: {
              imageinfo: [
                {
                  url: 'https://upload.wikimedia.org/wikipedia/commons/a/Test.jpg',
                  extmetadata: {
                    Artist: { value: 'Фотограф' },
                    LicenseShortName: { value: 'Public domain' },
                  },
                },
              ],
            },
          },
        },
      }),
  });
  const body = await (await send(detailPath)).json();
  assert.equal(body.image.license, 'Public domain');
  assert.ok(
    body.image.licenseUrl.startsWith(
      'https://commons.wikimedia.org/wiki/File:',
    ),
  );
});

test('место без статьи получает фотографию из своих данных без выдуманного автора и лицензии', async (context) => {
  const { send, detailPath } = await places(context, {
    provider: (_url, item) =>
      Response.json({
        ...item,
        image: 'https://all.culture.ru/uploads/museum.jpg',
      }),
  });
  const body = await (await send(detailPath)).json();
  assert.equal(body.image.url, 'https://all.culture.ru/uploads/museum.jpg');
  assert.equal(body.image.author, null);
  assert.equal(body.image.license, null);
});

test('отдельная страница возвращает полный текст и кеширует его независимо от краткого описания', async (context) => {
  let fullRequests = 0;
  const fullText = 'Первый абзац\n\n== История ==\n\nПолная история места';
  const { send, detailPath, base, cookies } = await places(context, {
    wiki: (url) => {
      const intro = url.searchParams.has('exintro');
      if (!intro) fullRequests++;
      return Response.json({
        query: {
          pages: { 1: { extract: intro ? 'Краткое описание' : fullText } },
        },
      });
    },
  });
  const place = await (await send(detailPath)).json();
  const response = await fetch(`${base}/places/${place.id}`, {
    headers: { Cookie: cookies[0] },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const page = await response.json();
  assert.equal(page.description, 'Краткое описание');
  assert.equal(page.article.text, fullText);
  assert.equal(
    (
      await fetch(`${base}/places/${place.id}`, {
        headers: { Cookie: cookies[0] },
      })
    ).status,
    200,
  );
  assert.equal(fullRequests, 1);
  assert.equal((await fetch(`${base}/places/${place.id}`)).status, 401);
});

test('место без статьи возвращает полное описание из собственных данных', async (context) => {
  const fullText = 'Описание дома-музея\n\nПодробная информация о коллекции';
  const { send, detailPath, base, cookies } = await places(context, {
    provider: (_url, item) =>
      Response.json({ ...item, info: { descr: fullText } }),
  });
  const place = await (await send(detailPath)).json();
  const page = await (
    await fetch(`${base}/places/${place.id}`, {
      headers: { Cookie: cookies[0] },
    })
  ).json();
  assert.equal(page.article.text, fullText);
  assert.equal(page.article.sourceUrl, place.sourceUrl);
});

test('недоступный полный текст не подменяется выдуманной статьёй', async (context) => {
  const { send, detailPath, base, cookies } = await places(context, {
    wiki: (url) =>
      url.searchParams.has('exintro')
        ? Response.json({
            query: { pages: { 1: { extract: 'Краткое описание' } } },
          })
        : new Response(null, { status: 503 }),
  });
  const place = await (await send(detailPath)).json();
  const response = await fetch(`${base}/places/${place.id}`, {
    headers: { Cookie: cookies[0] },
  });
  assert.equal(response.status, 200);
  const page = await response.json();
  assert.equal(page.article, null);
  assert.equal(page.description, 'Краткое описание');
});

test('карта отдельного места требует сессию и проверяет место даже при прогретом кеше', async (context) => {
  const { send, detailPath, base, cookies } = await places(context);
  const place = await (await send(detailPath)).json();
  const path = `${base}/places/${place.id}/tiles/6/32/32`;
  assert.equal((await fetch(path)).status, 401);
  const response = await fetch(path, { headers: { Cookie: cookies[0] } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.equal(
    (
      await fetch(`${base}/places/${randomUUID()}/tiles/6/32/32`, {
        headers: { Cookie: cookies[0] },
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await fetch(`${base}/places/${place.id}/tiles/6/64/32`, {
        headers: { Cookie: cookies[0] },
      })
    ).status,
    400,
  );
});

test('обложка доступна участникам и использует фото места из плана', async (context) => {
  const { send, cookies, trip, prisma, detailPath } = await places(context);
  const path = '/' + trip.id + '/cover';
  assert.equal((await send(path, undefined, cookies[1])).status, 404);
  const place = await (await send(detailPath)).json();
  await prisma.activity.create({
    data: {
      title: place.name,
      date: new Date(trip.startDate),
      position: 1,
      tripId: trip.id,
      placeId: place.id,
    },
  });
  const response = await send(path);
  assert.equal(response.status, 200);
  assert.ok(place.image);
  assert.deepEqual(await response.json(), { image: place.image });
  await prisma.city.update({
    where: { id: trip.cities[0].id },
    data: {
      imageUrl: 'https://upload.wikimedia.org/city.jpg',
      imageSourceUrl: 'https://commons.wikimedia.org/wiki/File:City.jpg',
    },
  });
  const list = await (await send('?date=' + trip.startDate)).json();
  assert.deepEqual(list.items[0].image, place.image);
  assert.deepEqual(list.items[0].cities, trip.cities);
  const upcoming = await (
    await send('/upcoming?date=' + trip.startDate)
  ).json();
  assert.deepEqual(upcoming[0].image, place.image);
  await prisma.activity.create({
    data: {
      tripId: trip.id,
      position: 0,
      date: new Date(trip.startDate),
      title: 'Без места',
    },
  });
  const overview = await (await send('/' + trip.id + '/overview')).json();
  assert.deepEqual(overview.image, place.image);
  assert.deepEqual(overview.activities[1].place.image, place.image);
  assert.equal(overview.activities[1].place.id, place.id);
  assert.ok(!('description' in overview.activities[1].place));
});

test('обложки поездок запрашиваются вместе и повторно используются на главной', async (context) => {
  const batches = [];
  const { send, input, cities } = await places(context, {
    wiki: (url) => {
      const titles = url.searchParams.get('titles').split('|');
      batches.push(titles);
      return Response.json({
        query: {
          pages: {
            1: {
              title: titles[0],
              coordinates: [{ lat: 0, lon: 0, globe: 'earth' }],
              pageimage: 'Trip.jpg',
            },
          },
        },
      });
    },
    commons: () =>
      Response.json({
        query: {
          pages: {
            1: {
              title: 'File:Trip.jpg',
              imageinfo: [
                {
                  url: 'https://upload.wikimedia.org/wikipedia/commons/a/Trip.jpg',
                  extmetadata: {
                    Artist: { value: 'Автор' },
                    LicenseShortName: { value: 'Public domain' },
                  },
                },
              ],
            },
          },
        },
      }),
  });
  await send('', { ...input, cityIds: [cities[1].id] });
  await send('', { ...input, cityIds: [cities[1].id, cities[0].id] });
  const path = '?date=' + input.startDate;
  const list = await (await send(path)).json();
  assert.equal(list.items.length, 3);
  assert.equal(list.items[0].memberCount, 1);
  assert.equal(list.items.filter((t) => t.image?.author === 'Автор').length, 2);
  assert.equal(list.items.filter((t) => !t.image).length, 1);
  assert.deepEqual(await (await send(path)).json(), list);
  const upcoming = await (await send('/upcoming' + path)).json();
  for (const trip of upcoming)
    assert.deepEqual(
      trip.image,
      list.items.find((t) => t.id === trip.id).image,
    );
  assert.deepEqual(batches, [cities.map((city) => city.name)]);
});

for (const nearby of [true, false]) {
  test(
    nearby
      ? 'фото города кешируется вместе с авторством'
      : 'фото одноимённого города с другими координатами исключается',
    async (context) => {
      let calls = 0;
      const { send, trip } = await places(context, {
        wiki: () => {
          calls++;
          return Response.json({
            query: {
              pages: {
                1: {
                  coordinates: [
                    { lat: nearby ? 0 : 20, lon: 0, globe: 'earth' },
                  ],
                  pageimage: 'Test.jpg',
                },
              },
            },
          });
        },
      });
      const path = '/' + trip.id + '/cover';
      const result = await (await send(path)).json();
      if (nearby) assert.equal(result.image.author, 'Автор & фотограф');
      else assert.equal(result.image, null);
      assert.deepEqual(await (await send(path)).json(), result);
      assert.equal(calls, 1);
    },
  );
}

test('гостям доступны только анонсы мест с фото без данных путешественников', async (context) => {
  const { send, detailPath, base } = await places(context);
  const place = await (await send(detailPath)).json();
  const response = await fetch(base + '/places');
  assert.equal(response.status, 200);
  const cards = await response.json();
  assert.ok(cards.length > 0 && cards.length <= 5);
  for (const card of cards) {
    assert.deepEqual(Object.keys(card).sort(), [
      'id',
      'image',
      'name',
      'sourceUrl',
    ]);
    assert.ok(card.image.url && card.image.sourceUrl);
  }
  assert.equal((await fetch(base + '/places/' + place.id)).status, 401);
});

test('направления показывают только города, поддерживают страны и страницы', async (context) => {
  const { base, prisma, prefix, cookies } = await setup(context);
  const headers = { Cookie: cookies[0] };
  const path = base + '/destinations';
  await prisma.city.createMany({
    data: Array.from({ length: 13 }, (_, index) => ({
      providerId: prefix + '-catalog-' + index,
      name: 'Город ' + String(index).padStart(2, '0'),
      country: prefix,
      imageFetchedAt: new Date(),
      latitude: 0,
      longitude: 0,
    })),
  });
  assert.equal((await fetch(path)).status, 401);
  assert.equal((await fetch(path + '?page=0', { headers })).status, 400);
  const getPage = async (page) =>
    (
      await fetch(path + '?country=' + prefix + '&page=' + page, { headers })
    ).json();
  const first = await getPage(1);
  const last = await getPage(2);
  assert.ok(first.countries.includes(prefix));
  assert.equal(first.hasMore, true);
  assert.equal(first.items.length, 12);
  assert.equal(last.hasMore, false);
  assert.equal(last.items.length, 1);
  assert.equal(last.items[0].name, 'Город 12');
  const city = first.items[0];
  assert.deepEqual(Object.keys(city).sort(), [
    'country',
    'countryCode',
    'id',
    'image',
    'latitude',
    'longitude',
    'name',
    'region',
  ]);
  assert.deepEqual(
    await (await fetch(path + '/' + city.id, { headers })).json(),
    city,
  );
});

test('без путешествия можно найти и открыть место, чужая поездка остаётся закрытой', async (context) => {
  const {
    base,
    cookies,
    cities,
    requests,
    send,
    path,
    query,
    providerId,
    prisma,
    users,
  } = await places(context);
  const headers = { Cookie: cookies[1] };
  const url = base + '/destinations/' + cities[0].id + '/places';
  assert.equal((await fetch(url)).status, 401);
  assert.equal(
    (await fetch(url + '?cityId=' + cities[1].id, { headers })).status,
    400,
  );
  assert.equal((await fetch(url + '?category=bad', { headers })).status, 400);
  assert.equal((await fetch(url + '?query=ab', { headers })).status, 400);
  assert.equal(
    (
      await fetch(base + '/destinations/' + randomUUID() + '/places', {
        headers,
      })
    ).status,
    404,
  );
  assert.equal(requests.length, 0);
  const found = await (
    await fetch(url + '?category=museums', { headers })
  ).json();
  assert.equal(found.items[0].providerId, providerId);
  assert.equal(requests[0].params.kinds, 'museums');
  const detail = await (
    await fetch(url + '/' + providerId, { headers })
  ).json();
  assert.equal(detail.providerId, providerId);
  assert.ok(detail.image.url);
  assert.equal(
    (
      await fetch(
        base + '/destinations/' + cities[1].id + '/places/' + providerId,
        { headers },
      )
    ).status,
    404,
  );
  assert.equal((await send(path + query, undefined, cookies[1])).status, 404);
  assert.equal(await prisma.trip.count({ where: { ownerId: users[1].id } }), 0);
});

test('обложка направления проверяет город и не требует создания поездки', async (context) => {
  const { base, cities, cookies } = await places(context, {
    wiki: () =>
      Response.json({
        query: {
          pages: {
            1: {
              coordinates: [{ lat: 0, lon: 0, globe: 'earth' }],
              pageimage: 'Example.jpg',
            },
          },
        },
      }),
  });
  const url = base + '/destinations/' + cities[0].id + '/cover';
  assert.equal((await fetch(url)).status, 401);
  const result = await (
    await fetch(url, { headers: { Cookie: cookies[1] } })
  ).json();
  assert.equal(result.image.author, 'Автор & фотограф');
});

test('двадцать мест загружаются без запросов отдельных карточек, фото сопоставляются по названиям и координатам', async (context) => {
  let wikiCalls = 0;
  let commonsCalls = 0;
  const { send, path, query, requests, providerId } = await places(context, {
    provider: (_url, item) =>
      Response.json(
        Array.from({ length: 20 }, (_, i) => ({
          ...item,
          xid: item.xid + i,
          name: 'Музей ' + i,
        })),
      ),
    wiki: (url) => {
      wikiCalls++;
      assert.equal(url.searchParams.get('titles').split('|').length, 20);
      return Response.json({
        query: {
          redirects: [{ from: 'Музей 9', to: 'Новый музей' }],
          pages: {
            1: {
              title: 'Новый музей',
              pageimage: 'Nine.jpg',
              coordinates: [{ lat: 0.001, lon: 0.002, globe: 'earth' }],
            },
            2: {
              title: 'Музей 3',
              pageimage: 'Three.jpg',
              coordinates: [{ lat: 0.001, lon: 0.002, globe: 'earth' }],
            },
            3: {
              title: 'Музей 5',
              pageimage: 'Far.jpg',
              coordinates: [{ lat: 50, lon: 20, globe: 'earth' }],
            },
          },
        },
      });
    },
    commons: (url) => {
      commonsCalls++;
      assert.equal(
        url.searchParams.get('titles'),
        'File:Three.jpg|File:Nine.jpg',
      );
      const file = (name) => ({
        title: 'File:' + name,
        imageinfo: [
          {
            url: 'https://upload.wikimedia.org/wikipedia/commons/a/' + name,
            extmetadata: {
              Artist: { value: 'Автор' },
              LicenseShortName: { value: 'Public domain' },
            },
          },
        ],
      });
      return Response.json({
        query: { pages: { 1: file('Nine.jpg'), 2: file('Three.jpg') } },
      });
    },
  });
  const result = await (await send(path + query)).json();
  assert.equal(result.items.length, 20);
  assert.equal(result.items[0].providerId, providerId + '3');
  assert.match(result.items[0].image.url, /Three.jpg$/);
  assert.match(result.items[1].image.url, /Nine.jpg$/);
  assert.ok(result.items.slice(2).every((item) => item.image === null));
  assert.deepEqual(await (await send(path + query)).json(), result);
  assert.equal(requests.length, 1);
  assert.equal(wikiCalls, 1);
  assert.equal(commonsCalls, 1);
});

test('готовая фотография попадает в выдачу без повторного обращения за деталями', async (context) => {
  const { send, path, query, detailPath, requests } = await places(context);
  const detail = await (await send(detailPath)).json();
  const result = await (await send(path + query)).json();
  assert.equal(result.items[0].id, detail.id);
  assert.deepEqual(result.items[0].image, detail.image);
  assert.equal(requests.length, 2);
});

test('снимок по идентификатору доступен в выдаче и при открытии места без повторной загрузки', async (context) => {
  let lookups = 0;
  const { send, path, query, detailPath } = await places(context, {
    provider: (url, item, detail) =>
      Response.json(
        url.pathname.includes('/xid/')
          ? { ...detail, wikipedia: undefined }
          : [{ ...item, wikidata: 'Q123' }],
      ),
    wikidata: (url) => {
      lookups++;
      assert.equal(url.searchParams.get('ids'), 'Q123');
      return Response.json({
        entities: {
          Q123: {
            claims: {
              P18: [
                {
                  rank: 'preferred',
                  mainsnak: { datavalue: { value: 'Test.jpg' } },
                },
              ],
            },
          },
        },
      });
    },
  });
  const result = await (await send(path + query)).json();
  assert.ok(result.items[0].image);
  const detail = await (await send(detailPath)).json();
  assert.deepEqual(result.items[0].image, detail.image);
  assert.equal(lookups, 1);
});

test('сетка отбирает фото до пагинации, а список оставляет города без фото в конце', async (context) => {
  let lookups = 0;
  let files = 0;
  const { base, prefix, cookies, prisma } = await places(context, {
    wiki: (url) => {
      lookups++;
      const titles = url.searchParams.get('titles').split('|');
      return Response.json({
        query: {
          pages: Object.fromEntries(
            titles.map((title, i) => [
              i,
              {
                title,
                coordinates: [{ lat: 0, lon: 0, globe: 'earth' }],
                ...(i >= 2 ? { pageimage: 'Photo' + i + '.jpg' } : {}),
              },
            ]),
          ),
        },
      });
    },
    commons: (url) => {
      files++;
      return Response.json({
        query: {
          pages: Object.fromEntries(
            url.searchParams
              .get('titles')
              .split('|')
              .map((title, i) => [
                i,
                {
                  title,
                  imageinfo: [
                    {
                      url:
                        'https://upload.wikimedia.org/wikipedia/commons/a/' +
                        i +
                        '.jpg',
                      extmetadata: {
                        Artist: { value: 'Автор' },
                        LicenseShortName: { value: 'Public domain' },
                      },
                    },
                  ],
                },
              ]),
          ),
        },
      });
    },
  });
  await prisma.city.createMany({
    data: Array.from({ length: 15 }, (_, index) => ({
      providerId: prefix + '-catalog-' + index,
      name: 'Город ' + String(index).padStart(2, '0'),
      country: prefix,
      latitude: 0,
      longitude: 0,
    })),
  });
  const get = async (view, page) =>
    (
      await fetch(
        base +
          '/destinations?country=' +
          prefix +
          '&view=' +
          view +
          '&page=' +
          page,
        { headers: { Cookie: cookies[1] } },
      )
    ).json();
  const first = await get('grid', 1);
  const second = await get('grid', 2);
  assert.equal(first.total, 15);
  assert.equal(first.illustrated, 13);
  assert.equal(first.items.length, 12);
  assert.ok(first.items.every((item) => item.image?.author === 'Автор'));
  assert.equal(second.items.length, 1);
  assert.equal(second.hasMore, false);
  const last = await get('list', 2);
  assert.equal(last.items.length, 3);
  assert.equal(last.items[0].id, second.items[0].id);
  assert.deepEqual(
    last.items.map((c) => !!c.image),
    [true, false, false],
  );
  assert.equal(lookups, 1);
  assert.equal(files, 1);
});
