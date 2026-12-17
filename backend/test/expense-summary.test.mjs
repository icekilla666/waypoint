import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { setup } from './helpers/trips.mjs';

async function budget(context) {
  const data = await setup(context);
  const trip = await (await data.send('', data.input)).json();
  return {
    ...data,
    trip,
    path: `/${trip.id}/expenses`,
    summaryPath: `/${trip.id}/expenses/summary`,
  };
}

test('пустая статистика отличает отсутствие сумм от нулевых расходов', async (context) => {
  const { send, trip, summaryPath } = await budget(context);
  const response = await send(summaryPath);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await response.json(), {
    id: trip.id,
    role: 'OWNER',
    title: trip.title,
    currency: trip.currency,
    budget: trip.budget,
    updatedAt: trip.updatedAt,
    total: 0,
    plannedKnown: 0,
    actualKnown: 0,
    plannedTotal: null,
    actualTotal: null,
    remainingPlanned: null,
    remainingActual: null,
    categories: [],
  });
});

test('категории и общие итоги учитывают только внесённые суммы', async (context) => {
  const { send, trip, summaryPath, prisma } = await budget(context);
  await prisma.expense.createMany({
    data: [
      {
        tripId: trip.id,
        title: 'Транспорт',
        category: 'TRANSPORT',
        plannedAmount: '100.10',
        actualAmount: '120.20',
      },
      {
        tripId: trip.id,
        title: 'План еды',
        category: 'FOOD',
        plannedAmount: '5.15',
      },
      {
        tripId: trip.id,
        title: 'Бесплатный обед',
        category: 'FOOD',
        actualAmount: '0',
      },
      {
        tripId: trip.id,
        title: 'Нулевой план',
        category: 'OTHER',
        plannedAmount: '0',
      },
      {
        tripId: trip.id,
        title: 'Жильё',
        category: 'ACCOMMODATION',
        actualAmount: '50.05',
      },
    ],
  });
  const summary = await (await send(summaryPath)).json();
  assert.equal(summary.total, 5);
  assert.equal(summary.plannedKnown, 3);
  assert.equal(summary.actualKnown, 3);
  assert.equal(summary.plannedTotal, '105.25');
  assert.equal(summary.actualTotal, '170.25');
  assert.equal(summary.remainingPlanned, '9895.00');
  assert.equal(summary.remainingActual, '9830.00');
  assert.deepEqual(
    summary.categories.find((category) => category.category === 'FOOD'),
    {
      category: 'FOOD',
      count: 2,
      plannedKnown: 1,
      actualKnown: 1,
      plannedTotal: '5.15',
      actualTotal: '0.00',
    },
  );
  assert.equal(
    summary.categories.find((category) => category.category === 'OTHER')
      .actualTotal,
    null,
  );
  assert.equal(
    summary.categories.find((category) => category.category === 'ACCOMMODATION')
      .plannedTotal,
    null,
  );
  assert.ok(
    !summary.categories.some((category) => category.category === 'SHOPPING'),
  );
});

test('нулевой бюджет и превышение на копейку рассчитываются без деления и округления', async (context) => {
  const { send, trip, summaryPath, prisma } = await budget(context);
  await prisma.trip.update({
    where: { id: trip.id },
    data: { budget: '0.00' },
  });
  const expense = await prisma.expense.create({
    data: {
      tripId: trip.id,
      title: 'Нулевая трата',
      category: 'OTHER',
      actualAmount: '0.00',
    },
  });
  const zero = await (await send(summaryPath)).json();
  assert.equal(zero.budget, '0.00');
  assert.equal(zero.actualTotal, '0.00');
  assert.equal(zero.remainingActual, '0.00');
  assert.equal(zero.remainingPlanned, null);
  await prisma.expense.update({
    where: { id: expense.id },
    data: { actualAmount: '0.01' },
  });
  const over = await (await send(summaryPath)).json();
  assert.equal(over.remainingActual, '-0.01');
});

test('без бюджета остаток неизвестен даже при внесённых суммах', async (context) => {
  const { send, trip, summaryPath, prisma } = await budget(context);
  await prisma.trip.update({ where: { id: trip.id }, data: { budget: null } });
  await prisma.expense.create({
    data: {
      tripId: trip.id,
      title: 'Трата',
      category: 'OTHER',
      plannedAmount: '10.05',
      actualAmount: '9.99',
    },
  });
  const summary = await (await send(summaryPath)).json();
  assert.equal(summary.budget, null);
  assert.equal(summary.remainingActual, null);
  assert.equal(summary.remainingPlanned, null);
  assert.equal(summary.plannedTotal, '10.05');
  assert.equal(summary.actualTotal, '9.99');
});

test('суммы тысячи крупных трат сохраняют точность до копейки', async (context) => {
  const { send, trip, summaryPath, prisma } = await budget(context);
  await prisma.expense.createMany({
    data: Array.from({ length: 1000 }, (_, index) => ({
      tripId: trip.id,
      title: `Тестовая трата ${index}`,
      category: 'OTHER',
      plannedAmount: '999999999999.99',
      actualAmount: '999999999999.99',
    })),
  });
  const response = await send(summaryPath);
  assert.equal(response.status, 200);
  const summary = await response.json();
  assert.equal(summary.total, 1000);
  assert.equal(summary.plannedTotal, '999999999999990.00');
  assert.equal(summary.actualTotal, '999999999999990.00');
  assert.equal(summary.remainingPlanned, '-999999999989989.75');
  assert.equal(summary.remainingActual, '-999999999989989.75');
});

test('общая статистика включает записи за пределами первой страницы списка', async (context) => {
  const { send, trip, path, summaryPath, prisma } = await budget(context);
  await prisma.expense.createMany({
    data: Array.from({ length: 26 }, (_, index) => ({
      tripId: trip.id,
      title: `Тестовая трата ${index}`,
      category: index % 2 ? 'FOOD' : 'OTHER',
      plannedAmount: '0.10',
      actualAmount: '0.20',
    })),
  });
  const list = await (await send(path)).json();
  assert.equal(list.items.length, 25);
  const summary = await (await send(summaryPath)).json();
  assert.equal(summary.total, 26);
  assert.equal(summary.plannedTotal, '2.60');
  assert.equal(summary.actualTotal, '5.20');
  assert.equal(summary.categories.length, 2);
  assert.ok(summary.categories.every((category) => category.count === 13));
});

test('статистика не раскрывает чужие поездки и требует авторизацию', async (context) => {
  const { send, summaryPath, cookies } = await budget(context);
  assert.equal((await send(summaryPath, undefined, null)).status, 401);
  assert.equal((await send(summaryPath, undefined, cookies[1])).status, 404);
  assert.equal((await send(`/${randomUUID()}/expenses/summary`)).status, 404);
  assert.equal((await send('/invalid/expenses/summary')).status, 404);
});

test('статистика пересчитывается после создания, исправления и удаления расхода', async (context) => {
  const { send, trip, path, summaryPath } = await budget(context);
  const input = {
    title: 'Трата',
    category: 'OTHER',
    plannedAmount: '0.10',
    actualAmount: '0.20',
    updatedAt: trip.updatedAt,
  };
  const created = await (await send(path, input)).json();
  const initial = await (await send(summaryPath)).json();
  assert.equal(initial.updatedAt, created.updatedAt);
  assert.equal(initial.plannedTotal, '0.10');
  assert.equal(initial.actualTotal, '0.20');
  const edited = await (
    await send(
      `${path}/${created.id}`,
      {
        ...input,
        plannedAmount: '0.30',
        actualAmount: null,
        updatedAt: created.updatedAt,
      },
      undefined,
      undefined,
      'PATCH',
    )
  ).json();
  const latest = await (await send(summaryPath)).json();
  assert.equal(latest.updatedAt, edited.updatedAt);
  assert.equal(latest.plannedTotal, '0.30');
  assert.equal(latest.actualTotal, null);
  assert.equal(latest.actualKnown, 0);
  assert.equal(latest.remainingActual, null);
  const removed = await (
    await send(
      `${path}/${created.id}`,
      { updatedAt: edited.updatedAt },
      undefined,
      undefined,
      'DELETE',
    )
  ).json();
  const empty = await (await send(summaryPath)).json();
  assert.equal(empty.updatedAt, removed.updatedAt);
  assert.equal(empty.total, 0);
  assert.equal(empty.plannedTotal, null);
  assert.equal(empty.actualTotal, null);
});
