import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { setup } from './helpers/trips.mjs';

async function plan(context) {
  const data = await setup(context);
  const trip = await (await data.send('', data.input)).json();
  const path = `/${trip.id}/itinerary`;
  const activity = {
    title: 'Прогулка',
    date: trip.startDate,
    startTime: '09:30',
    durationMinutes: 45,
    notes: 'Встретиться у входа\nВзять воду',
    updatedAt: trip.updatedAt,
  };
  return { ...data, trip, path, activity };
}

test('новый план возвращает даты поездки и пустой список без выдуманных мероприятий', async (context) => {
  const { send, path, trip } = await plan(context);
  const response = await send(path);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    id: trip.id,
    role: 'OWNER',
    title: trip.title,
    startDate: trip.startDate,
    endDate: trip.endDate,
    updatedAt: trip.updatedAt,
    activities: [],
  });
});

test('мероприятия сохраняют время, длительность и заметки в порядке добавления', async (context) => {
  const { send, path, activity, trip } = await plan(context);
  const first = await send(`${path}/activities`, activity);
  assert.equal(first.status, 201);
  const initial = await first.json();
  assert.notEqual(initial.updatedAt, trip.updatedAt);
  const saved = initial.activities[0];
  assert.equal(saved.title, activity.title);
  assert.equal(saved.date, activity.date);
  assert.equal(saved.startTime, activity.startTime);
  assert.equal(saved.durationMinutes, activity.durationMinutes);
  assert.equal(saved.notes, activity.notes);
  const second = await send(`${path}/activities`, {
    ...activity,
    title: '  Ужин  ',
    startTime: null,
    durationMinutes: null,
    notes: '',
    updatedAt: initial.updatedAt,
  });
  assert.equal(second.status, 201);
  const latest = await second.json();
  assert.deepEqual(
    latest.activities.map((item) => item.title),
    ['Прогулка', 'Ужин'],
  );
  assert.equal(latest.activities[1].startTime, null);
  assert.equal(latest.activities[1].durationMinutes, null);
  assert.equal(latest.activities[1].notes, '');
  assert.deepEqual(await (await send(path)).json(), latest);
});

test('неверные поля и даты вне поездки не меняют план и его версию', async (context) => {
  const { send, path, activity, trip, prisma } = await plan(context);
  for (const patch of [
    { title: '' },
    { title: 'x'.repeat(121) },
    { date: '2027-02-29' },
    { date: '2027-05-09' },
    { date: '2027-05-16' },
    { startTime: '24:00' },
    { startTime: '12:60' },
    { startTime: '9:30' },
    { durationMinutes: 0 },
    { durationMinutes: 1.5 },
    { durationMinutes: 1441 },
    { notes: 'x'.repeat(5001) },
    { position: 99 },
    { tripId: randomUUID() },
  ])
    assert.equal(
      (await send(`${path}/activities`, { ...activity, ...patch })).status,
      400,
    );
  const unchanged = await (await send(path)).json();
  assert.equal(unchanged.updatedAt, trip.updatedAt);
  assert.deepEqual(unchanged.activities, []);
  assert.equal(await prisma.activity.count({ where: { tripId: trip.id } }), 0);
});

test('редактирование переносит мероприятие в конец другого дня и позволяет очистить необязательные поля', async (context) => {
  const { send, path, activity } = await plan(context);
  const first = await (await send(`${path}/activities`, activity)).json();
  const second = await (
    await send(`${path}/activities`, {
      ...activity,
      title: 'Второй день',
      date: '2027-05-11',
      updatedAt: first.updatedAt,
    })
  ).json();
  const id = first.activities[0].id;
  const response = await send(
    `${path}/activities/${id}`,
    {
      ...activity,
      title: 'Изменённая прогулка',
      date: '2027-05-11',
      startTime: null,
      durationMinutes: null,
      notes: '',
      updatedAt: second.updatedAt,
    },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  const edited = await response.json();
  assert.deepEqual(
    edited.activities.map((item) => item.title),
    ['Второй день', 'Изменённая прогулка'],
  );
  assert.ok(edited.activities.every((item) => item.date === '2027-05-11'));
  const moved = edited.activities[1];
  assert.equal(moved.id, id);
  assert.equal(moved.startTime, null);
  assert.equal(moved.durationMinutes, null);
  assert.equal(moved.notes, '');
  const removed = await send(
    `${path}/activities/${id}`,
    { updatedAt: edited.updatedAt },
    undefined,
    undefined,
    'DELETE',
  );
  assert.equal(removed.status, 200);
  assert.deepEqual(
    (await removed.json()).activities.map((item) => item.title),
    ['Второй день'],
  );
});

test('план, его создание, изменение и удаление закрыты от другого пользователя', async (context) => {
  const { send, path, activity, cookies } = await plan(context);
  const saved = await (await send(`${path}/activities`, activity)).json();
  const body = { ...activity, updatedAt: saved.updatedAt };
  assert.equal((await send(path, undefined, cookies[1])).status, 404);
  assert.equal(
    (await send(`${path}/activities`, body, cookies[1])).status,
    404,
  );
  const url = `${path}/activities/${saved.activities[0].id}`;
  assert.equal(
    (await send(url, body, cookies[1], undefined, 'PATCH')).status,
    404,
  );
  assert.equal(
    (
      await send(
        url,
        { updatedAt: saved.updatedAt },
        cookies[1],
        undefined,
        'DELETE',
      )
    ).status,
    404,
  );
  assert.deepEqual(await (await send(path)).json(), saved);
});

test('мероприятие нельзя изменить через другую собственную поездку', async (context) => {
  const { send, path, activity, input } = await plan(context);
  const saved = await (await send(`${path}/activities`, activity)).json();
  const another = await (
    await send('', { ...input, title: 'Другая поездка' })
  ).json();
  const url = `/${another.id}/itinerary/activities/${saved.activities[0].id}`;
  assert.equal(
    (
      await send(
        url,
        { ...activity, updatedAt: another.updatedAt },
        undefined,
        undefined,
        'PATCH',
      )
    ).status,
    404,
  );
  assert.equal(
    (
      await send(
        url,
        { updatedAt: another.updatedAt },
        undefined,
        undefined,
        'DELETE',
      )
    ).status,
    404,
  );
  assert.deepEqual(await (await send(path)).json(), saved);
  assert.equal(
    (await (await send(`/${another.id}`)).json()).updatedAt,
    another.updatedAt,
  );
});

test('единая версия защищает мероприятия и параметры поездки от устаревших изменений', async (context) => {
  const { send, path, trip, activity, input } = await plan(context);
  const saved = await (await send(`${path}/activities`, activity)).json();
  assert.equal((await send(`${path}/activities`, activity)).status, 409);
  assert.equal(
    (
      await send(
        `${path}/activities/${saved.activities[0].id}`,
        activity,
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
        `${path}/activities/${saved.activities[0].id}`,
        { updatedAt: trip.updatedAt },
        undefined,
        undefined,
        'DELETE',
      )
    ).status,
    409,
  );
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { ...input, updatedAt: trip.updatedAt },
        undefined,
        undefined,
        'PATCH',
      )
    ).status,
    409,
  );
  assert.deepEqual(await (await send(path)).json(), saved);
});

test('сокращение дат не оставляет мероприятия за пределами поездки и не удаляет их', async (context) => {
  const { send, path, trip, activity, input } = await plan(context);
  const saved = await (
    await send(`${path}/activities`, { ...activity, date: trip.endDate })
  ).json();
  const response = await send(
    `/${trip.id}`,
    { ...input, endDate: '2027-05-14', updatedAt: saved.updatedAt },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, 'ACTIVITIES_OUTSIDE_DATES');
  assert.deepEqual(await (await send(path)).json(), saved);
  const extended = await send(
    `/${trip.id}`,
    { ...input, endDate: '2027-05-16', updatedAt: saved.updatedAt },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(extended.status, 200);
  const latest = await extended.json();
  assert.equal(latest.endDate, '2027-05-16');
  assert.equal((await (await send(path)).json()).activities.length, 1);
});

test('одновременное добавление с одной версией сохраняет одно мероприятие', async (context) => {
  const { send, path, activity } = await plan(context);
  const results = await Promise.all(
    ['Первое', 'Второе'].map((title) =>
      send(`${path}/activities`, { ...activity, title }),
    ),
  );
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
  const saved = await results.find((result) => result.status === 201).json();
  assert.deepEqual(await (await send(path)).json(), saved);
  assert.equal(saved.activities.length, 1);
});

test('удаление поездки удаляет её мероприятия', async (context) => {
  const { send, path, trip, activity, prisma } = await plan(context);
  const saved = await (await send(`${path}/activities`, activity)).json();
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { updatedAt: saved.updatedAt },
        undefined,
        undefined,
        'DELETE',
      )
    ).status,
    204,
  );
  assert.equal(await prisma.activity.count({ where: { tripId: trip.id } }), 0);
  assert.equal((await send(path)).status, 404);
});

test('запросы плана требуют сессию, свой Origin и версию', async (context) => {
  const { send, path, activity, cookies } = await plan(context);
  assert.equal((await send(path, undefined, null)).status, 401);
  assert.equal((await send(`${path}/activities`, activity, null)).status, 401);
  assert.equal(
    (
      await send(
        `${path}/activities`,
        activity,
        cookies[0],
        'https://other.example',
      )
    ).status,
    403,
  );
  const { updatedAt, ...withoutVersion } = activity;
  assert.ok(updatedAt);
  assert.equal((await send(`${path}/activities`, withoutVersion)).status, 400);
});

test('лимит плана отклоняет лишнее мероприятие без изменения существующих данных', async (context) => {
  const { send, path, activity, trip, prisma } = await plan(context);
  await prisma.activity.createMany({
    data: Array.from({ length: 500 }, (_, position) => ({
      tripId: trip.id,
      date: new Date(trip.startDate),
      title: `Тестовое мероприятие ${position}`,
      position,
    })),
  });
  assert.equal((await send(`${path}/activities`, activity)).status, 400);
  const saved = await (await send(path)).json();
  assert.equal(saved.activities.length, 500);
  assert.equal(saved.updatedAt, trip.updatedAt);
});

async function populatedPlan(context) {
  const data = await plan(context);
  let latest;
  for (const [index, title] of ['Прогулка', 'Обед', 'Музей'].entries()) {
    latest = await (
      await data.send(`${data.path}/activities`, {
        ...data.activity,
        title,
        date: index === 2 ? '2027-05-11' : data.trip.startDate,
        updatedAt: latest?.updatedAt ?? data.trip.updatedAt,
      })
    ).json();
  }
  return { ...data, latest };
}

test('порядок сохраняется между днями без потери заметок и времени', async (context) => {
  const { send, path, latest } = await populatedPlan(context);
  const [walk, lunch, museum] = latest.activities;
  const response = await send(
    `${path}/order`,
    {
      updatedAt: latest.updatedAt,
      activities: [
        { id: lunch.id, date: lunch.date },
        { id: museum.id, date: museum.date },
        { id: walk.id, date: museum.date },
      ],
    },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.notEqual(saved.updatedAt, latest.updatedAt);
  assert.deepEqual(
    saved.activities.map((activity) => activity.id),
    [lunch.id, museum.id, walk.id],
  );
  assert.deepEqual(
    saved.activities.map((activity) => activity.position),
    [0, 0, 1],
  );
  assert.equal(saved.activities[2].date, museum.date);
  for (const before of latest.activities) {
    const after = saved.activities.find(
      (activity) => activity.id === before.id,
    );
    for (const field of ['title', 'notes', 'startTime', 'durationMinutes'])
      assert.equal(after[field], before[field]);
  }
  assert.deepEqual(await (await send(path)).json(), saved);
});

test('перестановка внутри дня и перенос в пустой день сохраняют уникальные позиции', async (context) => {
  const { send, path, latest } = await populatedPlan(context);
  const [walk, lunch, museum] = latest.activities;
  const response = await send(
    `${path}/order`,
    {
      updatedAt: latest.updatedAt,
      activities: [lunch, walk, { ...museum, date: '2027-05-12' }].map(
        ({ id, date }) => ({ id, date }),
      ),
    },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.deepEqual(
    saved.activities.map((activity) => activity.id),
    [lunch.id, walk.id, museum.id],
  );
  assert.deepEqual(
    saved.activities.map((activity) => activity.position),
    [0, 1, 0],
  );
  assert.equal(saved.activities[2].date, '2027-05-12');
});

test('пропуск, дублирование, чужой идентификатор и неверная дата отклоняют всю перестановку', async (context) => {
  const { send, path, latest } = await populatedPlan(context);
  const items = latest.activities.map(({ id, date }) => ({ id, date }));
  for (const activities of [
    items.slice(1),
    [items[0], items[0], items[2]],
    [{ id: randomUUID(), date: items[0].date }, ...items.slice(1)],
    [{ ...items[0], date: '2027-05-09' }, ...items.slice(1)],
    [{ ...items[0], date: '2027-05-16' }, ...items.slice(1)],
    [{ ...items[0], position: 99 }, ...items.slice(1)],
  ]) {
    const response = await send(
      `${path}/order`,
      { activities, updatedAt: latest.updatedAt },
      undefined,
      undefined,
      'PATCH',
    );
    assert.equal(response.status, 400);
    assert.deepEqual(await (await send(path)).json(), latest);
  }
});

test('перестановка защищена сессией, владельцем, Origin и версией', async (context) => {
  const { send, path, latest, cookies, trip } = await populatedPlan(context);
  const activities = latest.activities.map(({ id, date }) => ({ id, date }));
  const body = { activities, updatedAt: latest.updatedAt };
  assert.equal(
    (await send(`${path}/order`, body, null, undefined, 'PATCH')).status,
    401,
  );
  assert.equal(
    (await send(`${path}/order`, body, cookies[1], undefined, 'PATCH')).status,
    404,
  );
  assert.equal(
    (
      await send(
        `${path}/order`,
        body,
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
        `${path}/order`,
        { activities, updatedAt: trip.updatedAt },
        undefined,
        undefined,
        'PATCH',
      )
    ).status,
    409,
  );
  assert.equal(
    (await send(`${path}/order`, { activities }, undefined, undefined, 'PATCH'))
      .status,
    400,
  );
  assert.deepEqual(await (await send(path)).json(), latest);
});

test('из двух одновременных перестановок сохраняется одна целая версия плана', async (context) => {
  const { send, path, latest } = await populatedPlan(context);
  const items = latest.activities.map(({ id, date }) => ({ id, date }));
  const responses = await Promise.all(
    [items, [...items].reverse()].map((activities) =>
      send(
        `${path}/order`,
        { activities, updatedAt: latest.updatedAt },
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
  assert.deepEqual(await (await send(path)).json(), saved);
  assert.equal(saved.activities.length, 3);
});

test('массовая перестановка 500 мероприятий завершается без конфликтов уникальности', async (context) => {
  const { send, path, trip, prisma } = await plan(context);
  await prisma.activity.createMany({
    data: Array.from({ length: 500 }, (_, position) => ({
      tripId: trip.id,
      date: new Date(trip.startDate),
      title: `Тестовое мероприятие ${position}`,
      position,
    })),
  });
  const before = await (await send(path)).json();
  const activities = [...before.activities]
    .reverse()
    .map(({ id, date }, index) => ({
      id,
      date: index % 2 ? date : trip.endDate,
    }));
  const response = await send(
    `${path}/order`,
    { activities, updatedAt: before.updatedAt },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  const saved = await response.json();
  assert.equal(saved.activities.length, 500);
  assert.equal(
    new Set(saved.activities.map((activity) => activity.id)).size,
    500,
  );
  for (const date of [trip.startDate, trip.endDate]) {
    const day = saved.activities.filter((activity) => activity.date === date);
    assert.deepEqual(
      day.map((activity) => activity.id),
      activities
        .filter((activity) => activity.date === date)
        .map((activity) => activity.id),
    );
    assert.deepEqual(
      day.map((activity) => activity.position),
      Array.from({ length: 250 }, (_, index) => index),
    );
  }
});
