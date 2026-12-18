import { z } from 'zod';

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z.url().refine((value) => /^postgres(ql)?:\/\//.test(value)),
  WEB_ORIGIN: z
    .url()
    .refine((value) => /^https?:\/\//.test(value))
    .default('http://127.0.0.1:3000')
    .transform((value) => new URL(value).origin),
  JWT_SECRET: z.string().min(32),
  GEOAPIFY_API_KEY: z.string().trim().optional(),
  OPENTRIPMAP_API_KEY: z.string().trim().optional(),
});

export function validateEnvironment(values: Record<string, unknown>) {
  const result = environmentSchema.safeParse(values);

  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join('.'));
    throw new Error(`Проверьте переменные окружения: ${fields.join(', ')}`);
  }

  return result.data;
}

export type Environment = z.infer<typeof environmentSchema>;
