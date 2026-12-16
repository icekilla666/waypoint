import { z } from 'zod';

export const moneySchema = z
  .string()
  .trim()
  .regex(
    /^\d{1,12}([.,]\d{1,2})?$/,
    'Введите неотрицательную сумму с точностью до двух знаков',
  )
  .transform((value) => value.replace(',', '.'));
