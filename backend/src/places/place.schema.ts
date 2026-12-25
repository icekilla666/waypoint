import { z } from 'zod';

export const destinationFiltersSchema = z.strictObject({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  query: z.string().trim().min(2).max(100).optional(),
  view: z.enum(['grid', 'list']).default('list'),
  country: z.string().trim().min(1).max(200).optional(),
});

export const providerIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
export const placeCitySchema = z.strictObject({ cityId: z.uuid() });
export const placeSearchSchema = placeCitySchema.extend({
  query: z
    .string()
    .trim()
    .max(100)
    .default('')
    .refine((value) => !value || value.length >= 3),
  category: z
    .enum([
      'interesting_places',
      'museums',
      'historic',
      'architecture',
      'natural',
    ])
    .default('interesting_places'),
});
export type PlaceSearch = z.infer<typeof placeSearchSchema>;

export const providerPlaceSchema = z.object({
  xid: providerIdSchema,
  wikidata: z
    .string()
    .regex(/^Q[1-9]\d{0,14}$/)
    .optional()
    .catch(undefined),
  name: z.string().trim().max(200),
  kinds: z.string().max(1000),
  dist: z.number().nonnegative().optional(),
  point: z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
  }),
});
export const providerPlaceDetailsSchema = providerPlaceSchema.extend({
  name: z.string().trim().min(1).max(200),
  image: z.string().max(2000).optional(),
  preview: z.object({ source: z.string().max(2000).optional() }).optional(),
  info: z.object({ descr: z.string().max(500_000).optional() }).optional(),
  wikipedia: z.string().max(2000).optional(),
  wikipedia_extracts: z
    .object({ text: z.string().max(100_000).optional() })
    .optional(),
});

export const placeSelect = {
  id: true,
  providerId: true,
  name: true,
  kinds: true,
  latitude: true,
  longitude: true,
  description: true,
  descriptionUrl: true,
  sourceUrl: true,
  imageUrl: true,
  imageAuthor: true,
  imageLicense: true,
  imageLicenseUrl: true,
  imageSourceUrl: true,
  fetchedAt: true,
} as const;
