import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';

if (!process.env.TEST_DATABASE_URL)
  throw new Error(
    'Для интеграционных тестов нужна отдельная TEST_DATABASE_URL',
  );
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.WEB_ORIGIN = 'http://127.0.0.1:3000';

const require = createRequire(import.meta.url);
const { createApp } = require('../dist/create-app.js');
const { PrismaService } = require('../dist/database/prisma.service.js');

async function setup(context) {
  const app = await createApp({ logger: false });
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
  const prisma = app.get(PrismaService);
  const prefix = `trip-test-${randomUUID()}`;
  const emails = [`${prefix}-owner@example.com`, `${prefix}-other@example.com`];
  context.after(async () => {
    try {
      await prisma.user.deleteMany({ where: { email: { in: emails } } });
      await prisma.city.deleteMany({
        where: { providerId: { startsWith: prefix } },
      });
    } finally {
      await app.close();
    }
  });
  const cities = await Promise.all(
    [0, 1].map((index) =>
      prisma.city.create({
        data: {
          providerId: `${prefix}-${index}`,
          name: `Тестовый город ${index + 1}`,
          latitude: index,
          longitude: index,
        },
      }),
    ),
  );
  const users = [];
  const cookies = [];
  for (const email of emails) {
    const response = await fetch(`${base}/auth/register`, {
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
    assert.equal(response.status, 201);
    users.push(await response.json());
    cookies.push(response.headers.get('set-cookie').split(';')[0]);
  }
  const input = {
    title: 'Путешествие для проверки',
    startDate: '2027-05-10',
    endDate: '2027-05-15',
    currency: 'RUB',
    budget: '10000.25',
    cityIds: cities.map((city) => city.id),
  };
  const send = (
    path = '',
    body,
    cookie = cookies[0],
    origin = process.env.WEB_ORIGIN,
  ) =>
    fetch(`${base}/trips${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { input, prisma, cities, users, cookies, send };
}

test('путешествие сохраняет города в выбранном порядке, даты и точный бюджет', async (context) => {
  const { input, prisma, cities, users, send } = await setup(context);
  const response = await send('', {
    ...input,
    title: `  ${input.title}  `,
    budget: '123456789012.34',
    cityIds: [cities[1].id, cities[0].id],
  });
  assert.equal(response.status, 201);
  const trip = await response.json();
  assert.equal(trip.title, input.title);
  assert.equal(trip.startDate, input.startDate);
  assert.equal(trip.endDate, input.endDate);
  assert.equal(trip.budget, '123456789012.34');
  assert.deepEqual(
    trip.cities.map((city) => city.id),
    [cities[1].id, cities[0].id],
  );
  assert.ok(!('ownerId' in trip));
  const stored = await prisma.trip.findUniqueOrThrow({
    where: { id: trip.id },
  });
  assert.equal(stored.ownerId, users[0].id);
  assert.equal(stored.budget.toFixed(2), '123456789012.34');
  assert.deepEqual(await (await send(`/${trip.id}`)).json(), trip);
});

test('неизвестный бюджет, нулевой бюджет и сумма с запятой сохраняются без подстановок', async (context) => {
  const { input, send } = await setup(context);
  for (const [budget, expected] of [
    [null, null],
    ['0', '0.00'],
    ['1,23', '1.23'],
  ]) {
    const response = await send('', { ...input, budget });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).budget, expected);
  }
});

test('ошибочные даты, бюджет, валюта и подмена владельца отклоняются', async (context) => {
  const { input, users, send, prisma } = await setup(context);
  const invalid = [
    { title: ' ' },
    { endDate: '2027-05-01' },
    { startDate: '2027-02-29' },
    { budget: '-1' },
    { budget: '1.111' },
    { budget: 100 },
    { budget: '1000000000000.00' },
    { currency: 'XXX' },
    { cityIds: [] },
    { cityIds: [input.cityIds[0], input.cityIds[0]] },
    { ownerId: users[1].id },
  ];
  for (const patch of invalid)
    assert.equal((await send('', { ...input, ...patch })).status, 400);
  assert.equal(await prisma.trip.count({ where: { ownerId: users[0].id } }), 0);
});

test('неизвестный город не создаёт частичное путешествие', async (context) => {
  const { input, users, send, prisma } = await setup(context);
  assert.equal(
    (await send('', { ...input, cityIds: [input.cityIds[0], randomUUID()] }))
      .status,
    400,
  );
  assert.equal(await prisma.trip.count({ where: { ownerId: users[0].id } }), 0);
});

test('список и карточка не раскрывают путешествия другого пользователя', async (context) => {
  const { input, cookies, send } = await setup(context);
  const created = await send('', input);
  const trip = await created.json();
  const own = await (await send()).json();
  const other = await (await send('', undefined, cookies[1])).json();
  assert.equal(own.total, 1);
  assert.equal(other.total, 0);
  assert.deepEqual(other.items, []);
  assert.equal((await send(`/${trip.id}`, undefined, cookies[1])).status, 404);
  assert.equal((await send(`/${randomUUID()}`)).status, 404);
  assert.equal((await send('/invalid')).status, 404);
});

test('список путешествий разбивается на страницы без пропусков и повторений', async (context) => {
  const { input, send } = await setup(context);
  for (let index = 0; index < 13; index++)
    assert.equal(
      (await send('', { ...input, title: `Путешествие ${index + 1}` })).status,
      201,
    );
  const first = await (await send('?page=1')).json();
  const second = await (await send('?page=2')).json();
  assert.equal(first.total, 13);
  assert.equal(first.pageSize, 12);
  assert.equal(first.items.length, 12);
  assert.equal(second.items.length, 1);
  assert.equal(
    new Set([...first.items, ...second.items].map((trip) => trip.id)).size,
    13,
  );
  assert.deepEqual((await (await send('?page=3')).json()).items, []);
  assert.equal((await send('?page=0')).status, 400);
});

test('создание и чтение требуют сессии, запросы с чужого сайта блокируются', async (context) => {
  const { input, send, cookies } = await setup(context);
  assert.equal((await send('', undefined, null)).status, 401);
  assert.equal((await send('', input, null)).status, 401);
  assert.equal(
    (await send('', input, cookies[0], 'https://other.example')).status,
    403,
  );
});

test('однодневная поездка и високосная дата сохраняются как календарные даты', async (context) => {
  const { input, send } = await setup(context);
  const response = await send('', {
    ...input,
    startDate: '2028-02-29',
    endDate: '2028-02-29',
  });
  assert.equal(response.status, 201);
  const trip = await response.json();
  assert.equal(trip.startDate, '2028-02-29');
  assert.equal(trip.endDate, '2028-02-29');
});
