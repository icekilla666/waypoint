import { z } from 'zod';

const status = z.enum(['all', 'active', 'upcoming', 'past']);
export type TripStatus = z.infer<typeof status>;

export const tripFilters = z.object({
  status: status.catch('all'),
  page: z
    .string()
    .regex(/^[1-9]\d{0,5}$/)
    .transform(Number)
    .pipe(z.number().max(100_000))
    .catch(1),
});
export type TripFilters = z.infer<typeof tripFilters>;

export function tripsHref(status: TripStatus, page = 1) {
  const params = new URLSearchParams();
  if (status !== 'all') params.set('status', status);
  if (page > 1) params.set('page', String(page));
  return params.size ? '/trips?' + params : '/trips';
}

export function tripStatus(start: string, end: string, today: string) {
  if (start > today) return 'upcoming';
  if (end < today) return 'past';
  return 'active';
}
