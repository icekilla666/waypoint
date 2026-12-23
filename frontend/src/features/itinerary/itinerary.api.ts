import { z } from 'zod';

import { requestTrip, TripError } from '@/features/trips/trips.api';
import { tripRoleSchema } from '@/features/trips/trip-role';
import { placeSchema } from '@/features/places/places.api';

export const activitySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  date: z.iso.date(),
  startTime: z.string().nullable(),
  durationMinutes: z.number().int().nullable(),
  notes: z.string(),
  position: z.number().int(),
  place: placeSchema.nullable(),
});
const itinerarySchema = z.object({
  role: tripRoleSchema,
  id: z.uuid(),
  title: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date(),
  updatedAt: z.iso.datetime(),
  activities: z.array(activitySchema),
});
export type Activity = z.infer<typeof activitySchema>;
export type Itinerary = z.infer<typeof itinerarySchema>;
export type ActivityInput = {
  placeId?: string;
  title: string;
  date: string;
  startTime: string | null;
  durationMinutes: number | null;
  notes: string;
};
export type ItineraryCommand =
  | { type: 'create'; input: ActivityInput }
  | { type: 'update'; id: string; input: ActivityInput }
  | { type: 'delete'; id: string }
  | { type: 'reorder'; activities: { id: string; date: string }[] };

function parse(value: unknown) {
  const parsed = itinerarySchema.safeParse(value);
  if (!parsed.success)
    throw new TripError('Не удалось получить план путешествия', 502);
  return parsed.data;
}

export async function getItinerary(id: string, signal?: AbortSignal) {
  return parse(
    await requestTrip(
      `/${encodeURIComponent(id)}/itinerary`,
      undefined,
      signal,
    ),
  );
}

export async function changeItinerary(
  trip: Pick<Itinerary, 'id' | 'updatedAt'>,
  command: ItineraryCommand,
) {
  const path = `/${encodeURIComponent(trip.id)}/itinerary/activities`;
  try {
    if (command.type === 'reorder')
      return parse(
        await requestTrip(
          `/${encodeURIComponent(trip.id)}/itinerary/order`,
          {
            activities: command.activities,
            updatedAt: trip.updatedAt,
          },
          undefined,
          'PATCH',
        ),
      );
    return parse(
      await requestTrip(
        command.type === 'create'
          ? path
          : `${path}/${encodeURIComponent(command.id)}`,
        {
          ...(command.type === 'delete' ? {} : command.input),
          updatedAt: trip.updatedAt,
        },
        undefined,
        command.type === 'create'
          ? 'POST'
          : command.type === 'update'
            ? 'PATCH'
            : 'DELETE',
      ),
    );
  } catch (error) {
    if (error instanceof TripError && error.status === 400)
      throw new TripError(
        command.type === 'reorder'
          ? 'Не удалось сохранить порядок, обновите план и попробуйте снова'
          : 'Проверьте название, дату, время и длительность мероприятия',
        400,
      );
    if (error instanceof TripError && error.status === 404)
      throw new TripError('Путешествие или мероприятие не найдено', 404);
    throw error;
  }
}
