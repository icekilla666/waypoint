import { z } from 'zod';

const schema = z.object({
  q: z.string().trim().min(2).max(100).catch(''),
  country: z.string().trim().max(200).catch(''),
  page: z
    .string()
    .regex(/^[1-9]\d{0,4}$/)
    .transform(Number)
    .catch(1),
  view: z.enum(['grid', 'list']).catch('grid'),
});
export type CatalogFilters = z.infer<typeof schema>;

export function catalogFilters(
  search: Record<string, string | string[] | undefined>,
) {
  const values = schema.parse(search);
  return values.q ? { ...values, page: 1 } : values;
}

export function catalogQuery({ q, country, page, view }: CatalogFilters) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (country) params.set('country', country);
  if (!q && page > 1) params.set('page', String(page));
  if (view === 'list') params.set('view', view);
  return params.size ? '?' + params : '';
}
