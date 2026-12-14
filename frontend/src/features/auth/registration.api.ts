import { z } from 'zod';

import type { RegistrationInput } from './registration.schema';

export const registeredUserSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  createdAt: z.iso.datetime(),
});

export type RegisteredUser = z.infer<typeof registeredUserSchema>;

export class RegistrationError extends Error {
  constructor(
    message: string,
    public readonly field?: keyof RegistrationInput,
  ) {
    super(message);
  }
}

export async function registerUser(input: RegistrationInput) {
  let response: Response;

  try {
    response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new RegistrationError(
      'Не удалось связаться с сервисом, попробуйте ещё раз',
    );
  }

  if (response.status === 409) {
    throw new RegistrationError('Этот email уже используется', 'email');
  }

  if (response.status === 429) {
    throw new RegistrationError(
      'Слишком много попыток, попробуйте через минуту',
    );
  }

  if (!response.ok) {
    throw new RegistrationError('Не удалось создать аккаунт, попробуйте позже');
  }

  const body: unknown = await response.json().catch(() => null);
  const result = registeredUserSchema.safeParse(body);

  if (!result.success) {
    throw new RegistrationError('Не удалось подтвердить создание аккаунта');
  }

  return result.data;
}
