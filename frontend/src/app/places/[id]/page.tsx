import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { PlacePage } from '@/features/places/place-page';
import { destinationId } from '@/features/cities/destinations.api';

export const metadata: Metadata = { title: 'Место | Waypoint' };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ city?: string }>;
}) {
  const { id } = await params;
  const city = destinationId.safeParse((await searchParams).city);
  return (
    <AppShell>
      <PlacePage key={id} id={id} cityId={city.data} />
    </AppShell>
  );
}
