import { z } from 'zod';

export const routeQuerySchema = z.strictObject({
  mode: z.enum(['drive', 'walk', 'bicycle']),
  updatedAt: z.iso.datetime(),
});
export type RouteQuery = z.infer<typeof routeQuerySchema>;

const coordinate = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);
const line = z.array(coordinate).min(2).max(100_000);
const geometry = z.discriminatedUnion('type', [
  z.object({ type: z.literal('LineString'), coordinates: line }),
  z.object({
    type: z.literal('MultiLineString'),
    coordinates: z.array(line).min(1).max(64),
  }),
]);
const metric = z.number().nonnegative();
const feature = z.object({
  type: z.literal('Feature'),
  geometry,
  properties: z.object({
    mode: routeQuerySchema.shape.mode,
    units: z.literal('metric'),
    distance_units: z.literal('meters'),
    distance: metric,
    time: metric,
    legs: z
      .array(z.object({ distance: metric, time: metric }))
      .min(1)
      .max(19),
  }),
});
export const providerRouteSchema = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(feature).max(1),
});
export type RouteData = {
  geometry: z.infer<typeof geometry>;
  distanceMeters: number;
  durationSeconds: number;
  legs: { distanceMeters: number; durationSeconds: number }[];
};
