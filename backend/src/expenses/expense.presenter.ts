import { Prisma } from '../generated/prisma/client';

export const expenseSelect = {
  id: true,
  title: true,
  category: true,
  date: true,
  plannedAmount: true,
  actualAmount: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ExpenseSelect;

export function presentExpense(
  expense: Prisma.ExpenseGetPayload<{ select: typeof expenseSelect }>,
) {
  return {
    ...expense,
    date: expense.date?.toISOString().slice(0, 10) ?? null,
    plannedAmount: expense.plannedAmount?.toFixed(2) ?? null,
    actualAmount: expense.actualAmount?.toFixed(2) ?? null,
  };
}
