import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { TripList } from '@/features/trips/trip-list';

export const metadata: Metadata = { title: 'Мои путешествия | Waypoint' };
export default function TripsPage() {
  return (
    <AppShell>
      <TripList />
    </AppShell>
  );
}
