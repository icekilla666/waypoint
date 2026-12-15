import { Prisma } from '../generated/prisma/client';

export const itinerarySelect = {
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
    },
  },
} satisfies Prisma.TripSelect;

export function presentItinerary(
  trip: Prisma.TripGetPayload<{ select: typeof itinerarySelect }>,
) {
  return {
    id: trip.id,
    title: trip.title,
    startDate: trip.startDate.toISOString().slice(0, 10),
    endDate: trip.endDate.toISOString().slice(0, 10),
    updatedAt: trip.updatedAt,
    activities: trip.activities.map((activity) => ({
      ...activity,
      date: activity.date.toISOString().slice(0, 10),
    })),
  };
}
