import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { setup } from './helpers/trips.mjs';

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

test('редактирование меняет параметры и порядок городов без потери точности', async (context) => {
  const { input, send, cities } = await setup(context);
  const original = await (await send('', input)).json();
  const changed = {
    ...input,
    title: 'Изменённые планы',
    startDate: '2027-06-01',
    endDate: '2027-06-10',
    budget: '0.01',
    currency: 'EUR',
    cityIds: [cities[1].id, cities[0].id],
    updatedAt: original.updatedAt,
  };
  const response = await send(
    `/${original.id}`,
    changed,
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  const trip = await response.json();
  assert.equal(trip.title, changed.title);
  assert.equal(trip.currency, 'EUR');
  assert.equal(trip.budget, '0.01');
  assert.equal(trip.startDate, changed.startDate);
  assert.equal(trip.endDate, changed.endDate);
  assert.deepEqual(
    trip.cities.map((city) => city.id),
    changed.cityIds,
  );
  assert.notEqual(trip.updatedAt, original.updatedAt);
  assert.deepEqual(await (await send(`/${trip.id}`)).json(), trip);
});

test('ошибка редактирования не оставляет частично изменённую поездку', async (context) => {
  const { input, send } = await setup(context);
  const trip = await (await send('', input)).json();
  for (const patch of [
    { endDate: '2020-01-01' },
    { cityIds: [randomUUID()] },
    { budget: '-1' },
  ]) {
    const response = await send(
      `/${trip.id}`,
      { ...input, ...patch, updatedAt: trip.updatedAt },
      undefined,
      undefined,
      'PATCH',
    );
    assert.equal(response.status, 400);
    assert.deepEqual(await (await send(`/${trip.id}`)).json(), trip);
  }
});

test('устаревшая форма не перезаписывает новые изменения и не удаляет поездку', async (context) => {
  const { input, send } = await setup(context);
  const original = await (await send('', input)).json();
  const response = await send(
    `/${original.id}`,
    { ...input, title: 'Новые планы', updatedAt: original.updatedAt },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  const latest = await response.json();
  assert.equal(
    (
      await send(
        `/${original.id}`,
        { ...input, updatedAt: original.updatedAt },
        undefined,
        undefined,
        'PATCH',
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await send(
        `/${original.id}`,
        { updatedAt: original.updatedAt },
        undefined,
        undefined,
        'DELETE',
      )
    ).status,
    409,
  );
  assert.deepEqual(await (await send(`/${original.id}`)).json(), latest);
});

test('из двух одновременных правок одной версии сохраняется только одна', async (context) => {
  const { input, send } = await setup(context);
  const original = await (await send('', input)).json();
  const responses = await Promise.all(
    ['Первая правка', 'Вторая правка'].map((title) =>
      send(
        `/${original.id}`,
        { ...input, title, updatedAt: original.updatedAt },
        undefined,
        undefined,
        'PATCH',
      ),
    ),
  );
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [200, 409],
  );
  const saved = await responses
    .find((response) => response.status === 200)
    .json();
  assert.deepEqual(await (await send(`/${original.id}`)).json(), saved);
});

test('чужую поездку нельзя изменить или удалить', async (context) => {
  const { input, send, cookies } = await setup(context);
  const trip = await (await send('', input)).json();
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { ...input, title: 'Чужая правка', updatedAt: trip.updatedAt },
        cookies[1],
        undefined,
        'PATCH',
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { updatedAt: trip.updatedAt },
        cookies[1],
        undefined,
        'DELETE',
      )
    ).status,
    404,
  );
  assert.deepEqual(await (await send(`/${trip.id}`)).json(), trip);
});

test('удаление убирает поездку из списка и её связи, сохраняя города каталога', async (context) => {
  const { input, send, prisma, cities } = await setup(context);
  const trip = await (await send('', input)).json();
  const response = await send(
    `/${trip.id}`,
    { updatedAt: trip.updatedAt },
    undefined,
    undefined,
    'DELETE',
  );
  assert.equal(response.status, 204);
  assert.equal(await response.text(), '');
  assert.equal((await send(`/${trip.id}`)).status, 404);
  assert.equal((await (await send()).json()).total, 0);
  assert.equal(await prisma.tripCity.count({ where: { tripId: trip.id } }), 0);
  assert.equal(
    await prisma.city.count({
      where: { id: { in: cities.map((city) => city.id) } },
    }),
    cities.length,
  );
});

test('изменение и удаление требуют сессии, правильного Origin и версии', async (context) => {
  const { input, send, cookies } = await setup(context);
  const trip = await (await send('', input)).json();
  const edit = { ...input, updatedAt: trip.updatedAt };
  assert.equal(
    (await send(`/${trip.id}`, edit, null, undefined, 'PATCH')).status,
    401,
  );
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { updatedAt: trip.updatedAt },
        null,
        undefined,
        'DELETE',
      )
    ).status,
    401,
  );
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        edit,
        cookies[0],
        'https://other.example',
        'PATCH',
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { updatedAt: trip.updatedAt },
        cookies[0],
        'https://other.example',
        'DELETE',
      )
    ).status,
    403,
  );
  assert.equal(
    (await send(`/${trip.id}`, input, undefined, undefined, 'PATCH')).status,
    400,
  );
  assert.equal(
    (await send(`/${trip.id}`, {}, undefined, undefined, 'DELETE')).status,
    400,
  );
  assert.deepEqual(await (await send(`/${trip.id}`)).json(), trip);
});

async function setupList(context) {
  const data = await setup(context);
  await data.prisma.city.updateMany({
    where: { id: { in: data.input.cityIds } },
    data: { imageFetchedAt: new Date() },
  });
  return data;
}

test('главная показывает текущие и ближайшие поездки по датам с учётом доступа', async (context) => {
  const { input, send, prisma, users, cookies } = await setupList(context);
  const created = [];
  for (const day of ['20', '16', '14', '10', '18']) {
    const date = '2027-05-' + day;
    const response = await send('', {
      ...input,
      startDate: date,
      endDate: day === '14' ? '2027-05-15' : date,
    });
    created.push(await response.json());
  }
  const path = '/upcoming?date=2027-05-15';
  assert.equal((await send('/upcoming?date=2027-02-29')).status, 400);
  assert.equal((await send(path, undefined, null)).status, 401);
  assert.deepEqual(
    (await (await send(path)).json()).map((trip) => trip.id),
    [created[2].id, created[1].id],
  );
  assert.deepEqual(await (await send(path, undefined, cookies[1])).json(), []);
  await prisma.tripMember.create({
    data: { tripId: created[4].id, userId: users[1].id, role: 'VIEWER' },
  });
  assert.deepEqual(
    (await (await send(path, undefined, cookies[1])).json()).map(
      (trip) => trip.id,
    ),
    [created[4].id],
  );
});

test('статусы поездок учитывают обе границы дат, однодневные поездки и права участников', async (context) => {
  const { input, send, users, cookies, prisma } = await setupList(context);
  const trips = [];
  for (const [from, to] of [
    [11, 15],
    [15, 15],
    [15, 17],
    [16, 18],
    [10, 14],
    [9, 13],
    [25, 28],
  ]) {
    const date = (day) => '2027-05-' + String(day).padStart(2, '0');
    trips.push(
      await (
        await send('', { ...input, startDate: date(from), endDate: date(to) })
      ).json(),
    );
  }
  const get = async (status, cookie) =>
    (await send('?date=2027-05-15&status=' + status, undefined, cookie)).json();
  const active = await get('active');
  assert.equal(active.total, 3);
  assert.deepEqual(
    active.items.map((t) => t.id).sort(),
    trips
      .slice(0, 3)
      .map((t) => t.id)
      .sort(),
  );
  assert.deepEqual(
    (await get('upcoming')).items.map((t) => t.id),
    [trips[3].id, trips[6].id],
  );
  assert.deepEqual(
    (await get('past')).items.map((t) => t.id),
    [trips[4].id, trips[5].id],
  );
  assert.equal((await get('all')).total, 7);
  assert.equal((await get('active', cookies[1])).total, 0);
  await prisma.tripMember.create({
    data: { tripId: trips[0].id, userId: users[1].id, role: 'VIEWER' },
  });
  const shared = await get('active', cookies[1]);
  assert.equal(shared.total, 1);
  assert.equal(shared.items[0].role, 'VIEWER');
  assert.equal(shared.items[0].memberCount, 2);
  assert.equal(shared.items[0].image, null);
  for (const query of [
    '?status=unknown',
    '?status=active',
    '?status=past&date=2027-02-29',
    '?status=active&date=2027-05-15&userId=' + users[1].id,
  ])
    assert.equal((await send(query)).status, 400);
});

test('фильтр применяется до разбивки списка путешествий на страницы', async (context) => {
  const { input, send } = await setupList(context);
  for (let i = 0; i < 13; i++) await send('', input);
  await send('', { ...input, startDate: '2027-04-01', endDate: '2027-04-01' });
  const first = await (await send('?date=2027-05-01&status=upcoming')).json();
  const second = await (
    await send('?date=2027-05-01&status=upcoming&page=2')
  ).json();
  assert.equal(first.total, 13);
  assert.equal(first.items.length, 12);
  assert.equal(second.items.length, 1);
  assert.equal(
    new Set([...first.items, ...second.items].map((t) => t.id)).size,
    13,
  );
});

test('обзор поездки доступен только участникам и не раскрывает почту или приглашения', async (context) => {
  const { input, send, prisma, users, cookies } = await setupList(context);
  const trip = await (await send('', input)).json();
  const path = '/' + trip.id + '/overview';
  assert.equal((await send(path, undefined, null)).status, 401);
  assert.equal((await send(path, undefined, cookies[1])).status, 404);
  const response = await send(path);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const owner = await response.json();
  assert.equal(owner.role, 'OWNER');
  assert.equal(owner.image, null);
  assert.equal(owner.expenses.actualTotal, null);
  assert.deepEqual(owner.activities, []);
  assert.deepEqual(owner.members, [
    { id: users[0].id, name: users[0].name, role: 'OWNER' },
  ]);
  for (const role of ['EDITOR', 'VIEWER']) {
    await prisma.tripMember.create({
      data: { tripId: trip.id, userId: users[1].id, role },
    });
    const shared = await (await send(path, undefined, cookies[1])).json();
    assert.equal(shared.role, role);
    assert.deepEqual(shared.members, [
      ...owner.members,
      { id: users[1].id, name: users[1].name, role },
    ]);
    assert.ok(!('invitations' in shared));
    await prisma.tripMember.deleteMany({ where: { tripId: trip.id } });
    assert.equal((await send(path, undefined, cookies[1])).status, 404);
  }
});

test('обзор сохраняет порядок плана и совпадает со статистикой расходов', async (context) => {
  const { input, send, prisma } = await setupList(context);
  const trip = await (await send('', input)).json();
  const tripId = trip.id;
  const date = new Date(input.startDate);
  await prisma.activity.createMany({
    data: [
      { tripId, date, title: 'Второе', startTime: '08:00', position: 1 },
      {
        tripId,
        date,
        title: 'Первое',
        startTime: '20:00',
        position: 0,
        notes: 'Проверка',
      },
      {
        tripId,
        date: new Date(input.endDate),
        title: 'Последнее',
        position: 0,
      },
    ],
  });
  await prisma.expense.createMany({
    data: [
      {
        tripId,
        title: 'Еда',
        category: 'FOOD',
        plannedAmount: '45.05',
        actualAmount: '0',
      },
      { tripId, title: 'Такси', category: 'TRANSPORT', plannedAmount: '70.10' },
    ],
  });
  const path = '/' + tripId;
  const data = await (await send(path + '/overview')).json();
  assert.equal(data.updatedAt, trip.updatedAt);
  assert.deepEqual(data.cities, trip.cities);
  assert.deepEqual(
    data.activities.map((item) => item.title),
    ['Первое', 'Второе', 'Последнее'],
  );
  assert.equal(data.activities[0].place, null);
  assert.equal(data.activities[0].notes, 'Проверка');
  assert.equal(data.activities[0].date, input.startDate);
  assert.equal(data.expenses.actualTotal, '0.00');
  assert.equal(data.expenses.plannedTotal, '115.15');
  const summary = await (await send(path + '/expenses/summary')).json();
  for (const [key, value] of Object.entries(data.expenses))
    assert.deepEqual(value, summary[key]);
});

test('правка из обзора переносит событие и отклоняет сохранение устаревшей версии', async (context) => {
  const { input, send, prisma, cookies, users } = await setupList(context);
  const trip = await (await send('', input)).json();
  await prisma.tripMember.create({
    data: { tripId: trip.id, userId: users[1].id, role: 'EDITOR' },
  });
  const path = '/' + trip.id + '/itinerary/activities';
  const overview = async (cookie) =>
    (await send('/' + trip.id + '/overview', undefined, cookie)).json();
  const first = await overview();
  const created = await send(path, {
    updatedAt: first.updatedAt,
    title: 'Прогулка',
    date: first.startDate,
    notes: 'Парк',
  });
  assert.equal(created.status, 201);
  const editor = await overview(cookies[1]);
  assert.equal(editor.updatedAt, (await created.json()).updatedAt);
  const activity = editor.activities[0];
  const update = {
    updatedAt: editor.updatedAt,
    title: activity.title,
    date: trip.endDate,
    notes: activity.notes,
    startTime: '12:00',
    durationMinutes: 40,
  };
  const url = path + '/' + activity.id;
  const moved = await send(url, update, cookies[1], undefined, 'PATCH');
  assert.equal(moved.status, 200);
  const stale = await send(
    url,
    { ...update, title: 'Старая версия' },
    cookies[0],
    undefined,
    'PATCH',
  );
  assert.equal(stale.status, 409);
  const latest = await overview();
  assert.equal(latest.updatedAt, (await moved.json()).updatedAt);
  assert.deepEqual(latest.activities, [
    {
      ...activity,
      date: trip.endDate,
      startTime: '12:00',
      durationMinutes: 40,
    },
  ]);
});
