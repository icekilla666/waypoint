import { z } from 'zod';

export const tileSchema = z
  .strictObject({
    z: z.coerce.number().int().min(0).max(19),
    x: z.coerce.number().int().nonnegative(),
    y: z.coerce.number().int().nonnegative(),
  })
  .refine(({ z, x, y }) => x < 2 ** z && y < 2 ** z);
export type TileCoordinates = z.infer<typeof tileSchema>;
