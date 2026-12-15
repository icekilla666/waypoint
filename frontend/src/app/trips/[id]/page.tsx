import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { TripDetail } from '@/features/trips/trip-detail';

export const metadata: Metadata = { title: 'Путешествие | Waypoint' };
export default async function TripPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <TripDetail id={id} />
    </AppShell>
  );
}
