import { z } from 'zod';

import { requestTrip, TripError } from '@/features/trips/trips.api';
import { tripRoleSchema } from '@/features/trips/trip-role';
import { expenseCategorySchema } from './expenses.api';

const amount = z
  .string()
  .regex(/^\d+\.\d{2}$/)
  .nullable();
const balance = z
  .string()
  .regex(/^-?\d+\.\d{2}$/)
  .nullable();
const count = z.number().int().nonnegative();
const categorySchema = z.object({
  category: expenseCategorySchema,
  count,
  plannedKnown: count,
  actualKnown: count,
  plannedTotal: amount,
  actualTotal: amount,
});
export const expenseTotalsSchema = z.object({
  total: count,
  plannedKnown: count,
  actualKnown: count,
  plannedTotal: amount,
  actualTotal: amount,
  remainingPlanned: balance,
  remainingActual: balance,
  categories: z.array(categorySchema),
});
const summarySchema = expenseTotalsSchema.extend({
  role: tripRoleSchema,
  id: z.uuid(),
  title: z.string(),
  currency: z.enum(['RUB', 'USD', 'EUR']),
  budget: amount,
  updatedAt: z.iso.datetime(),
});
export type BudgetSummary = z.infer<typeof summarySchema>;

export async function getBudget(id: string, signal?: AbortSignal) {
  const parsed = summarySchema.safeParse(
    await requestTrip(
      `/${encodeURIComponent(id)}/expenses/summary`,
      undefined,
      signal,
    ),
  );
  if (!parsed.success)
    throw new TripError('Не удалось получить статистику бюджета', 502);
  return parsed.data;
}
