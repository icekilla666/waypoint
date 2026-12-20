import type { Metadata } from 'next';
import { AppShell } from '@/components/app-shell';
import { PlacePage } from '@/features/places/place-page';

export const metadata: Metadata = { title: 'Место | Waypoint' };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <PlacePage key={id} id={id} />
    </AppShell>
  );
}
