import { z } from 'zod';

export const registrationSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, 'Введите имя от 2 символов')
    .max(80, 'Имя должно быть не длиннее 80 символов'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(
      z
        .email('Введите корректный email')
        .max(254, 'Email должен быть не длиннее 254 символов'),
    ),
  password: z
    .string()
    .min(12, 'Используйте не менее 12 символов')
    .max(128, 'Пароль должен быть не длиннее 128 символов'),
});

export type RegistrationInput = z.infer<typeof registrationSchema>;
