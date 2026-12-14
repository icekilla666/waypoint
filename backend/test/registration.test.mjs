import assert from 'node:assert/strict';
import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import { createRequire } from 'node:module';
import { test } from 'node:test';

if (!process.env.TEST_DATABASE_URL) {
  throw new Error(
    'Для интеграционных тестов нужна отдельная TEST_DATABASE_URL',
  );
}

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
  const address = app.getHttpServer().address();
  const prefix = `registration-test-${randomUUID()}`;
  const prisma = app.get(PrismaService);

  context.after(async () => {
    try {
      await prisma.user.deleteMany({
        where: { email: { startsWith: prefix } },
      });
    } finally {
      await app.close();
    }
  });

  const input = {
    name: 'Путешественник',
    email: `${prefix}@example.com`,
    password: 'a long test password',
  };

  return {
    input,
    prisma,
    send: (body) =>
      fetch(`http://127.0.0.1:${address.port}/api/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: process.env.WEB_ORIGIN,
        },
        body: JSON.stringify(body),
      }),
  };
}

test('регистрация сохраняет аккаунт и хеш, не возвращая пароль', async (context) => {
  const { input, prisma, send } = await setup(context);
  const response = await send({
    ...input,
    name: `  ${input.name}  `,
    email: `  ${input.email.toUpperCase()}  `,
  });
  assert.equal(response.status, 201);
  const user = await response.json();
  assert.deepEqual(Object.keys(user).sort(), [
    'createdAt',
    'email',
    'id',
    'name',
  ]);
  assert.equal(user.name, input.name);
  assert.equal(user.email, input.email);

  const stored = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
  });
  assert.notEqual(stored.passwordHash, input.password);
  const [algorithm, n, r, p, salt, hash] = stored.passwordHash.split('$');
  assert.equal(algorithm, 'scrypt');
  assert.equal(n, '32768');
  assert.equal(r, '8');
  assert.equal(p, '3');
  assert.equal(salt.length, 32);
  assert.equal(
    scryptSync(input.password, salt, 64, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: 64 * 1024 * 1024,
    }).toString('hex'),
    hash,
  );
});

test('пустые поля, неверный email, короткий пароль и лишние поля не создают аккаунт', async (context) => {
  const { input, prisma, send } = await setup(context);
  for (const body of [
    {},
    { ...input, email: 'invalid' },
    { ...input, password: 'short' },
    { ...input, name: ' ' },
    { ...input, role: 'Owner' },
  ]) {
    assert.equal((await send(body)).status, 400);
  }
  assert.equal(await prisma.user.count({ where: { email: input.email } }), 0);
});

test('одновременная регистрация с одинаковым email создаёт только один аккаунт', async (context) => {
  const { input, prisma, send } = await setup(context);
  const responses = await Promise.all([
    send(input),
    send({ ...input, email: input.email.toUpperCase() }),
  ]);
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [201, 409],
  );
  assert.equal(await prisma.user.count({ where: { email: input.email } }), 1);
});

test('одинаковые пароли получают разные соли', async (context) => {
  const { input, prisma, send } = await setup(context);
  const secondEmail = input.email.replace('@', '-second@');
  assert.equal((await send(input)).status, 201);
  assert.equal((await send({ ...input, email: secondEmail })).status, 201);
  const users = await prisma.user.findMany({
    where: { email: { in: [input.email, secondEmail] } },
  });
  assert.equal(users.length, 2);
  assert.notEqual(users[0].passwordHash, users[1].passwordHash);
});

test('частые попытки регистрации ограничиваются', async (context) => {
  const { send } = await setup(context);
  for (let attempt = 0; attempt < 5; attempt++) {
    assert.equal((await send({})).status, 400);
  }
  const response = await send({});
  assert.equal(response.status, 429);
  assert.ok(Number(response.headers.get('retry-after')) > 0);
});
