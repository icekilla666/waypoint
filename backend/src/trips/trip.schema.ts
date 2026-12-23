import { z } from 'zod';
import { moneySchema } from '../common/money.schema';

export const tripSchema = z
  .strictObject({
    title: z
      .string()
      .trim()
      .min(2, 'Введите название от 2 символов')
      .max(120, 'Название должно быть не длиннее 120 символов'),
    startDate: z.iso.date({ error: 'Выберите корректную дату начала' }),
    endDate: z.iso.date({ error: 'Выберите корректную дату окончания' }),
    currency: z.enum(['RUB', 'USD', 'EUR'], { error: 'Выберите валюту' }),
    budget: moneySchema.nullable().default(null),
    cityIds: z
      .array(z.uuid())
      .min(1, 'Добавьте хотя бы один город')
      .max(20, 'Можно добавить до 20 городов')
      .refine(
        (ids) => new Set(ids).size === ids.length,
        'Города не должны повторяться',
      ),
  })
  .refine((value) => value.endDate >= value.startDate, {
    path: ['endDate'],
    message: 'Дата окончания не может быть раньше начала',
  });

export const tripPageSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});
export const tripListSchema = tripPageSchema
  .extend({
    status: z.enum(['all', 'active', 'upcoming', 'past']).default('all'),
    date: z.iso.date().optional(),
  })
  .refine(({ status, date }) => status === 'all' || date !== undefined);
export type TripListInput = z.infer<typeof tripListSchema>;
export type TripInput = z.infer<typeof tripSchema>;
export const tripUpdateSchema = tripSchema.safeExtend({
  updatedAt: z.iso.datetime(),
});
export const tripDeleteSchema = z.strictObject({ updatedAt: z.iso.datetime() });
export type TripUpdateInput = z.infer<typeof tripUpdateSchema>;
