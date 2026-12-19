import { z } from 'zod';
import { requestTrip, TripError } from '@/features/trips/trips.api';

const coordinate = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);
const line = z.array(coordinate).min(2).max(100_000);
export const routeSchema = z.object({
  tripId: z.uuid(),
  mode: z.enum(['drive', 'walk', 'bicycle']),
  updatedAt: z.iso.datetime(),
  distanceMeters: z.number().nonnegative(),
  durationSeconds: z.number().nonnegative(),
  geometry: z.discriminatedUnion('type', [
    z.object({ type: z.literal('LineString'), coordinates: line }),
    z.object({
      type: z.literal('MultiLineString'),
      coordinates: z.array(line).min(1).max(64),
    }),
  ]),
  legs: z
    .array(
      z.object({
        fromCityId: z.uuid(),
        toCityId: z.uuid(),
        distanceMeters: z.number().nonnegative(),
        durationSeconds: z.number().nonnegative(),
      }),
    )
    .min(1)
    .max(19),
});
export type TravelMode = z.infer<typeof routeSchema>['mode'];
export type TripRoute = z.infer<typeof routeSchema>;

export async function getRoute({
  id,
  updatedAt,
  mode,
}: {
  id: string;
  updatedAt: string;
  mode: TravelMode;
}) {
  const value = await requestRoute(
    `/${encodeURIComponent(id)}/map/route?${new URLSearchParams({ mode, updatedAt })}`,
  );
  const parsed = routeSchema.safeParse(value);
  if (
    !parsed.success ||
    parsed.data.tripId !== id ||
    parsed.data.mode !== mode ||
    parsed.data.updatedAt !== updatedAt
  )
    throw new TripError('Не удалось получить корректный маршрут', 502);
  return parsed.data;
}

export async function requestRoute(path: string) {
  try {
    return await requestTrip(path);
  } catch (error) {
    if (error instanceof TripError && error.status === 503)
      throw new TripError(
        'Сервис маршрутов временно недоступен, попробуйте позже',
        503,
      );
    if (error instanceof TripError && error.status === 429)
      throw new TripError(
        'Слишком много запросов, попробуйте построить маршрут позже',
        429,
      );
    throw error;
  }
}
