import type { Metadata } from 'next';

import { AppShell } from '@/components/app-shell';
import { ItineraryView } from '@/features/itinerary/itinerary-view';

export const metadata: Metadata = { title: 'План по дням | Waypoint' };

export default async function PlanPage({
  params,
  searchParams,
}: PageProps<'/trips/[id]/plan'>) {
  const { date } = await searchParams;
  const { id } = await params;
  return (
    <AppShell>
      <ItineraryView
        id={id}
        initialDate={typeof date === 'string' ? date : undefined}
      />
    </AppShell>
  );
}
