import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { ItineraryView } from '@/features/itinerary/itinerary-view';

export const metadata: Metadata = { title: 'План по дням | Waypoint' };

export default async function PlanPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <AppShell>
      <ItineraryView id={id} />
    </AppShell>
  );
}
