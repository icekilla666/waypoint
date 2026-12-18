import { z } from 'zod';

export const activitySchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  date: z.iso.date(),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable()
    .default(null),
  durationMinutes: z.number().int().min(1).max(1440).nullable().default(null),
  notes: z.string().trim().max(5000).default(''),
  updatedAt: z.iso.datetime(),
  placeId: z.uuid().optional(),
});

export const activityDeleteSchema = z.strictObject({
  updatedAt: z.iso.datetime(),
});
export type ActivityInput = z.infer<typeof activitySchema>;

export const itineraryOrderSchema = z.strictObject({
  updatedAt: z.iso.datetime(),
  activities: z
    .array(z.strictObject({ id: z.uuid(), date: z.iso.date() }))
    .max(500)
    .refine(
      (activities) =>
        new Set(activities.map((activity) => activity.id)).size ===
        activities.length,
    ),
});
export type ItineraryOrderInput = z.infer<typeof itineraryOrderSchema>;
