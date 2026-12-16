import { z } from 'zod';
import { moneySchema } from '../common/money.schema';

export const expenseSchema = z
  .strictObject({
    title: z.string().trim().min(1).max(120),
    category: z.enum([
      'TRANSPORT',
      'ACCOMMODATION',
      'FOOD',
      'ACTIVITIES',
      'SHOPPING',
      'OTHER',
    ]),
    date: z.iso.date().nullable().default(null),
    plannedAmount: moneySchema.nullable().default(null),
    actualAmount: moneySchema.nullable().default(null),
    notes: z.string().trim().max(5000).default(''),
    updatedAt: z.iso.datetime(),
  })
  .refine(
    (value) => value.plannedAmount !== null || value.actualAmount !== null,
    {
      message: 'Укажите планируемую или фактическую сумму',
      path: ['plannedAmount'],
    },
  );

export const expenseDeleteSchema = z.strictObject({
  updatedAt: z.iso.datetime(),
});
export type ExpenseInput = z.infer<typeof expenseSchema>;
