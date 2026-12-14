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
const { JwtService } = require('@nestjs/jwt');

async function setup(context) {
  const app = await createApp({ logger: false });
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api/auth`;
  const email = `auth-test-${randomUUID()}@example.com`;
  const prisma = app.get(PrismaService);
  const input = {
    name: 'Путешественник',
    email,
    password: 'a long test password',
  };
  context.after(async () => {
    try {
      await prisma.user.deleteMany({ where: { email } });
    } finally {
      await app.close();
    }
  });
  const send = (
    path,
    body,
    cookie,
    origin = process.env.WEB_ORIGIN,
    method = body === undefined ? 'GET' : 'POST',
  ) =>
    fetch(`${base}/${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const response = await send('register', input);
  assert.equal(response.status, 201);
  const user = await response.json();
  const cookie = response.headers.get('set-cookie').split(';')[0];
  return { app, prisma, input, user, cookie, send, response };
}

test('регистрация открывает сессию в HttpOnly cookie и возвращает только публичный профиль', async (context) => {
  const { response, cookie, user, send } = await setup(context);
  const header = response.headers.get('set-cookie');
  assert.match(header, /HttpOnly/i);
  assert.match(header, /SameSite=Lax/i);
  assert.match(header, /Path=\/api/i);
  const me = await send('me', undefined, cookie);
  assert.equal(me.status, 200);
  assert.equal(me.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await me.json(), user);
  assert.deepEqual(Object.keys(user).sort(), [
    'createdAt',
    'email',
    'id',
    'name',
  ]);
});

test('вход проверяет пароль, нормализует email и не раскрывает существование аккаунта', async (context) => {
  const { input, user, send } = await setup(context);
  const wrong = await send('login', {
    email: input.email,
    password: 'another wrong password',
  });
  const absent = await send('login', {
    email: 'absent@example.com',
    password: input.password,
  });
  assert.equal(wrong.status, 401);
  assert.equal(absent.status, 401);
  assert.deepEqual(await wrong.json(), await absent.json());
  const login = await send('login', {
    email: ` ${input.email.toUpperCase()} `,
    password: input.password,
  });
  assert.equal(login.status, 200);
  assert.deepEqual(await login.json(), user);
  const cookie = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await send('me', undefined, cookie)).status, 200);
});

test('выход отзывает сессию, повторный выход безопасен и другая сессия сохраняется', async (context) => {
  const { input, cookie, send } = await setup(context);
  const login = await send('login', {
    email: input.email,
    password: input.password,
  });
  const another = login.headers.get('set-cookie').split(';')[0];
  const logout = await send('logout', {}, cookie);
  assert.equal(logout.status, 204);
  assert.match(logout.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i);
  assert.equal((await send('me', undefined, cookie)).status, 401);
  assert.equal((await send('me', undefined, another)).status, 200);
  assert.equal((await send('logout', {}, cookie)).status, 204);
});

test('пустые, поддельные, истёкшие и относящиеся к другому пользователю JWT не дают доступ', async (context) => {
  const { app, user, cookie, send } = await setup(context);
  assert.equal((await send('me')).status, 401);
  assert.equal(
    (await send('me', undefined, 'waypoint_session=invalid')).status,
    401,
  );
  const jwt = app.get(JwtService);
  const claims = jwt.decode(cookie.slice('waypoint_session='.length));
  const expired = await jwt.signAsync(
    { sub: user.id, sid: claims.sid },
    { expiresIn: -1 },
  );
  const other = await jwt.signAsync({ sub: randomUUID(), sid: claims.sid });
  for (const token of [expired, other])
    assert.equal(
      (await send('me', undefined, `waypoint_session=${token}`)).status,
      401,
    );
});

test('истёкшая серверная сессия не даёт доступ с ещё действующим JWT', async (context) => {
  const { user, prisma, cookie, send } = await setup(context);
  await prisma.session.updateMany({
    where: { userId: user.id },
    data: { expiresAt: new Date(0) },
  });
  assert.equal((await send('me', undefined, cookie)).status, 401);
});

test('запрос с чужого сайта не завершает сессию и не создаёт новую', async (context) => {
  const { input, cookie, send } = await setup(context);
  assert.equal(
    (await send('logout', {}, cookie, 'https://other.example')).status,
    403,
  );
  assert.equal(
    (
      await send(
        'login',
        { email: input.email, password: input.password },
        undefined,
        'https://other.example',
      )
    ).status,
    403,
  );
  assert.equal((await send('me', undefined, cookie)).status, 200);
});

test('частые попытки входа ограничиваются', async (context) => {
  const { input, send } = await setup(context);
  for (let attempt = 0; attempt < 5; attempt++)
    assert.equal(
      (
        await send('login', {
          email: input.email,
          password: 'another wrong password',
        })
      ).status,
      401,
    );
  assert.equal(
    (await send('login', { email: input.email, password: input.password }))
      .status,
    429,
  );
});

test('изменение имени сохраняется в профиле без завершения сессии', async (context) => {
  const { user, cookie, send } = await setup(context);
  const response = await send(
    'me',
    { name: '  Новое имя  ' },
    cookie,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), { ...user, name: 'Новое имя' });
  const me = await send('me', undefined, cookie);
  assert.equal(me.status, 200);
  assert.equal((await me.json()).name, 'Новое имя');
});

test('некорректное имя и попытки изменить другие поля отклоняются', async (context) => {
  const { user, cookie, send } = await setup(context);
  for (const body of [
    { name: ' ' },
    { name: 'x'.repeat(81) },
    { name: 'Имя', email: 'another@example.com' },
    { name: 'Имя', role: 'Owner' },
  ]) {
    assert.equal(
      (await send('me', body, cookie, undefined, 'PATCH')).status,
      400,
    );
  }
  assert.deepEqual(await (await send('me', undefined, cookie)).json(), user);
});

test('профиль нельзя изменить без сессии или с чужого сайта', async (context) => {
  const { user, cookie, send } = await setup(context);
  assert.equal(
    (await send('me', { name: 'Новое имя' }, undefined, undefined, 'PATCH'))
      .status,
    401,
  );
  assert.equal(
    (
      await send(
        'me',
        { name: 'Новое имя' },
        cookie,
        'https://other.example',
        'PATCH',
      )
    ).status,
    403,
  );
  assert.deepEqual(await (await send('me', undefined, cookie)).json(), user);
});

test('изменение имени не затрагивает другого пользователя', async (context) => {
  const first = await setup(context);
  const second = await setup(context);
  const response = await first.send(
    'me',
    { name: 'Другое имя' },
    second.cookie,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).id, second.user.id);
  assert.deepEqual(
    await (await first.send('me', undefined, first.cookie)).json(),
    first.user,
  );
});
