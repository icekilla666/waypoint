import { notFound } from 'next/navigation';
import { AppShell } from '@/components/app-shell';
import { destinationId } from '@/features/cities/destinations.api';
import { PlaceResolver } from '@/features/places/place-resolver';

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; providerId: string }>;
}) {
  const { id, providerId } = await params;
  if (
    !destinationId.safeParse(id).success ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(providerId)
  )
    notFound();
  return (
    <AppShell>
      <PlaceResolver cityId={id} providerId={providerId} />
    </AppShell>
  );
}
