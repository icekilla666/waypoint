import { Prisma } from '../generated/prisma/client';

export async function expenseTotals(
  database: Prisma.TransactionClient,
  trip: { id: string; budget: Prisma.Decimal | null },
) {
  const groups = await database.expense.groupBy({
    by: ['category'],
    where: { tripId: trip.id },
    orderBy: { category: 'asc' },
    _count: { _all: true, plannedAmount: true, actualAmount: true },
    _sum: { plannedAmount: true, actualAmount: true },
  });
  const categories = groups.map((group) => ({
    category: group.category,
    count: group._count._all,
    plannedKnown: group._count.plannedAmount,
    actualKnown: group._count.actualAmount,
    plannedTotal: group._sum.plannedAmount?.toFixed(2) ?? null,
    actualTotal: group._sum.actualAmount?.toFixed(2) ?? null,
  }));
  const plannedKnown = categories.reduce(
    (total, category) => total + category.plannedKnown,
    0,
  );
  const actualKnown = categories.reduce(
    (total, category) => total + category.actualKnown,
    0,
  );
  const planned = plannedKnown
    ? groups.reduce(
        (total, group) => total.plus(group._sum.plannedAmount ?? 0),
        new Prisma.Decimal(0),
      )
    : null;
  const actual = actualKnown
    ? groups.reduce(
        (total, group) => total.plus(group._sum.actualAmount ?? 0),
        new Prisma.Decimal(0),
      )
    : null;
  return {
    total: categories.reduce((total, category) => total + category.count, 0),
    plannedKnown,
    actualKnown,
    plannedTotal: planned?.toFixed(2) ?? null,
    actualTotal: actual?.toFixed(2) ?? null,
    remainingPlanned:
      trip.budget !== null && planned !== null
        ? trip.budget.minus(planned).toFixed(2)
        : null,
    remainingActual:
      trip.budget !== null && actual !== null
        ? trip.budget.minus(actual).toFixed(2)
        : null,
    categories,
  };
}
