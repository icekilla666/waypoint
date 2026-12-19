import { z } from 'zod';

export const favoritePageSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
});
