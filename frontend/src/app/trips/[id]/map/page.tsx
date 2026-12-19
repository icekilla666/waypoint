import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { TripMapView } from '@/features/maps/trip-map-view';
import { z } from 'zod';

export const metadata: Metadata = { title: 'Карта путешествия | Waypoint' };

export default async function MapPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const { id } = await params;
  const search = await searchParams;
  const parsedDate = z.iso.date().safeParse(search.date);
  const date = parsedDate.success ? parsedDate.data : undefined;
  return (
    <AppShell>
      <TripMapView
        key={`${id}-${date ?? 'cities'}`}
        id={id}
        initialDate={date}
      />
    </AppShell>
  );
}
