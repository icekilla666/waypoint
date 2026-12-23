import { Prisma } from '../generated/prisma/client';
import { citySelect } from '../cities/city.schema';
import { imageSelect, presentImage } from '../places/place.presenter';
import { tripAccessSelect, tripRole } from './trip-access';

export const tripSelect = {
  ...tripAccessSelect,
  id: true,
  title: true,
  startDate: true,
  endDate: true,
  currency: true,
  budget: true,
  createdAt: true,
  updatedAt: true,
  cities: {
    orderBy: { position: 'asc' },
    select: { city: { select: citySelect } },
  },
} satisfies Prisma.TripSelect;

export const tripCoverSelect = {
  activities: {
    where: {
      place: { imageUrl: { not: null }, imageSourceUrl: { not: null } },
    },
    orderBy: [{ date: 'asc' }, { position: 'asc' }],
    take: 1,
    select: { place: { select: imageSelect } },
  },
  cities: {
    orderBy: { position: 'asc' },
    select: { city: { select: { ...citySelect, ...imageSelect } } },
  },
} satisfies Prisma.TripSelect;

export type TripWithCover = Prisma.TripGetPayload<{
  select: typeof tripCoverSelect;
}>;

export function presentCover(trip: TripWithCover) {
  const photo =
    trip.activities.find(({ place }) => place?.imageUrl && place.imageSourceUrl)
      ?.place ??
    trip.cities.find(({ city }) => city.imageUrl && city.imageSourceUrl)?.city;
  return photo ? presentImage(photo) : null;
}

export function presentTrip(
  trip: Prisma.TripGetPayload<{ select: typeof tripSelect }>,
  userId: string,
) {
  return {
    id: trip.id,
    role: tripRole(trip, userId),
    title: trip.title,
    startDate: trip.startDate.toISOString().slice(0, 10),
    endDate: trip.endDate.toISOString().slice(0, 10),
    currency: trip.currency,
    budget: trip.budget?.toFixed(2) ?? null,
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
    cities: trip.cities.map(({ city }) => {
      const { id, name, country, countryCode, region, latitude, longitude } =
        city;
      return { id, name, country, countryCode, region, latitude, longitude };
    }),
  };
}
