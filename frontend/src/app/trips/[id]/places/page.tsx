import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { PlacesView } from '@/features/places/places-view';

export const metadata: Metadata = { title: 'Что посмотреть | Waypoint' };

export default async function PlacesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <PlacesView id={id} />
    </AppShell>
  );
}
