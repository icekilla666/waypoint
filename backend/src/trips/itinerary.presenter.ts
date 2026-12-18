import { Prisma } from '../generated/prisma/client';
import { tripAccessSelect, tripRole } from './trip-access';
import { placeSelect } from '../places/place.schema';
import { presentPlace } from '../places/place.presenter';

export const itinerarySelect = {
  ...tripAccessSelect,
  id: true,
  title: true,
  startDate: true,
  endDate: true,
  updatedAt: true,
  activities: {
    orderBy: [{ date: 'asc' }, { position: 'asc' }],
    select: {
      id: true,
      date: true,
      title: true,
      startTime: true,
      durationMinutes: true,
      notes: true,
      position: true,
      place: { select: placeSelect },
    },
  },
} satisfies Prisma.TripSelect;

export function presentItinerary(
  trip: Prisma.TripGetPayload<{ select: typeof itinerarySelect }>,
  userId: string,
) {
  return {
    id: trip.id,
    role: tripRole(trip, userId),
    title: trip.title,
    startDate: trip.startDate.toISOString().slice(0, 10),
    endDate: trip.endDate.toISOString().slice(0, 10),
    updatedAt: trip.updatedAt,
    activities: trip.activities.map((activity) => ({
      ...activity,
      place: activity.place ? presentPlace(activity.place) : null,
      date: activity.date.toISOString().slice(0, 10),
    })),
  };
}
