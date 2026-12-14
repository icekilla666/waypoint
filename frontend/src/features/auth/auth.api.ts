import { registeredUserSchema } from './registration.api';

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

async function request(
  path: string,
  body?: unknown,
  method: 'GET' | 'POST' | 'PATCH' = body === undefined ? 'GET' : 'POST',
) {
  let response: Response;
  try {
    response = await fetch(`/api/auth/${path}`, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new AuthError(
      'Не удалось связаться с сервисом, попробуйте ещё раз',
      0,
    );
  }
  if (!response.ok) {
    const message =
      response.status === 401
        ? path === 'login'
          ? 'Неверный email или пароль'
          : 'Войдите в аккаунт'
        : response.status === 400
          ? 'Проверьте введённые данные'
          : response.status === 429
            ? 'Слишком много попыток, попробуйте через минуту'
            : 'Сервис временно недоступен, попробуйте позже';
    throw new AuthError(message, response.status);
  }
  return response;
}

async function userResponse(response: Response) {
  const result = registeredUserSchema.safeParse(
    await response.json().catch(() => null),
  );
  if (!result.success) throw new AuthError('Не удалось загрузить профиль', 502);
  return result.data;
}

export async function login(input: { email: string; password: string }) {
  return userResponse(await request('login', input));
}

export async function getCurrentUser() {
  return userResponse(await request('me'));
}
export async function logout() {
  await request('logout', {});
}
export async function updateProfile(input: { name: string }) {
  return userResponse(await request('me', input, 'PATCH'));
}
export const currentUserKey = ['auth', 'me'] as const;
