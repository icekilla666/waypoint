import { z } from 'zod';
import { requestTrip, TripError } from '@/features/trips/trips.api';
import { requestRoute, routeSchema, type TravelMode } from './routes.api';

const daySchema = z.object({
  tripId: z.uuid(),
  date: z.iso.date(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  updatedAt: z.iso.datetime(),
  activities: z
    .array(
      z.object({
        id: z.uuid(),
        title: z.string(),
        position: z.number().int().nonnegative(),
        startTime: z.string().nullable(),
        durationMinutes: z.number().int().positive().nullable(),
        place: z
          .object({
            id: z.uuid(),
            name: z.string(),
            latitude: z.number().min(-90).max(90),
            longitude: z.number().min(-180).max(180),
          })
          .nullable(),
      }),
    )
    .max(500),
});
const dayRouteSchema = routeSchema.omit({ legs: true }).extend({
  stops: z
    .array(
      z.object({
        id: z.uuid(),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
      }),
    )
    .min(2)
    .max(20),
  date: z.iso.date(),
  excludedActivityIds: z.array(z.uuid()).max(500),
  legs: z
    .array(
      z.object({
        fromActivityId: z.uuid(),
        toActivityId: z.uuid(),
        distanceMeters: z.number().nonnegative(),
        durationSeconds: z.number().nonnegative(),
      }),
    )
    .min(1)
    .max(19),
});
export type MapDay = z.infer<typeof daySchema>;
export type DayRoute = z.infer<typeof dayRouteSchema>;
export const mapDayKey = (tripId: string, date: string) =>
  ['trips', 'map-day', tripId, date] as const;

export async function getMapDay(
  tripId: string,
  date: string,
  signal?: AbortSignal,
) {
  let value: unknown;
  try {
    value = await requestTrip(
      `/${encodeURIComponent(tripId)}/map/days/${encodeURIComponent(date)}`,
      undefined,
      signal,
    );
  } catch (error) {
    if (error instanceof TripError && error.status === 400)
      throw new TripError('Выберите день в пределах путешествия', 400);
    throw error;
  }
  const parsed = daySchema.safeParse(value);
  if (
    !parsed.success ||
    parsed.data.tripId !== tripId ||
    parsed.data.date !== date
  )
    throw new TripError('Не удалось получить мероприятия выбранного дня', 502);
  return parsed.data;
}

export async function getDayRoute({
  tripId,
  date,
  updatedAt,
  mode,
}: {
  tripId: string;
  date: string;
  updatedAt: string;
  mode: TravelMode;
}) {
  const parsed = dayRouteSchema.safeParse(
    await requestRoute(
      `/${encodeURIComponent(tripId)}/map/days/${encodeURIComponent(date)}/route?${new URLSearchParams({ updatedAt, mode })}`,
    ),
  );
  if (
    !parsed.success ||
    parsed.data.tripId !== tripId ||
    parsed.data.date !== date ||
    parsed.data.updatedAt !== updatedAt ||
    parsed.data.mode !== mode
  )
    throw new TripError('Не удалось получить корректный маршрут дня', 502);
  return parsed.data;
}
