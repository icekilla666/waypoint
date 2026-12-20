import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AppShell } from '@/components/app-shell';
import { PlaceResolver } from '@/features/places/place-resolver';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; providerId: string }>;
  searchParams: Promise<{ city?: string }>;
}) {
  const { id, providerId } = await params;
  const search = await searchParams;
  if (
    !z.uuid().safeParse(search.city).success ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(providerId)
  )
    notFound();
  return (
    <AppShell>
      <PlaceResolver
        tripId={id}
        cityId={search.city!}
        providerId={providerId}
      />
    </AppShell>
  );
}
