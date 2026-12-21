import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { Destination } from '@/features/cities/destination';
import { destinationId } from '@/features/cities/destinations.api';

export const metadata: Metadata = { title: 'Город | Waypoint' };

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!destinationId.safeParse(id).success) notFound();
  return (
    <AppShell>
      <Destination key={id} id={id} />
    </AppShell>
  );
}
