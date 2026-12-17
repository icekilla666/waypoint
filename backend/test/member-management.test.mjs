import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setup } from './helpers/trips.mjs';

async function participant(context, role = 'EDITOR') {
  const data = await setup(context);
  const original = await (await data.send('', data.input)).json();
  const invitation = await (
    await data.send(`/${original.id}/sharing/invitations`, {
      email: data.users[1].email,
      role,
      updatedAt: original.updatedAt,
    })
  ).json();
  assert.equal(
    (
      await data.send(
        '/invitations/accept',
        { token: invitation.token },
        data.cookies[1],
      )
    ).status,
    200,
  );
  const trip = await (await data.send(`/${original.id}`)).json();
  return {
    ...data,
    trip,
    invitation,
    path: `/${trip.id}/sharing/members/${data.users[1].id}`,
  };
}

test('Owner меняет роль, действующая сессия сразу получает актуальные права', async (context) => {
  const { send, path, trip, input, cookies } = await participant(context);
  const response = await send(
    path,
    { role: 'VIEWER', updatedAt: trip.updatedAt },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  const latest = await response.json();
  assert.notEqual(latest.updatedAt, trip.updatedAt);
  assert.equal(
    (await (await send(`/${trip.id}`, undefined, cookies[1])).json()).role,
    'VIEWER',
  );
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { ...input, updatedAt: latest.updatedAt },
        cookies[1],
        undefined,
        'PATCH',
      )
    ).status,
    403,
  );
  const promoted = await send(
    path,
    { role: 'EDITOR', updatedAt: latest.updatedAt },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(promoted.status, 200);
  const version = (await promoted.json()).updatedAt;
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { ...input, updatedAt: version },
        cookies[1],
        undefined,
        'PATCH',
      )
    ).status,
    200,
  );
});

test('удаление участника отзывает доступ, сохраняя его мероприятия, расходы и аккаунт', async (context) => {
  const { send, path, trip, input, cookies, invitation, prisma } =
    await participant(context);
  const plan = await (
    await send(
      `/${trip.id}/itinerary/activities`,
      {
        title: 'Общая прогулка',
        date: trip.startDate,
        updatedAt: trip.updatedAt,
      },
      cookies[1],
    )
  ).json();
  const expense = await (
    await send(
      `/${trip.id}/expenses`,
      {
        title: 'Общий билет',
        category: 'TRANSPORT',
        actualAmount: '1.23',
        updatedAt: plan.updatedAt,
      },
      cookies[1],
    )
  ).json();
  const removed = await send(
    path,
    { updatedAt: expense.updatedAt },
    undefined,
    undefined,
    'DELETE',
  );
  assert.equal(removed.status, 200);
  for (const suffix of [
    '',
    '/sharing',
    '/itinerary',
    '/expenses',
    '/expenses/summary',
  ])
    assert.equal(
      (await send(`/${trip.id}${suffix}`, undefined, cookies[1])).status,
      404,
    );
  assert.equal((await (await send('', undefined, cookies[1])).json()).total, 0);
  assert.equal(
    (await send('/invitations/accept', { token: invitation.token }, cookies[1]))
      .status,
    404,
  );
  assert.equal(await prisma.activity.count({ where: { tripId: trip.id } }), 1);
  assert.equal(await prisma.expense.count({ where: { tripId: trip.id } }), 1);
  assert.equal((await send(`/${trip.id}`)).status, 200);
  assert.equal(
    (await send('', { ...input, title: 'Собственное путешествие' }, cookies[1]))
      .status,
    201,
  );
});

for (const role of ['EDITOR', 'VIEWER'])
  test(`${role} не меняет роли и не удаляет участников`, async (context) => {
    const { send, path, trip, cookies, users } = await participant(
      context,
      role,
    );
    assert.equal(
      (
        await send(
          path,
          { role: 'EDITOR', updatedAt: trip.updatedAt },
          cookies[1],
          undefined,
          'PATCH',
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await send(
          path,
          { updatedAt: trip.updatedAt },
          cookies[1],
          undefined,
          'DELETE',
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await send(
          `/${trip.id}/sharing/members/${users[0].id}`,
          { role: 'VIEWER', updatedAt: trip.updatedAt },
          cookies[1],
          undefined,
          'PATCH',
        )
      ).status,
      403,
    );
  });

test('владельца нельзя понизить, удалить или назначить через поле роли', async (context) => {
  const { send, path, trip, users } = await participant(context);
  const ownerPath = `/${trip.id}/sharing/members/${users[0].id}`;
  for (const [body, method] of [
    [{ role: 'VIEWER', updatedAt: trip.updatedAt }, 'PATCH'],
    [{ updatedAt: trip.updatedAt }, 'DELETE'],
  ]) {
    const response = await send(ownerPath, body, undefined, undefined, method);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, 'OWNER_IMMUTABLE');
  }
  assert.equal(
    (
      await send(
        path,
        { role: 'OWNER', updatedAt: trip.updatedAt },
        undefined,
        undefined,
        'PATCH',
      )
    ).status,
    400,
  );
  assert.equal(
    (
      await send(
        `/${trip.id}/sharing/members/${randomUUID()}`,
        { role: 'EDITOR', updatedAt: trip.updatedAt },
        undefined,
        undefined,
        'PATCH',
      )
    ).status,
    404,
  );
  assert.deepEqual(await (await send(`/${trip.id}`)).json(), trip);
});

test('устаревшая форма, чужой Origin и отсутствие сессии не меняют доступ', async (context) => {
  const { send, path, trip, cookies } = await participant(context);
  const changed = await (
    await send(
      path,
      { role: 'VIEWER', updatedAt: trip.updatedAt },
      undefined,
      undefined,
      'PATCH',
    )
  ).json();
  assert.equal(
    (
      await send(
        path,
        { role: 'EDITOR', updatedAt: trip.updatedAt },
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
        path,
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
        path,
        { role: 'EDITOR', updatedAt: changed.updatedAt },
        null,
        undefined,
        'PATCH',
      )
    ).status,
    401,
  );
  assert.equal(
    (
      await send(
        path,
        { updatedAt: changed.updatedAt },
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
        path,
        { role: 'EDITOR', updatedAt: changed.updatedAt },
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
        path,
        { updatedAt: changed.updatedAt },
        cookies[0],
        'https://other.example',
        'DELETE',
      )
    ).status,
    403,
  );
  assert.equal(
    (await send(path, { role: 'EDITOR' }, undefined, undefined, 'PATCH'))
      .status,
    400,
  );
  assert.equal(
    (await (await send(`/${trip.id}`, undefined, cookies[1])).json()).role,
    'VIEWER',
  );
});

test('одновременная смена роли и правка маршрута не обходят проверку версии', async (context) => {
  const { send, path, trip, input, cookies } = await participant(context);
  const [changed, edited] = await Promise.all([
    send(
      path,
      { role: 'VIEWER', updatedAt: trip.updatedAt },
      undefined,
      undefined,
      'PATCH',
    ),
    send(
      `/${trip.id}`,
      { ...input, title: 'Правка участника', updatedAt: trip.updatedAt },
      cookies[1],
      undefined,
      'PATCH',
    ),
  ]);
  assert.ok(
    (changed.status === 200 && [403, 409].includes(edited.status)) ||
      (changed.status === 409 && edited.status === 200),
  );
  const latest = await (await send(`/${trip.id}`)).json();
  if (changed.status === 409)
    assert.equal(
      (
        await send(
          path,
          { role: 'VIEWER', updatedAt: latest.updatedAt },
          undefined,
          undefined,
          'PATCH',
        )
      ).status,
      200,
    );
  const viewer = await (
    await send(`/${trip.id}`, undefined, cookies[1])
  ).json();
  assert.equal(viewer.role, 'VIEWER');
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { ...input, updatedAt: viewer.updatedAt },
        cookies[1],
        undefined,
        'PATCH',
      )
    ).status,
    403,
  );
});

test('управление участником одной поездки не меняет его доступ к другой', async (context) => {
  const { send, path, trip, input, prisma, users, cookies } =
    await participant(context);
  const another = await (
    await send('', { ...input, title: 'Другая поездка' })
  ).json();
  await prisma.tripMember.create({
    data: { tripId: another.id, userId: users[1].id, role: 'VIEWER' },
  });
  assert.equal(
    (
      await send(
        path,
        { updatedAt: trip.updatedAt },
        undefined,
        undefined,
        'DELETE',
      )
    ).status,
    200,
  );
  assert.equal((await send(`/${trip.id}`, undefined, cookies[1])).status, 404);
  const other = await (
    await send(`/${another.id}`, undefined, cookies[1])
  ).json();
  assert.equal(other.role, 'VIEWER');
  assert.equal((await (await send('', undefined, cookies[1])).json()).total, 1);
});
