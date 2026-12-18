import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { randomBytes } from 'node:crypto';
import { URL } from 'node:url';
import { test } from 'node:test';
import { setup } from './helpers/trips.mjs';

process.env.GEOAPIFY_API_KEY = randomBytes(16).toString('hex');
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6VnEAAAAASUVORK5CYII=',
  'base64',
);

async function map(
  context,
  upstream = () =>
    new Response(png, { headers: { 'Content-Type': 'image/png' } }),
) {
  const nativeFetch = fetch;
  let calls = 0;
  context.mock.method(globalThis, 'fetch', (input, options) => {
    if (String(input).startsWith('https://maps.geoapify.com/')) {
      calls++;
      const url = new URL(input);
      assert.equal(url.pathname, '/v1/tile/positron/6/39/23.png');
      assert.equal(
        url.searchParams.get('apiKey'),
        process.env.GEOAPIFY_API_KEY,
      );
      return Promise.resolve(upstream(calls));
    }
    return nativeFetch(input, options);
  });
  const data = await setup(context);
  const trip = await (await data.send('', data.input)).json();
  return {
    ...data,
    trip,
    path: `/${trip.id}/map/tiles/6/39/23`,
    calls: () => calls,
  };
}

test('карта возвращает PNG, скрывает ключ и повторно использует серверный кеш', async (context) => {
  const { send, path, calls } = await map(context);
  const first = await send(path);
  assert.equal(first.status, 200);
  assert.equal(first.headers.get('content-type'), 'image/png');
  assert.equal(first.headers.get('cache-control'), 'private, no-store');
  const bytes = Buffer.from(await first.arrayBuffer());
  assert.deepEqual(bytes, png);
  assert.ok(!bytes.toString().includes(process.env.GEOAPIFY_API_KEY));
  assert.equal((await send(path)).status, 200);
  assert.equal(calls(), 1);
});

test('одинаковые одновременные запросы карты объединяются', async (context) => {
  const { send, path, calls } = await map(context);
  assert.deepEqual(
    (await Promise.all([send(path), send(path)])).map(
      (response) => response.status,
    ),
    [200, 200],
  );
  assert.equal(calls(), 1);
});

test('кеш карты не обходит авторизацию и отзыв доступа участника', async (context) => {
  const { send, path, calls, cookies, trip, prisma, users } =
    await map(context);
  assert.equal((await send(path)).status, 200);
  assert.equal((await send(path, undefined, null)).status, 401);
  assert.equal((await send(path, undefined, cookies[1])).status, 404);
  for (const role of ['EDITOR', 'VIEWER']) {
    await prisma.tripMember.upsert({
      where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
      create: { tripId: trip.id, userId: users[1].id, role },
      update: { role },
    });
    assert.equal((await send(path, undefined, cookies[1])).status, 200);
  }
  await prisma.tripMember.delete({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
  });
  assert.equal((await send(path, undefined, cookies[1])).status, 404);
  assert.equal(calls(), 1);
});

test('неверные координаты карты не отправляются провайдеру', async (context) => {
  const { send, trip, calls } = await map(context);
  for (const suffix of [
    '20/0/0',
    '6/64/0',
    '6/0/64',
    '6/-1/0',
    'NaN/0/0',
    '6/0/1.5',
  ])
    assert.equal((await send(`/${trip.id}/map/tiles/${suffix}`)).status, 400);
  assert.equal(calls(), 0);
});

test('ошибка лимита провайдера не кешируется и не заменяется картинкой-заглушкой', async (context) => {
  const { send, path, calls } = await map(context, (count) =>
    count === 1
      ? new Response(null, { status: 429 })
      : new Response(png, { headers: { 'Content-Type': 'image/png' } }),
  );
  assert.equal((await send(path)).status, 429);
  assert.equal((await send(path)).status, 200);
  assert.equal(calls(), 2);
});

test('неверный тип, повреждённая или слишком большая картинка отклоняются', async (context) => {
  const responses = [
    new Response('<svg></svg>', {
      headers: { 'Content-Type': 'image/svg+xml' },
    }),
    new Response('broken', { headers: { 'Content-Type': 'image/png' } }),
    new Response(Buffer.alloc(512 * 1024 + 1), {
      headers: {
        'Content-Type': 'image/png',
        'Content-Length': String(512 * 1024 + 1),
      },
    }),
  ];
  const { send, path, calls } = await map(
    context,
    (count) => responses[count - 1],
  );
  for (let index = 0; index < responses.length; index++)
    assert.equal((await send(path)).status, 503);
  assert.equal(calls(), responses.length);
});

test('без ключа карта недоступна, внешнего запроса не происходит', async (context) => {
  const original = process.env.GEOAPIFY_API_KEY;
  delete process.env.GEOAPIFY_API_KEY;
  context.after(() => {
    process.env.GEOAPIFY_API_KEY = original;
  });
  const { send, path, calls } = await map(context);
  assert.equal((await send(path)).status, 503);
  assert.equal(calls(), 0);
});
