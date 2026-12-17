import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { setup } from './helpers/trips.mjs';

async function shared(context, role) {
  const data = await setup(context);
  const trip = await (await data.send('', data.input)).json();
  await data.prisma.tripMember.create({
    data: { tripId: trip.id, userId: data.users[1].id, role },
  });
  return { ...data, trip };
}

for (const role of ['EDITOR', 'VIEWER'])
  test(`${role} читает поездку, маршрут, расходы и статистику`, async (context) => {
    const { send, cookies, trip } = await shared(context, role);
    const list = await (await send('', undefined, cookies[1])).json();
    assert.equal(list.total, 1);
    assert.equal(list.items[0].role, role);
    for (const suffix of ['', '/itinerary', '/expenses', '/expenses/summary']) {
      const response = await send(
        `/${trip.id}${suffix}`,
        undefined,
        cookies[1],
      );
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.role, role);
      assert.ok(!('ownerId' in body));
      assert.ok(!('members' in body));
    }
  });

test('Viewer не меняет параметры, мероприятия, порядок и расходы', async (context) => {
  const { send, cookies, trip, input } = await shared(context, 'VIEWER');
  const activity = {
    title: 'Прогулка',
    date: trip.startDate,
    updatedAt: trip.updatedAt,
  };
  const expense = {
    title: 'Обед',
    category: 'FOOD',
    plannedAmount: '1.00',
    updatedAt: trip.updatedAt,
  };
  for (const [path, body, method] of [
    [`/${trip.id}`, { ...input, updatedAt: trip.updatedAt }, 'PATCH'],
    [`/${trip.id}`, { updatedAt: trip.updatedAt }, 'DELETE'],
    [`/${trip.id}/itinerary/activities`, activity, 'POST'],
    [`/${trip.id}/itinerary/activities/${randomUUID()}`, activity, 'PATCH'],
    [
      `/${trip.id}/itinerary/activities/${randomUUID()}`,
      { updatedAt: trip.updatedAt },
      'DELETE',
    ],
    [
      `/${trip.id}/itinerary/order`,
      { activities: [], updatedAt: trip.updatedAt },
      'PATCH',
    ],
    [`/${trip.id}/expenses`, expense, 'POST'],
    [`/${trip.id}/expenses/${randomUUID()}`, expense, 'PATCH'],
    [
      `/${trip.id}/expenses/${randomUUID()}`,
      { updatedAt: trip.updatedAt },
      'DELETE',
    ],
  ])
    assert.equal(
      (await send(path, body, cookies[1], undefined, method)).status,
      403,
    );
  assert.deepEqual(await (await send(`/${trip.id}`)).json(), trip);
});

test('Editor редактирует поездку и план, но не удаляет саму поездку', async (context) => {
  const { send, cookies, trip, input } = await shared(context, 'EDITOR');
  const updated = await send(
    `/${trip.id}`,
    { ...input, title: 'Общий маршрут', updatedAt: trip.updatedAt },
    cookies[1],
    undefined,
    'PATCH',
  );
  assert.equal(updated.status, 200);
  const changed = await updated.json();
  assert.equal(changed.role, 'EDITOR');
  const activity = await send(
    `/${trip.id}/itinerary/activities`,
    { title: 'Прогулка', date: trip.startDate, updatedAt: changed.updatedAt },
    cookies[1],
  );
  assert.equal(activity.status, 201);
  const plan = await activity.json();
  assert.equal(plan.role, 'EDITOR');
  const expense = await send(
    `/${trip.id}/expenses`,
    {
      title: 'Обед',
      category: 'FOOD',
      actualAmount: '1.23',
      updatedAt: plan.updatedAt,
    },
    cookies[1],
  );
  assert.equal(expense.status, 201);
  const latest = await expense.json();
  const removed = await send(
    `/${trip.id}`,
    { updatedAt: latest.updatedAt },
    cookies[1],
    undefined,
    'DELETE',
  );
  assert.equal(removed.status, 403);
  assert.equal((await removed.json()).code, 'TRIP_OWNER_REQUIRED');
  assert.equal((await send(`/${trip.id}`)).status, 200);
});

test('отзыв доступа и понижение роли действуют на существующую сессию', async (context) => {
  const { send, cookies, trip, input, prisma, users } = await shared(
    context,
    'EDITOR',
  );
  await prisma.tripMember.update({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
    data: { role: 'VIEWER' },
  });
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { ...input, updatedAt: trip.updatedAt },
        cookies[1],
        undefined,
        'PATCH',
      )
    ).status,
    403,
  );
  await prisma.tripMember.delete({
    where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
  });
  for (const suffix of ['', '/itinerary', '/expenses', '/expenses/summary'])
    assert.equal(
      (await send(`/${trip.id}${suffix}`, undefined, cookies[1])).status,
      404,
    );
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { ...input, updatedAt: trip.updatedAt },
        cookies[1],
        undefined,
        'PATCH',
      )
    ).status,
    404,
  );
  assert.equal((await (await send('', undefined, cookies[1])).json()).total, 0);
});

test('список объединяет собственные и общие поездки, владелец сохраняет Owner', async (context) => {
  const { send, cookies, trip, input } = await shared(context, 'EDITOR');
  const own = await (
    await send('', { ...input, title: 'Собственная поездка' }, cookies[1])
  ).json();
  assert.equal(own.role, 'OWNER');
  const list = await (await send('', undefined, cookies[1])).json();
  assert.equal(list.total, 2);
  assert.equal(list.items.find((item) => item.id === trip.id).role, 'EDITOR');
  assert.equal(list.items.find((item) => item.id === own.id).role, 'OWNER');
  assert.equal((await (await send()).json()).total, 1);
});
