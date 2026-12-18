import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { TripMapView } from '@/features/maps/trip-map-view';

export const metadata: Metadata = { title: 'Карта путешествия | Waypoint' };

export default async function MapPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <TripMapView id={id} />
    </AppShell>
  );
}
