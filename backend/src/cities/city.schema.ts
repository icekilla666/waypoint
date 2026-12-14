import { z } from 'zod';

export const cityQuerySchema = z.strictObject({
  query: z.string().trim().min(2).max(100),
});
export const providerResponseSchema = z.object({
  results: z.array(z.unknown()).max(100),
});
export const providerCitySchema = z
  .object({
    place_id: z.string().min(1).max(512),
    result_type: z.literal('city'),
    city: z.string().trim().min(1).max(200).optional(),
    name: z.string().trim().min(1).max(200).optional(),
    country: z.string().max(200).optional(),
    country_code: z
      .string()
      .regex(/^[a-z]{2}$/)
      .optional(),
    state: z.string().max(200).optional(),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
  })
  .refine((value) => Boolean(value.city || value.name));

export const citySelect = {
  id: true,
  name: true,
  country: true,
  countryCode: true,
  region: true,
  latitude: true,
  longitude: true,
} as const;
