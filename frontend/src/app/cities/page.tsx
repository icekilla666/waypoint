import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { Catalog } from '@/features/cities/catalog';
import { catalogFilters } from '@/features/cities/catalog-filters';

export const metadata: Metadata = { title: 'Направления | Waypoint' };

export default async function CitiesPage({
  searchParams,
}: PageProps<'/cities'>) {
  const filters = catalogFilters(await searchParams);
  return (
    <AppShell>
      <Catalog key={filters.q} filters={filters} />
    </AppShell>
  );
}
