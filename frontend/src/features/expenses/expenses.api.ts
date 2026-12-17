import { z } from 'zod';

import { requestTrip, TripError } from '@/features/trips/trips.api';
import { tripRoleSchema } from '@/features/trips/trip-role';

export const expenseCategories = {
  TRANSPORT: 'Транспорт',
  ACCOMMODATION: 'Жильё',
  FOOD: 'Еда',
  ACTIVITIES: 'Развлечения',
  SHOPPING: 'Покупки',
  OTHER: 'Другое',
} as const;
export const expenseCategorySchema = z.enum([
  'TRANSPORT',
  'ACCOMMODATION',
  'FOOD',
  'ACTIVITIES',
  'SHOPPING',
  'OTHER',
]);
const amountSchema = z.string().regex(/^\d+\.\d{2}$/);
const expenseSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  category: expenseCategorySchema,
  date: z.iso.date().nullable(),
  plannedAmount: amountSchema.nullable(),
  actualAmount: amountSchema.nullable(),
  notes: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
const expensePageSchema = z.object({
  role: tripRoleSchema,
  id: z.uuid(),
  title: z.string(),
  currency: z.enum(['RUB', 'USD', 'EUR']),
  budget: amountSchema.nullable(),
  updatedAt: z.iso.datetime(),
  items: z.array(expenseSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export type Expense = z.infer<typeof expenseSchema>;
export type ExpensePage = z.infer<typeof expensePageSchema>;
export type ExpenseInput = {
  title: string;
  category: Expense['category'];
  date: string | null;
  plannedAmount: string | null;
  actualAmount: string | null;
  notes: string;
};
export type ExpenseCommand =
  | { type: 'create'; input: ExpenseInput }
  | { type: 'update'; id: string; input: ExpenseInput }
  | { type: 'delete'; id: string };

export async function listExpenses(
  id: string,
  page: number,
  signal?: AbortSignal,
) {
  const parsed = expensePageSchema.safeParse(
    await requestTrip(
      `/${encodeURIComponent(id)}/expenses?page=${page}`,
      undefined,
      signal,
    ),
  );
  if (!parsed.success)
    throw new TripError('Не удалось получить расходы путешествия', 502);
  return parsed.data;
}

export async function changeExpense(
  trip: Pick<ExpensePage, 'id' | 'updatedAt'>,
  command: ExpenseCommand,
) {
  const path = `/${encodeURIComponent(trip.id)}/expenses`;
  try {
    const parsed = z
      .object({ id: z.uuid(), updatedAt: z.iso.datetime() })
      .safeParse(
        await requestTrip(
          command.type === 'create'
            ? path
            : `${path}/${encodeURIComponent(command.id)}`,
          {
            ...(command.type === 'delete' ? {} : command.input),
            updatedAt: trip.updatedAt,
          },
          undefined,
          command.type === 'create'
            ? 'POST'
            : command.type === 'update'
              ? 'PATCH'
              : 'DELETE',
        ),
      );
    if (!parsed.success)
      throw new TripError(
        'Не удалось подтвердить сохранение расходов, обновите список',
        502,
      );
    return parsed.data;
  } catch (error) {
    if (
      error instanceof TripError &&
      error.status === 400 &&
      error.code !== 'EXPENSE_LIMIT'
    )
      throw new TripError(
        'Проверьте название, категорию, дату и суммы расхода',
        400,
      );
    if (error instanceof TripError && error.status === 404)
      throw new TripError('Путешествие или расход не найден', 404);
    throw error;
  }
}
