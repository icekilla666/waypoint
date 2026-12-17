import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setup } from './helpers/trips.mjs';

async function sharing(context) {
  const data = await setup(context);
  const trip = await (await data.send('', data.input)).json();
  const path = `/${trip.id}/sharing`;
  const input = {
    email: data.users[1].email,
    role: 'EDITOR',
    updatedAt: trip.updatedAt,
  };
  return { ...data, trip, path, invitation: input };
}

test('приглашение сохраняет хеш вместо секрета и скрывает его в списке', async (context) => {
  const { send, path, invitation, prisma, trip } = await sharing(context);
  const response = await send(`${path}/invitations`, {
    ...invitation,
    email: ` ${invitation.email.toUpperCase()} `,
  });
  assert.equal(response.status, 201);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const created = await response.json();
  assert.match(created.token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(created.email, invitation.email);
  assert.notEqual(created.updatedAt, trip.updatedAt);
  assert.ok(Date.parse(created.expiresAt) > Date.now() + 6 * 86400_000);
  assert.ok(Date.parse(created.expiresAt) <= Date.now() + 7 * 86400_000);
  const stored = await prisma.tripInvitation.findUniqueOrThrow({
    where: { id: created.id },
  });
  assert.equal(
    stored.tokenHash,
    createHash('sha256').update(created.token).digest('hex'),
  );
  assert.ok(!JSON.stringify(stored).includes(created.token));
  const list = await (await send(path)).json();
  assert.equal(list.role, 'OWNER');
  assert.equal(list.members[0].role, 'OWNER');
  assert.equal(list.invitations.length, 1);
  assert.ok(!JSON.stringify(list).includes(created.token));
  assert.ok(!JSON.stringify(list).includes(stored.tokenHash));
});

for (const role of ['EDITOR', 'VIEWER'])
  test(`принятие приглашения выдаёт только роль ${role}`, async (context) => {
    const { send, path, invitation, trip, cookies, users, prisma } =
      await sharing(context);
    const created = await (
      await send(`${path}/invitations`, { ...invitation, role })
    ).json();
    const preview = await send(
      '/invitations/preview',
      { token: created.token },
      cookies[1],
    );
    assert.equal(preview.status, 200);
    assert.deepEqual(await preview.json(), {
      title: trip.title,
      ownerName: users[0].name,
      role,
      expiresAt: created.expiresAt,
    });
    const accepted = await send(
      '/invitations/accept',
      { token: created.token },
      cookies[1],
    );
    assert.equal(accepted.status, 200);
    assert.deepEqual(await accepted.json(), { id: trip.id, role });
    assert.equal(
      (await (await send(`/${trip.id}`, undefined, cookies[1])).json()).role,
      role,
    );
    const member = await prisma.tripMember.findUniqueOrThrow({
      where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
    });
    assert.equal(member.role, role);
    assert.ok(
      (
        await prisma.tripInvitation.findUniqueOrThrow({
          where: { id: created.id },
        })
      ).acceptedAt,
    );
    assert.equal(
      (await send('/invitations/accept', { token: created.token }, cookies[1]))
        .status,
      404,
    );
    const publicList = await (await send(path, undefined, cookies[1])).json();
    assert.ok(publicList.members.every((member) => member.email === null));
    assert.deepEqual(publicList.invitations, []);
  });

test('другой аккаунт, подделанный токен и роль Owner не дают доступ', async (context) => {
  const { send, path, invitation, cookies, prisma, trip } =
    await sharing(context);
  assert.equal(
    (await send(`${path}/invitations`, { ...invitation, role: 'OWNER' }))
      .status,
    400,
  );
  const created = await (await send(`${path}/invitations`, invitation)).json();
  for (const route of ['/invitations/preview', '/invitations/accept']) {
    assert.equal((await send(route, { token: created.token })).status, 404);
    assert.equal(
      (await send(route, { token: 'x'.repeat(43) }, cookies[1])).status,
      404,
    );
  }
  assert.equal(
    (
      await send(
        '/invitations/accept',
        { token: created.token, role: 'OWNER' },
        cookies[1],
      )
    ).status,
    400,
  );
  assert.equal(
    await prisma.tripMember.count({ where: { tripId: trip.id } }),
    0,
  );
});

test('замена, отзыв и истечение срока делают прежнюю ссылку недействительной', async (context) => {
  const { send, path, invitation, cookies, prisma } = await sharing(context);
  const first = await (await send(`${path}/invitations`, invitation)).json();
  const second = await (
    await send(`${path}/invitations`, {
      ...invitation,
      role: 'VIEWER',
      updatedAt: first.updatedAt,
    })
  ).json();
  assert.notEqual(first.token, second.token);
  assert.equal(
    (await send('/invitations/preview', { token: first.token }, cookies[1]))
      .status,
    404,
  );
  assert.ok(
    (await prisma.tripInvitation.findUniqueOrThrow({ where: { id: first.id } }))
      .revokedAt,
  );
  const revoked = await send(
    `${path}/invitations/${second.id}`,
    { updatedAt: second.updatedAt },
    undefined,
    undefined,
    'DELETE',
  );
  assert.equal(revoked.status, 200);
  assert.equal(
    (await send('/invitations/accept', { token: second.token }, cookies[1]))
      .status,
    404,
  );
  const latest = await revoked.json();
  const third = await (
    await send(`${path}/invitations`, {
      ...invitation,
      updatedAt: latest.updatedAt,
    })
  ).json();
  await prisma.tripInvitation.update({
    where: { id: third.id },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  assert.equal(
    (await send('/invitations/preview', { token: third.token }, cookies[1]))
      .status,
    404,
  );
  assert.equal(
    (await send('/invitations/accept', { token: third.token }, cookies[1]))
      .status,
    404,
  );
  assert.deepEqual((await (await send(path)).json()).invitations, []);
});

test('приглашениями управляет только Owner, участники не видят адреса приглашённых', async (context) => {
  const { send, path, invitation, cookies, prisma, trip, users } =
    await sharing(context);
  const created = await (
    await send(`${path}/invitations`, {
      ...invitation,
      email: 'pending@example.com',
    })
  ).json();
  for (const role of ['EDITOR', 'VIEWER']) {
    await prisma.tripMember.upsert({
      where: { tripId_userId: { tripId: trip.id, userId: users[1].id } },
      create: { tripId: trip.id, userId: users[1].id, role },
      update: { role },
    });
    assert.equal(
      (
        await send(
          `${path}/invitations`,
          { ...invitation, updatedAt: created.updatedAt },
          cookies[1],
        )
      ).status,
      403,
    );
    assert.equal(
      (
        await send(
          `${path}/invitations/${created.id}`,
          { updatedAt: created.updatedAt },
          cookies[1],
          undefined,
          'DELETE',
        )
      ).status,
      403,
    );
    const list = await (await send(path, undefined, cookies[1])).json();
    assert.deepEqual(list.invitations, []);
    assert.ok(list.members.every((member) => member.email === null));
  }
});

test('приглашения требуют сессию, свой Origin и актуальную версию', async (context) => {
  const { send, path, invitation, cookies, users } = await sharing(context);
  assert.equal(
    (await send(`${path}/invitations`, invitation, null)).status,
    401,
  );
  assert.equal(
    (
      await send(
        `${path}/invitations`,
        invitation,
        cookies[0],
        'https://other.example',
      )
    ).status,
    403,
  );
  assert.equal(
    (
      await send(`${path}/invitations`, {
        ...invitation,
        email: users[0].email,
      })
    ).status,
    400,
  );
  const created = await (await send(`${path}/invitations`, invitation)).json();
  assert.equal((await send(`${path}/invitations`, invitation)).status, 409);
  assert.equal(
    (
      await send(
        `${path}/invitations/${created.id}`,
        { updatedAt: invitation.updatedAt },
        undefined,
        undefined,
        'DELETE',
      )
    ).status,
    409,
  );
  assert.equal(
    (await send('/invitations/preview', { token: created.token }, null)).status,
    401,
  );
  assert.equal(
    (
      await send(
        '/invitations/accept',
        { token: created.token },
        cookies[1],
        'https://other.example',
      )
    ).status,
    403,
  );
});

test('одно приглашение нельзя принять одновременно дважды', async (context) => {
  const { send, path, invitation, cookies, trip, prisma } =
    await sharing(context);
  const created = await (await send(`${path}/invitations`, invitation)).json();
  const responses = await Promise.all(
    [0, 1].map(() =>
      send('/invitations/accept', { token: created.token }, cookies[1]),
    ),
  );
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [200, 404],
  );
  assert.equal(
    await prisma.tripMember.count({ where: { tripId: trip.id } }),
    1,
  );
});

test('заполненная поездка не принимает новых участников и не меняет версию', async (context) => {
  const { send, path, invitation, cookies, trip, prisma, prefix } =
    await sharing(context);
  const created = await (await send(`${path}/invitations`, invitation)).json();
  const ids = Array.from({ length: 19 }, () => randomUUID());
  await prisma.user.createMany({
    data: ids.map((id, index) => ({
      id,
      email: `${prefix}-fixture-${index}@example.com`,
      name: 'Тестовый участник',
      passwordHash: 'test fixture',
    })),
  });
  await prisma.tripMember.createMany({
    data: ids.map((userId) => ({ tripId: trip.id, userId, role: 'VIEWER' })),
  });
  const accepted = await send(
    '/invitations/accept',
    { token: created.token },
    cookies[1],
  );
  assert.equal(accepted.status, 409);
  assert.equal((await accepted.json()).code, 'MEMBER_LIMIT');
  assert.equal(
    (
      await send(`${path}/invitations`, {
        ...invitation,
        updatedAt: created.updatedAt,
      })
    ).status,
    400,
  );
  assert.equal(
    (await (await send(`/${trip.id}`)).json()).updatedAt,
    created.updatedAt,
  );
});

test('отзыв и принятие ссылки выполняются последовательно без частичного доступа', async (context) => {
  const { send, path, invitation, cookies, trip, prisma } =
    await sharing(context);
  const created = await (await send(`${path}/invitations`, invitation)).json();
  const [revoke, accept] = await Promise.all([
    send(
      `${path}/invitations/${created.id}`,
      { updatedAt: created.updatedAt },
      undefined,
      undefined,
      'DELETE',
    ),
    send('/invitations/accept', { token: created.token }, cookies[1]),
  ]);
  assert.ok(
    (revoke.status === 200 && accept.status === 404) ||
      (revoke.status === 409 && accept.status === 200),
  );
  assert.equal(
    await prisma.tripMember.count({ where: { tripId: trip.id } }),
    accept.status === 200 ? 1 : 0,
  );
});

test('удаление поездки удаляет приглашение, ссылка больше не раскрывает маршрут', async (context) => {
  const { send, path, invitation, cookies, trip, prisma } =
    await sharing(context);
  const created = await (await send(`${path}/invitations`, invitation)).json();
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { updatedAt: created.updatedAt },
        undefined,
        undefined,
        'DELETE',
      )
    ).status,
    204,
  );
  assert.equal(
    await prisma.tripInvitation.count({ where: { tripId: trip.id } }),
    0,
  );
  assert.equal(
    (await send('/invitations/preview', { token: created.token }, cookies[1]))
      .status,
    404,
  );
});
