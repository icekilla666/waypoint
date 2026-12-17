import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { setup } from './helpers/trips.mjs';

async function ledger(context) {
  const data = await setup(context);
  const trip = await (await data.send('', data.input)).json();
  const path = `/${trip.id}/expenses`;
  const expense = {
    title: 'Билет',
    category: 'TRANSPORT',
    date: '2027-01-01',
    plannedAmount: '100.10',
    actualAmount: '120.25',
    notes: 'Заметка\nВторая строка',
    updatedAt: trip.updatedAt,
  };
  return { ...data, trip, path, expense };
}

test('новая поездка возвращает пустые расходы с исходным бюджетом и валютой', async (context) => {
  const { send, path, trip } = await ledger(context);
  const response = await send(path);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    id: trip.id,
    role: 'OWNER',
    title: trip.title,
    currency: trip.currency,
    budget: trip.budget,
    updatedAt: trip.updatedAt,
    items: [],
    total: 0,
    page: 1,
    pageSize: 25,
  });
});

test('расход сохраняет точные суммы, категорию, дату до поездки и заметку', async (context) => {
  const { send, path, trip, expense } = await ledger(context);
  const response = await send(path, {
    ...expense,
    title: '  Билет  ',
    plannedAmount: '999999999999.99',
    actualAmount: '0,01',
  });
  assert.equal(response.status, 201);
  const saved = await response.json();
  assert.notEqual(saved.updatedAt, trip.updatedAt);
  const page = await (await send(path)).json();
  assert.equal(page.updatedAt, saved.updatedAt);
  assert.equal(page.total, 1);
  const item = page.items[0];
  assert.equal(item.id, saved.id);
  assert.equal(item.title, 'Билет');
  assert.equal(item.category, expense.category);
  assert.equal(item.date, expense.date);
  assert.equal(item.plannedAmount, '999999999999.99');
  assert.equal(item.actualAmount, '0.01');
  assert.equal(item.notes, expense.notes);
  assert.ok(!('tripId' in item));
  assert.ok(!('ownerId' in item));
});

test('неизвестные суммы, дата и нулевая трата различаются', async (context) => {
  const { send, path, expense } = await ledger(context);
  let version = expense.updatedAt;
  for (const [plannedAmount, actualAmount] of [
    [null, '0'],
    ['0', null],
    ['1.23', null],
  ]) {
    const saved = await (
      await send(path, {
        ...expense,
        date: null,
        plannedAmount,
        actualAmount,
        updatedAt: version,
      })
    ).json();
    version = saved.updatedAt;
    const { items } = await (await send(path)).json();
    const item = items.find((item) => item.id === saved.id);
    assert.equal(item.date, null);
    assert.equal(
      item.plannedAmount,
      plannedAmount === null ? null : plannedAmount === '0' ? '0.00' : '1.23',
    );
    assert.equal(item.actualAmount, actualAmount === null ? null : '0.00');
  }
});

test('неверные суммы, пустая запись и дополнительные поля не меняют расходы', async (context) => {
  const { send, path, trip, expense } = await ledger(context);
  for (const patch of [
    { title: '' },
    { title: 'x'.repeat(121) },
    { category: 'UNKNOWN' },
    { plannedAmount: null, actualAmount: null },
    { plannedAmount: -1 },
    { plannedAmount: '-1' },
    { actualAmount: '1.111' },
    { actualAmount: '1000000000000.00' },
    { date: '2027-02-29' },
    { notes: 'x'.repeat(5001) },
    { currency: 'USD' },
    { tripId: randomUUID() },
  ])
    assert.equal((await send(path, { ...expense, ...patch })).status, 400);
  const saved = await (await send(path)).json();
  assert.equal(saved.total, 0);
  assert.equal(saved.updatedAt, trip.updatedAt);
});

test('редактирование и удаление расхода сохраняют новую версию списка', async (context) => {
  const { send, path, expense } = await ledger(context);
  const created = await (await send(path, expense)).json();
  const response = await send(
    `${path}/${created.id}`,
    {
      ...expense,
      title: 'Жильё',
      category: 'ACCOMMODATION',
      date: null,
      plannedAmount: null,
      actualAmount: '10.05',
      notes: '',
      updatedAt: created.updatedAt,
    },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 200);
  const edited = await response.json();
  assert.notEqual(edited.updatedAt, created.updatedAt);
  const item = (await (await send(path)).json()).items[0];
  assert.equal(item.category, 'ACCOMMODATION');
  assert.equal(item.actualAmount, '10.05');
  assert.equal(item.plannedAmount, null);
  assert.equal(item.date, null);
  assert.equal(item.notes, '');
  const removed = await send(
    `${path}/${created.id}`,
    { updatedAt: edited.updatedAt },
    undefined,
    undefined,
    'DELETE',
  );
  assert.equal(removed.status, 200);
  const result = await removed.json();
  const empty = await (await send(path)).json();
  assert.equal(empty.total, 0);
  assert.equal(empty.updatedAt, result.updatedAt);
});

test('чужие расходы и подмена поездки недоступны для чтения и изменений', async (context) => {
  const { send, path, expense, cookies, input } = await ledger(context);
  const created = await (await send(path, expense)).json();
  const latest = { ...expense, updatedAt: created.updatedAt };
  assert.equal((await send(path, undefined, cookies[1])).status, 404);
  assert.equal((await send(path, latest, cookies[1])).status, 404);
  assert.equal(
    (
      await send(
        `${path}/${created.id}`,
        latest,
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
        `${path}/${created.id}`,
        { updatedAt: created.updatedAt },
        cookies[1],
        undefined,
        'DELETE',
      )
    ).status,
    404,
  );
  const another = await (
    await send('', { ...input, title: 'Другая поездка' })
  ).json();
  const wrongPath = `/${another.id}/expenses/${created.id}`;
  assert.equal(
    (
      await send(
        wrongPath,
        { ...expense, updatedAt: another.updatedAt },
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
        wrongPath,
        { updatedAt: another.updatedAt },
        undefined,
        undefined,
        'DELETE',
      )
    ).status,
    404,
  );
  assert.equal((await (await send(path)).json()).total, 1);
  assert.equal(
    (await (await send(`/${another.id}`)).json()).updatedAt,
    another.updatedAt,
  );
});

test('устаревшая версия не перезаписывает суммы и не удаляет расход', async (context) => {
  const { send, path, trip, expense, input } = await ledger(context);
  const created = await (await send(path, expense)).json();
  const before = await (await send(path)).json();
  assert.equal((await send(path, expense)).status, 409);
  assert.equal(
    (
      await send(
        `${path}/${created.id}`,
        expense,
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
        `${path}/${created.id}`,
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
  assert.deepEqual(await (await send(path)).json(), before);
});

test('расходы разбиваются на страницы без пропусков и повторений', async (context) => {
  const { send, path, trip, prisma } = await ledger(context);
  await prisma.expense.createMany({
    data: Array.from({ length: 26 }, (_, index) => ({
      tripId: trip.id,
      title: `Тестовая трата ${index}`,
      category: 'OTHER',
      plannedAmount: '1.01',
    })),
  });
  const first = await (await send(path)).json();
  const second = await (await send(`${path}?page=2`)).json();
  assert.equal(first.total, 26);
  assert.equal(first.items.length, 25);
  assert.equal(second.items.length, 1);
  assert.equal(
    new Set([...first.items, ...second.items].map((item) => item.id)).size,
    26,
  );
  assert.deepEqual((await (await send(`${path}?page=3`)).json()).items, []);
  assert.equal((await send(`${path}?page=0`)).status, 400);
});

test('расходы требуют сессию, свой Origin и версию', async (context) => {
  const { send, path, expense, cookies } = await ledger(context);
  assert.equal((await send(path, undefined, null)).status, 401);
  assert.equal((await send(path, expense, null)).status, 401);
  assert.equal(
    (await send(path, expense, cookies[0], 'https://other.example')).status,
    403,
  );
  const created = await (await send(path, expense)).json();
  const body = { ...expense, updatedAt: created.updatedAt };
  assert.equal(
    (await send(`${path}/${created.id}`, body, null, undefined, 'PATCH'))
      .status,
    401,
  );
  assert.equal(
    (
      await send(
        `${path}/${created.id}`,
        { updatedAt: created.updatedAt },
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
        `${path}/${created.id}`,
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
        `${path}/${created.id}`,
        { updatedAt: created.updatedAt },
        cookies[0],
        'https://other.example',
        'DELETE',
      )
    ).status,
    403,
  );
  const { updatedAt, ...withoutVersion } = expense;
  assert.ok(updatedAt);
  assert.equal((await send(path, withoutVersion)).status, 400);
});

test('суммы нельзя переименовать в другую валюту, бюджет изменяется в исходной валюте', async (context) => {
  const { send, path, trip, expense, input } = await ledger(context);
  const created = await (
    await send(path, { ...expense, plannedAmount: '0', actualAmount: null })
  ).json();
  const response = await send(
    `/${trip.id}`,
    { ...input, currency: 'USD', updatedAt: created.updatedAt },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(response.status, 409);
  assert.equal((await response.json()).code, 'EXPENSE_CURRENCY_LOCKED');
  const changed = await send(
    `/${trip.id}`,
    { ...input, budget: '200.25', updatedAt: created.updatedAt },
    undefined,
    undefined,
    'PATCH',
  );
  assert.equal(changed.status, 200);
  const updated = await changed.json();
  assert.equal(updated.currency, 'RUB');
  assert.equal(updated.budget, '200.25');
  const deleted = await (
    await send(
      `${path}/${created.id}`,
      { updatedAt: updated.updatedAt },
      undefined,
      undefined,
      'DELETE',
    )
  ).json();
  assert.equal(
    (
      await send(
        `/${trip.id}`,
        { ...input, currency: 'USD', updatedAt: deleted.updatedAt },
        undefined,
        undefined,
        'PATCH',
      )
    ).status,
    200,
  );
});

test('одновременные траты одной версии не создают частичный список', async (context) => {
  const { send, path, expense } = await ledger(context);
  const responses = await Promise.all(
    ['Первая трата', 'Вторая трата'].map((title) =>
      send(path, { ...expense, title }),
    ),
  );
  assert.deepEqual(
    responses.map((response) => response.status).sort(),
    [201, 409],
  );
  const saved = await responses
    .find((response) => response.status === 201)
    .json();
  const page = await (await send(path)).json();
  assert.equal(page.total, 1);
  assert.equal(page.items[0].id, saved.id);
});

test('удаление поездки удаляет её расходы', async (context) => {
  const { send, path, trip, expense, prisma } = await ledger(context);
  const saved = await (await send(path, expense)).json();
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
  assert.equal(await prisma.expense.count({ where: { tripId: trip.id } }), 0);
  assert.equal((await send(path)).status, 404);
});

test('лимит расходов не меняет записанные суммы и версию', async (context) => {
  const { send, path, trip, expense, prisma } = await ledger(context);
  await prisma.expense.createMany({
    data: Array.from({ length: 1000 }, (_, index) => ({
      tripId: trip.id,
      title: `Тестовая трата ${index}`,
      category: 'OTHER',
      plannedAmount: '0.01',
    })),
  });
  const response = await send(path, expense);
  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, 'EXPENSE_LIMIT');
  const page = await (await send(path)).json();
  assert.equal(page.total, 1000);
  assert.equal(page.updatedAt, trip.updatedAt);
});
