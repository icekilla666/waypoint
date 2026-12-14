import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { URL, URLSearchParams } from 'node:url';

if (!process.env.TEST_DATABASE_URL)
  throw new Error(
    'Для интеграционных тестов нужна отдельная TEST_DATABASE_URL',
  );
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.WEB_ORIGIN = 'http://127.0.0.1:3000';
process.env.GEOAPIFY_API_KEY = randomBytes(16).toString('hex');

const require = createRequire(import.meta.url);
const { createApp } = require('../dist/create-app.js');
const { PrismaService } = require('../dist/database/prisma.service.js');

async function setup(context, upstream) {
  const nativeFetch = fetch;
  const providerId = `city-test-${randomUUID()}`;
  let calls = 0;
  context.mock.method(globalThis, 'fetch', async (input, options) => {
    if (String(input).startsWith('https://api.geoapify.com/')) {
      calls++;
      assert.equal(new URL(input).searchParams.get('type'), 'city');
      return upstream(providerId);
    }
    return nativeFetch(input, options);
  });
  const app = await createApp({ logger: false });
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
  const email = `cities-test-${randomUUID()}@example.com`;
  const prisma = app.get(PrismaService);
  context.after(async () => {
    try {
      await prisma.user.deleteMany({ where: { email } });
      await prisma.city.deleteMany({ where: { providerId } });
    } finally {
      await app.close();
    }
  });
  const registration = await nativeFetch(`${base}/auth/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: process.env.WEB_ORIGIN,
    },
    body: JSON.stringify({
      name: 'Путешественник',
      email,
      password: 'a long test password',
    }),
  });
  assert.equal(registration.status, 201);
  const cookie = registration.headers.get('set-cookie').split(';')[0];
  return {
    calls: () => calls,
    prisma,
    search: (query, authenticated = true) =>
      nativeFetch(`${base}/cities?${new URLSearchParams({ query })}`, {
        headers: authenticated ? { Cookie: cookie } : {},
      }),
  };
}

function result(providerId) {
  return {
    place_id: providerId,
    city: 'Тбилиси',
    country: 'Грузия',
    country_code: 'ge',
    lat: 41.6934591,
    lon: 44.8014495,
    result_type: 'city',
  };
}

test('поиск сохраняет города и координаты провайдера, повторные запросы используют кеш', async (context) => {
  const state = await setup(context, (id) =>
    Response.json({ results: [result(id)] }),
  );
  const first = await state.search('Тбилиси');
  assert.equal(first.status, 200);
  const cities = await first.json();
  assert.equal(cities.length, 1);
  assert.equal(cities[0].name, 'Тбилиси');
  assert.equal(cities[0].latitude, 41.6934591);
  assert.equal(cities[0].longitude, 44.8014495);
  assert.equal(cities[0].region, null);
  assert.ok(cities[0].id);
  assert.ok(!JSON.stringify(cities).includes(process.env.GEOAPIFY_API_KEY));
  assert.deepEqual(await (await state.search('  ТБИЛИСИ  ')).json(), cities);
  assert.equal(state.calls(), 1);
  assert.equal(
    (await state.prisma.city.findUniqueOrThrow({ where: { id: cities[0].id } }))
      .country,
    'Грузия',
  );
});

test('одновременные одинаковые запросы объединяются', async (context) => {
  const state = await setup(context, (id) =>
    Response.json({ results: [result(id)] }),
  );
  const responses = await Promise.all([
    state.search('Тбилиси'),
    state.search('Тбилиси'),
  ]);
  assert.deepEqual(
    responses.map((response) => response.status),
    [200, 200],
  );
  assert.equal(state.calls(), 1);
});

test('неполные записи, неверные координаты и другие типы мест не попадают в каталог', async (context) => {
  const state = await setup(context, (id) =>
    Response.json({
      results: [
        result(id),
        result(id),
        { ...result(`${id}-invalid`), lat: 200 },
        { ...result(`${id}-country`), result_type: 'country' },
        {},
      ],
    }),
  );
  const response = await state.search('Тбилиси');
  assert.equal(response.status, 200);
  assert.equal((await response.json()).length, 1);
});

test('пустой ответ провайдера остаётся пустым', async (context) => {
  const state = await setup(context, () => Response.json({ results: [] }));
  assert.deepEqual(await (await state.search('Ничего')).json(), []);
});

test('ошибки провайдера не превращаются в выдуманные результаты', async (context) => {
  const state = await setup(context, () => new Response(null, { status: 429 }));
  assert.equal((await state.search('Тбилиси')).status, 429);
  assert.equal(state.calls(), 1);
});

test('неверный ответ провайдера возвращает ошибку, а не пустой каталог', async (context) => {
  const state = await setup(context, () => Response.json({ unexpected: true }));
  assert.equal((await state.search('Тбилиси')).status, 503);
});

test('для поиска нужна сессия и корректное название', async (context) => {
  const state = await setup(context, () => Response.json({ results: [] }));
  assert.equal((await state.search('Тбилиси', false)).status, 401);
  assert.equal((await state.search('x')).status, 400);
  assert.equal((await state.search('x'.repeat(101))).status, 400);
  assert.equal(state.calls(), 0);
});

test('полностью непригодные результаты провайдера не выдаются за отсутствие городов', async (context) => {
  const state = await setup(context, () => Response.json({ results: [{}] }));
  assert.equal((await state.search('Тбилиси')).status, 503);
});
