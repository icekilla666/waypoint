import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { tripFilters } from '@/features/trips/trip-filters';
import { TripList } from '@/features/trips/trip-list';

export const metadata: Metadata = { title: 'Мои путешествия | Waypoint' };
export default async function TripsPage({ searchParams }: PageProps<'/trips'>) {
  const filters = tripFilters.parse(await searchParams);
  return (
    <AppShell>
      <TripList {...filters} />
    </AppShell>
  );
}
