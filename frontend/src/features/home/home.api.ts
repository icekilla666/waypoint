import { z } from 'zod';

import { imageSchema } from '@/features/places/image.schema';
import { placeSchema } from '@/features/places/places.api';
import { requestTrip, tripSchema, TripError } from '@/features/trips/trips.api';

const upcoming = tripSchema.pick({
  id: true,
  title: true,
  startDate: true,
  endDate: true,
  updatedAt: true,
});
const highlights = placeSchema
  .pick({ id: true, name: true, sourceUrl: true })
  .extend({ image: imageSchema });

export async function getUpcoming(date: string, signal: AbortSignal) {
  const result = upcoming
    .array()
    .safeParse(await requestTrip('/upcoming?date=' + date, undefined, signal));
  if (!result.success)
    throw new TripError('Не удалось получить ближайшие поездки', 502);
  return result.data;
}

export async function getCover(id: string, signal: AbortSignal) {
  const result = await requestTrip('/' + id + '/cover', undefined, signal);
  return z.object({ image: imageSchema.nullable() }).parse(result).image;
}

export async function getHighlights(signal: AbortSignal) {
  const response = await fetch('/api/places', {
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok) throw new Error('Не удалось получить подборку');
  return highlights.array().parse(await response.json());
}
