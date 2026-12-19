import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

if (!process.env.TEST_DATABASE_URL)
  throw new Error(
    'Для интеграционных тестов нужна отдельная TEST_DATABASE_URL',
  );
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = randomBytes(32).toString('hex');
process.env.WEB_ORIGIN = 'http://127.0.0.1:3000';

const require = createRequire(import.meta.url);
const { createApp } = require('../../dist/create-app.js');
const { PrismaService } = require('../../dist/database/prisma.service.js');

export async function setup(context) {
  const app = await createApp({ logger: false });
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;
  const prisma = app.get(PrismaService);
  const prefix = `trip-test-${randomUUID()}`;
  const emails = [`${prefix}-owner@example.com`, `${prefix}-other@example.com`];
  context.after(async () => {
    try {
      await prisma.user.deleteMany({
        where: { email: { startsWith: prefix } },
      });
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
    method = body === undefined ? 'GET' : 'POST',
  ) =>
    fetch(`${base}/trips${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { input, prisma, cities, users, cookies, send, prefix, base };
}
