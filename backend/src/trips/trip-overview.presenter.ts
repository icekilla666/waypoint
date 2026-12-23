import type { Prisma } from '../generated/prisma/client';
import { imageSelect, presentImage } from '../places/place.presenter';
import { itinerarySelect } from './itinerary.presenter';
import {
  presentCover,
  presentTrip,
  tripCoverSelect,
  tripSelect,
} from './trip.presenter';

export const overviewSelect = {
  ...tripSelect,
  cities: tripCoverSelect.cities,
  owner: { select: { id: true, name: true } },
  members: {
    orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }],
    select: { userId: true, role: true, user: { select: { name: true } } },
  },
  activities: {
    orderBy: itinerarySelect.activities.orderBy,
    select: {
      ...itinerarySelect.activities.select,
      place: {
        select: {
          id: true,
          name: true,
          latitude: true,
          longitude: true,
          ...imageSelect,
        },
      },
    },
  },
} satisfies Prisma.TripSelect;

export function presentOverview(
  trip: Prisma.TripGetPayload<{ select: typeof overviewSelect }>,
  userId: string,
) {
  return {
    ...presentTrip(trip, userId),
    image: presentCover(trip),
    members: [
      { ...trip.owner, role: 'OWNER' as const },
      ...trip.members.map(({ userId, role, user }) => ({
        id: userId,
        role,
        name: user.name,
      })),
    ],
    activities: trip.activities.map(({ place, date, ...activity }) => ({
      ...activity,
      date: date.toISOString().slice(0, 10),
      place: place && {
        id: place.id,
        name: place.name,
        latitude: place.latitude,
        longitude: place.longitude,
        image: presentImage(place),
      },
    })),
  };
}
