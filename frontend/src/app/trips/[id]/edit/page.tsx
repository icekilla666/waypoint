import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { TripEdit } from '@/features/trips/trip-edit';

export const metadata: Metadata = {
  title: 'Редактировать путешествие | Waypoint',
};
export default async function EditTripPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <TripEdit id={id} />
    </AppShell>
  );
}
