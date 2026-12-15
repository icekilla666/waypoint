import { Prisma } from '../generated/prisma/client';
import { citySelect } from '../cities/city.schema';

export const tripSelect = {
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

export function presentTrip(
  trip: Prisma.TripGetPayload<{ select: typeof tripSelect }>,
) {
  return {
    id: trip.id,
    title: trip.title,
    startDate: trip.startDate.toISOString().slice(0, 10),
    endDate: trip.endDate.toISOString().slice(0, 10),
    currency: trip.currency,
    budget: trip.budget?.toFixed(2) ?? null,
    createdAt: trip.createdAt,
    updatedAt: trip.updatedAt,
    cities: trip.cities.map((entry) => entry.city),
  };
}
