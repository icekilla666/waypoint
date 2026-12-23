import { z } from 'zod';
import { expenseTotalsSchema } from '@/features/expenses/budget.api';
import { activitySchema } from '@/features/itinerary/itinerary.api';
import { imageSchema } from '@/features/places/image.schema';
import { placeSchema } from '@/features/places/places.api';
import { tripRoleSchema } from './trip-role';
import { requestTrip, TripError, tripSchema } from './trips.api';

const image = imageSchema.nullable().catch(null);
const overviewSchema = tripSchema.extend({
  image,
  members: z.array(
    z.object({ id: z.uuid(), name: z.string(), role: tripRoleSchema }),
  ),
  expenses: expenseTotalsSchema,
  activities: z.array(
    activitySchema.extend({
      place: placeSchema
        .pick({ id: true, name: true, latitude: true, longitude: true })
        .extend({ image })
        .nullable(),
    }),
  ),
});
export type TripOverview = z.infer<typeof overviewSchema>;
export type OverviewActivity = TripOverview['activities'][number];

export async function getOverview(id: string, signal: AbortSignal) {
  const parsed = overviewSchema.safeParse(
    await requestTrip(
      '/' + encodeURIComponent(id) + '/overview',
      undefined,
      signal,
    ),
  );
  if (!parsed.success || parsed.data.id !== id)
    throw new TripError('Не удалось получить обзор путешествия', 502);
  return parsed.data;
}
